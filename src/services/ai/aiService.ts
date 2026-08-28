/* eslint-disable @typescript-eslint/no-explicit-any */

import { getPrompt, PromptConfig } from './prompts';
import { supabase } from '../supabase/supabaseClient';

export interface AIGenerationResult {
  content: string;
  metadata: {
    tokens: number;
    model: string;
    time: number;
  };
}

class AIService {
  private apiKey: string;
  private baseUrl = 'https://openrouter.ai/api/v1/chat/completions';

  constructor() {
    this.apiKey = import.meta.env.VITE_OPENROUTER_API_KEY || '';

    if (!this.apiKey) {
      console.warn(
        '⚠️ OpenRouter API key not found in environment variables'
      );
    }
  }

  /**
   * Log AI generation activity.
   */
  private async logGeneration(
    userId: string | undefined,
    type: string,
    config: PromptConfig,
    result: AIGenerationResult | null,
    success: boolean,
    errorMessage?: string
  ) {
    if (!userId) return;

    try {
      await supabase.from('generation_logs').insert({
        user_id: userId,
        generation_type: type,
        input_config: config,
        output_summary: success
          ? {
              content_length: result?.content?.length || 0,
              tokens: result?.metadata?.tokens || 0,
              model: result?.metadata?.model || 'unknown',
            }
          : null,
        credits_deducted: success ? 1 : 0,
        processing_time_ms: result?.metadata?.time || 0,
        success,
        error_message: errorMessage || null,
      });
    } catch (err) {
      console.error('Failed to log generation:', err);
    }
  }

  /**
   * Extract the first complete JSON object/array from a response.
   *
   * This scanner understands:
   * - quoted strings
   * - escaped characters
   * - nested objects
   * - nested arrays
 *
   * It does NOT modify the content inside strings.
   */
  private extractJSON(content: string): string {
    const cleaned = content
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .trim();

    const firstObject = cleaned.indexOf('{');
    const firstArray = cleaned.indexOf('[');

    let start = -1;

    if (firstObject === -1) {
      start = firstArray;
    } else if (firstArray === -1) {
      start = firstObject;
    } else {
      start = Math.min(firstObject, firstArray);
    }

    if (start === -1) {
      throw new Error('No JSON object or array found in AI response');
    }

    const opening = cleaned[start];

    if (opening !== '{' && opening !== '[') {
      throw new Error('Invalid JSON starting character');
    }

    const stack: string[] = [];
    let insideString = false;
    let escaped = false;

    for (let i = start; i < cleaned.length; i++) {
      const char = cleaned[i];

      if (insideString) {
        if (escaped) {
          escaped = false;
          continue;
        }

        if (char === '\\') {
          escaped = true;
          continue;
        }

        if (char === '"') {
          insideString = false;
        }

        continue;
      }

      if (char === '"') {
        insideString = true;
        continue;
      }

      if (char === '{' || char === '[') {
        stack.push(char);
        continue;
      }

      if (char === '}' || char === ']') {
        const expectedOpening = char === '}' ? '{' : '[';
        const lastOpening = stack[stack.length - 1];

        if (lastOpening !== expectedOpening) {
          throw new Error('Malformed JSON structure in AI response');
        }

        stack.pop();

        if (stack.length === 0) {
          return cleaned.substring(start, i + 1);
        }
      }
    }

    throw new Error('Incomplete JSON structure in AI response');
  }

  /**
   * Remove trailing commas only when they occur OUTSIDE strings.
   *
   * Example:
   *
   * {
   *   "answer": "A",
   * }
   *
   * becomes:
   *
   * {
   *   "answer": "A"
   * }
   *
   * Importantly, commas inside question text are untouched.
   */
  private removeTrailingCommas(json: string): string {
    let result = '';

    let insideString = false;
    let escaped = false;

    for (let i = 0; i < json.length; i++) {
      const char = json[i];

      if (insideString) {
        result += char;

        if (escaped) {
          escaped = false;
          continue;
        }

        if (char === '\\') {
          escaped = true;
          continue;
        }

        if (char === '"') {
          insideString = false;
        }

        continue;
      }

      if (char === '"') {
        insideString = true;
        result += char;
        continue;
      }

      if (char === ',') {
        let nextIndex = i + 1;

        while (
          nextIndex < json.length &&
          /\s/.test(json[nextIndex])
        ) {
          nextIndex++;
        }

        if (
          json[nextIndex] === '}' ||
          json[nextIndex] === ']'
        ) {
          continue;
        }
      }

      result += char;
    }

    return result;
  }

  /**
   * Escape backslashes inside JSON strings when the AI has produced
   * LaTeX using single backslashes.
   *
   * Example raw AI JSON:
   *
   * "Use \(\sin 60^\circ\)"
   *
   * is not valid JSON because \s and \c are not valid JSON escapes.
   *
   * We convert the JSON representation safely to:
   *
   * "Use \\(\\sin 60^\\circ\\)"
   *
   * WITHOUT changing the resulting JavaScript string.
   *
   * Existing valid JSON escapes such as:
   *
   * \n
   * \r
   * \t
   * \"
   * \\
   * \/
   * \b
   * \f
   * \uXXXX
   *
   * are preserved.
   */
  private repairInvalidJSONBackslashes(json: string): string {
    let result = '';

    let insideString = false;
    let escaped = false;

    const validSimpleEscapes = new Set([
      '"',
      '\\',
      '/',
      'b',
      'f',
      'n',
      'r',
      't',
    ]);

    for (let i = 0; i < json.length; i++) {
      const char = json[i];

      if (!insideString) {
        result += char;

        if (char === '"') {
          insideString = true;
        }

        continue;
      }

      if (escaped) {
        /*
         * We reached the character immediately after a backslash.
         *
         * If it is a valid JSON escape, keep it.
         *
         * Otherwise the previous backslash was probably intended
         * to be a LaTeX backslash.
         */

        if (validSimpleEscapes.has(char)) {
          result += char;
        } else if (char === 'u') {
          const unicodeSequence = json.slice(i + 1, i + 5);

          if (/^[0-9a-fA-F]{4}$/.test(unicodeSequence)) {
            result += char;
          } else {
            /*
             * Invalid \u sequence.
             *
             * Preserve the literal LaTeX-style backslash.
             */
            result = result.slice(0, -1);
            result += '\\\\';
            result += char;
          }
        } else {
          /*
           * This is the important LaTeX case.
           *
           * Example:
           *
           * \frac
           * \sqrt
           * \sin
           * \cos
           * \theta
           * \circ
           *
           * We need two backslashes in the JSON source so that
           * JSON.parse() produces one backslash in JavaScript.
           */
          result = result.slice(0, -1);
          result += '\\\\';
          result += char;
        }

        escaped = false;
        continue;
      }

      if (char === '\\') {
        result += char;
        escaped = true;
        continue;
      }

      if (char === '"') {
        insideString = false;
      }

      result += char;
    }

    return result;
  }

  /**
   * Parse AI-generated JSON.
   *
   * IMPORTANT:
   *
   * This method does NOT:
   *
   * - restore LaTeX
   * - convert frac to \frac
   * - convert sqrt to \sqrt
   * - convert sin to \sin
   * - remove whitespace
   * - modify question text
   * - modify option text
   *
   * Its responsibility is ONLY to obtain the JSON object.
   */
  private parseJSON(content: string): any {
    const extracted = this.extractJSON(content);

    /*
     * First attempt:
     *
     * The AI produced valid JSON.
     *
     * Do not touch it.
     */
    try {
      return JSON.parse(extracted);
    } catch {
      // Continue to controlled repair.
    }

    /*
     * Second attempt:
     *
     * Remove trailing commas outside strings.
     */
    const withoutTrailingCommas =
      this.removeTrailingCommas(extracted);

    try {
      return JSON.parse(withoutTrailingCommas);
    } catch {
      // Continue to controlled backslash repair.
    }

    /*
     * Third attempt:
     *
     * Some models occasionally emit LaTeX using single backslashes
     * inside JSON strings.
     */
    const repairedBackslashes =
      this.repairInvalidJSONBackslashes(
        withoutTrailingCommas
      );

    try {
      return JSON.parse(repairedBackslashes);
    } catch (error) {
      console.error(
        '❌ Unable to parse AI JSON response.',
        error
      );

      console.error(
        'Raw extracted JSON:',
        extracted
      );

      throw new Error(
        `Failed to parse AI JSON response. Content length: ${content.length}`
      );
    }
  }

  /**
   * Generate AI content.
   */
  async generate(
    type:
      | 'lesson_note'
      | 'lesson_plan'
      | 'mcq'
      | 'theory',
    config: PromptConfig,
    userId?: string
  ): Promise<AIGenerationResult> {
    const startTime = Date.now();
    const prompt = getPrompt(type);

    try {
      const systemMessage = prompt.system;
      const userMessage = prompt.user(config);

      console.log(
        `🤖 Generating ${type} with Gemini 2.5 Flash Lite...`
      );

      console.log(
        '📝 User Prompt:',
        userMessage.substring(0, 300) + '...'
      );

      const model = 'google/gemini-2.5-flash-lite';

      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
          'HTTP-Referer': window.location.origin,
          'X-Title': 'JUST CBT AI',
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: 'system',
              content: systemMessage,
            },
            {
              role: 'user',
              content: userMessage,
            },
          ],
          temperature: 0.5,
          max_tokens: 8000,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();

        const errorMsg =
          `API Error: ${response.status} - ` +
          `${errorData.error?.message || 'Unknown error'}`;

        await this.logGeneration(
          userId,
          type,
          config,
          null,
          false,
          errorMsg
        );

        throw new Error(errorMsg);
      }

      const data = await response.json();

      const rawContent =
        data.choices?.[0]?.message?.content || '';

      if (!rawContent) {
        throw new Error(
          'AI returned an empty response'
        );
      }

      let parsedContent: any = rawContent;

      /*
       * Parse only when the prompt explicitly requests JSON.
       */
      if (prompt.format === 'json') {
        parsedContent = this.parseJSON(rawContent);
      }

      /*
       * IMPORTANT:
       *
       * JSON.stringify is used only to serialize the parsed
       * object back into a transportable string.
       *
       * It does NOT mean that the UI should display this string
       * directly as Markdown forever. The next layer will receive
       * the actual parsed data and render its individual fields.
       */
      const result: AIGenerationResult = {
        content:
          typeof parsedContent === 'string'
            ? parsedContent
            : JSON.stringify(
                parsedContent,
                null,
                2
              ),

        metadata: {
          tokens:
            data.usage?.total_tokens || 0,

          model:
            data.model || model,

          time:
            Date.now() - startTime,
        },
      };

      await this.logGeneration(
        userId,
        type,
        config,
        result,
        true
      );

      console.log(
        `✅ Generation successful with ${model}`
      );

      console.log(
        `📊 Tokens: ${result.metadata.tokens}`
      );

      return result;
    } catch (error: any) {
      console.error(
        '❌ Generation error:',
        error
      );

      await this.logGeneration(
        userId,
        type,
        config,
        null,
        false,
        error.message
      );

      throw new Error(
        `Failed to generate: ${error.message}`
      );
    }
  }

  /**
   * Fallback generation.
   *
   * Kept for API compatibility with the rest of the application.
   */
  async generateWithFallback(
    type:
      | 'lesson_note'
      | 'lesson_plan'
      | 'mcq'
      | 'theory',
    config: PromptConfig,
    userId?: string
  ): Promise<AIGenerationResult> {
    return this.generate(
      type,
      config,
      userId
    );
  }
}

export const aiService = new AIService();