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
      // Strip any huge document text before logging so the row stays small
      const { sourceDocumentText, ...loggableConfig } = config as any;

      await supabase.from('generation_logs').insert({
        user_id: userId,
        generation_type: type,
        input_config: loggableConfig,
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

        while (nextIndex < json.length && /\s/.test(json[nextIndex])) {
          nextIndex++;
        }

        if (json[nextIndex] === '}' || json[nextIndex] === ']') {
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
        if (validSimpleEscapes.has(char)) {
          result += char;
        } else if (char === 'u') {
          const unicodeSequence = json.slice(i + 1, i + 5);

          if (/^[0-9a-fA-F]{4}$/.test(unicodeSequence)) {
            result += char;
          } else {
            result = result.slice(0, -1);
            result += '\\\\';
            result += char;
          }
        } else {
          // LaTeX case — double the backslash so JSON.parse gives us one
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
   * Multi-step recovery:
   *   1. Try as-is.
   *   2. Remove trailing commas.
   *   3. Repair LaTeX backslashes.
   *   4. As a last resort, try to salvage any complete top-level
   *      objects from a truncated array.
   */
  private parseJSON(content: string): any {
    // Was this response truncated by the model hitting max_tokens?
    const wasTruncated =
      /"finish_reason"\s*:\s*"length"/.test(content) ||
      !content.trimEnd().endsWith(']') &&
        !content.trimEnd().endsWith('}') &&
        (content.match(/\[/g)?.length || 0) > (content.match(/\]/g)?.length || 0);

    let extracted: string;
    try {
      extracted = this.extractJSON(content);
    } catch (err: any) {
      // If we can't even find the start of JSON, try the salvage path
      const salvaged = this.salvageTruncatedArray(content);
      if (salvaged) return salvaged;
      throw err;
    }

    // Attempt 1 — as-is
    try {
      return JSON.parse(extracted);
    } catch {
      /* continue */
    }

    // Attempt 2 — strip trailing commas
    const withoutTrailingCommas = this.removeTrailingCommas(extracted);

    try {
      return JSON.parse(withoutTrailingCommas);
    } catch {
      /* continue */
    }

    // Attempt 3 — repair LaTeX backslashes
    const repairedBackslashes = this.repairInvalidJSONBackslashes(
      withoutTrailingCommas
    );

    try {
      return JSON.parse(repairedBackslashes);
    } catch {
      /* continue */
    }

    // Attempt 4 — truncation salvage
    const salvaged = this.salvageTruncatedArray(content);
    if (salvaged) {
      if (wasTruncated) {
        console.warn(
          `⚠️ AI response was truncated. Salvaged ${salvaged.length} complete question(s).`
        );
      }
      return salvaged;
    }

    console.error('❌ Unable to parse AI JSON response.');
    console.error('Raw extracted JSON:', extracted);

    throw new Error(
      wasTruncated
        ? `AI response was cut off before finishing. Please try again with fewer questions (e.g., 5 at a time).`
        : `Failed to parse AI JSON response. Content length: ${content.length}`
    );
  }

  /**
   * Salvage any complete top-level objects from a truncated JSON array.
   * Returns null if nothing usable was found.
   *
   * Strategy:
   *   - Find the first "[".
   *   - Walk characters tracking brace depth and string state.
   *   - Every time depth returns to 0 while inside the outer array,
   *     we've completed one top-level object. Slice it, parse it,
   *     push to results.
   */
  private salvageTruncatedArray(content: string): any[] | null {
    const cleaned = content
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .trim();

    const arrayStart = cleaned.indexOf('[');
    if (arrayStart === -1) return null;

    const items: any[] = [];
    let depth = 0;
    let insideString = false;
    let escaped = false;
    let objectStart = -1;

    for (let i = arrayStart + 1; i < cleaned.length; i++) {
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

      if (char === '{') {
        if (depth === 0) {
          objectStart = i;
        }
        depth++;
        continue;
      }

      if (char === '}') {
        depth--;
        if (depth === 0 && objectStart !== -1) {
          const objStr = cleaned.substring(objectStart, i + 1);
          // Try parsing this single object with the same recovery steps
          const tryParse = (s: string) => {
            try {
              return JSON.parse(s);
            } catch {
              return null;
            }
          };
          const cleaned1 = this.removeTrailingCommas(objStr);
          const cleaned2 = this.repairInvalidJSONBackslashes(cleaned1);

          const parsed =
            tryParse(objStr) ?? tryParse(cleaned1) ?? tryParse(cleaned2);

          if (parsed && typeof parsed === 'object') {
            items.push(parsed);
          }
          objectStart = -1;
        }
        continue;
      }
    }

    return items.length > 0 ? items : null;
  }

  /**
   * Core OpenRouter call. Isolated so the batching layer can reuse it.
   */
  private async callOpenRouter(
    systemMessage: string,
    userMessage: string,
    opts: {
      temperature?: number;
      maxTokens?: number;
      jsonMode?: boolean;
    } = {}
  ): Promise<{
    rawContent: string;
    finishReason: string;
    tokens: number;
    model: string;
  }> {
    const model = 'google/gemini-2.5-flash-lite';

    const body: any = {
      model,
      messages: [
        { role: 'system', content: systemMessage },
        { role: 'user', content: userMessage },
      ],
      temperature: opts.temperature ?? 0.3,
      max_tokens: opts.maxTokens ?? 16000,
    };

    // Ask OpenRouter/Gemini for guaranteed JSON where supported.
    // Some providers silently ignore this — the recovery code above
    // handles those cases.
    if (opts.jsonMode) {
      body.response_format = { type: 'json_object' };
    }

    const response = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
        'HTTP-Referer': window.location.origin,
        'X-Title': 'JustCBT',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        `API Error: ${response.status} - ${
          errorData.error?.message || 'Unknown error'
        }`
      );
    }

    const data = await response.json();

    return {
      rawContent: data.choices?.[0]?.message?.content || '',
      finishReason: data.choices?.[0]?.finish_reason || 'stop',
      tokens: data.usage?.total_tokens || 0,
      model: data.model || model,
    };
  }

  /**
   * Generate AI content.
   */
  async generate(
    type: 'lesson_note' | 'lesson_plan' | 'mcq' | 'theory',
    config: PromptConfig,
    userId?: string
  ): Promise<AIGenerationResult> {
    const startTime = Date.now();
    const prompt = getPrompt(type);
    const isJson = prompt.format === 'json';

    try {
      const systemMessage = prompt.system;
      const userMessage = prompt.user(config);

      console.log(`🤖 Generating ${type} with Gemini 2.5 Flash Lite...`);
      console.log(
        '📝 User Prompt:',
        userMessage.substring(0, 300) + '...'
      );

      const { rawContent, finishReason, tokens, model } =
        await this.callOpenRouter(systemMessage, userMessage, {
          temperature: 0.3,
          maxTokens: 16000,
          jsonMode: isJson,
        });

      if (!rawContent) {
        throw new Error('AI returned an empty response');
      }

      console.log(
        `📊 Finish reason: ${finishReason} · tokens: ${tokens}`
      );

      let parsedContent: any = rawContent;

      if (isJson) {
        parsedContent = this.parseJSON(rawContent);
      }

      const result: AIGenerationResult = {
        content:
          typeof parsedContent === 'string'
            ? parsedContent
            : JSON.stringify(parsedContent, null, 2),
        metadata: {
          tokens,
          model,
          time: Date.now() - startTime,
        },
      };

      await this.logGeneration(userId, type, config, result, true);

      console.log(`✅ Generation successful with ${model}`);

      return result;
    } catch (error: any) {
      console.error('❌ Generation error:', error);

      await this.logGeneration(
        userId,
        type,
        config,
        null,
        false,
        error.message
      );

      throw new Error(`Failed to generate: ${error.message}`);
    }
  }

  /**
   * Fallback generation.
   */
  async generateWithFallback(
    type: 'lesson_note' | 'lesson_plan' | 'mcq' | 'theory',
    config: PromptConfig,
    userId?: string
  ): Promise<AIGenerationResult> {
    return this.generate(type, config, userId);
  }
}

export const aiService = new AIService();