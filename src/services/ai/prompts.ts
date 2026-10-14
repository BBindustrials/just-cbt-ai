/* eslint-disable @typescript-eslint/no-explicit-any */

export interface PromptConfig {
  institutionType:
    | 'Secondary'
    | 'University'
    | 'Polytechnic'
    | 'College'
    | 'School';
  topic: string;
  courseName: string;
  classLevel: string;
  duration?: number;
  numberOfQuestions?: number;
  difficulty?: 'Easy' | 'Medium' | 'Hard' | 'Expert';
  keywords?: string;
  additionalInstructions?: string;
  examStandard?: 'WAEC' | 'NECO' | 'JAMB' | 'University' | 'Professional';
  questionTypes?: ('MCQ' | 'Theory')[];

  // ---- NEW fields used by university-level generation ----
  department?: string;
  faculty?: string;
  levelCategory?: 'undergraduate' | 'postgraduate';

  // ---- NEW field used by document extraction (PDF / DOCX / TXT) ----
  sourceDocumentText?: string;
}

export interface PromptTemplate {
  system: string;
  user: (config: PromptConfig) => string;
  format: 'markdown' | 'json' | 'text';
}

// ============================================
// SHARED MATH FORMATTING BLOCK
// Used inside the JSON prompts so the model stops
// dropping backslashes and fragmenting dollar signs.
// ============================================
const MATH_FORMATTING_BLOCK = `
MATHEMATICS FORMATTING (CRITICAL):
- Wrap the ENTIRE mathematical expression in a single pair of dollars,
  not fragments.
  Wrong: "45$\\sqrt{3}$ metres" — dollars only wrap part of the math
  Right: "$45\\sqrt{3}$ metres" — dollars wrap the whole expression
- NEVER drop the leading backslash from a LaTeX command.
  Wrong: 30^\\circ, sqrt3, fractext{opp}{adj}
  Right: $30^\\circ$, $\\sqrt{3}$, $\\frac{\\text{opp}}{\\text{adj}}$
- Fractions: $\\frac{numerator}{denominator}$.
- Square roots: $\\sqrt{expression}$.
- Degrees: $^\\circ$ or the word "degrees".
- When unsure how to format an expression, wrap the whole formula in $ ... $.
`;

// ============================================
// SHARED JSON DISCIPLINE BLOCK
// Prevents the "let me recheck" spiral you saw in
// the trigonometry question that crashed generation.
// ============================================
const JSON_DISCIPLINE_BLOCK = `
RESPONSE RULES (CRITICAL):
- Output ONLY the JSON array. No prose before or after.
- NO "let me recheck", "wait", "let's re-evaluate", or any internal
  deliberation. If numbers don't cleanly match an option, quietly pick
  the closest plausible option and move on.
- Do NOT reference the answer choices inside the "explanation" field.
  Explanations must be concise (2-4 sentences) and self-contained.
- If a question would need more than 3 sentences to explain, simplify
  the question itself rather than writing a long explanation.
- The "explanation" field must be ONE short paragraph. Never more.
- Every option must be unique — no duplicate answers.
- Every field must be present. Do not omit any field.
`;

// ============================================
// LESSON NOTE PROMPT
// ============================================

export const lessonNotePrompt: PromptTemplate = {
  system: `You are an expert Nigerian educator and curriculum developer.
You specialize in creating comprehensive lesson notes for secondary schools and universities in Nigeria.
Your responses must be in valid Markdown format with proper headings, lists, and formatting.
For mathematical expressions, use LaTeX notation enclosed in $$ for display math and $ for inline math.
Never use asterisks (*) or underscores (_) for emphasis - use proper HTML or Markdown formatting.
Use proper Nigerian context, examples, and references.

${MATH_FORMATTING_BLOCK}`,

  user: (config: PromptConfig) => {
    return `
Generate a comprehensive lesson note for:
- Institution Type: ${config.institutionType}
- Course/Subject: ${config.courseName || config.topic}
- Topic: ${config.topic}
- Class/Level: ${config.classLevel}
- Duration: ${config.duration || 45} minutes
${config.department ? `- Department: ${config.department}` : ''}
${config.faculty ? `- Faculty: ${config.faculty}` : ''}
${config.levelCategory ? `- Level Category: ${config.levelCategory}` : ''}
${config.keywords ? `- Key Areas/Focus: ${config.keywords}` : ''}
${config.additionalInstructions ? `- Additional Instructions: ${config.additionalInstructions}` : ''}
${config.examStandard ? `- Exam Standard: ${config.examStandard}` : ''}

## Lesson Note Structure

### 1. Lesson Title and Date
[Create a meaningful title for this lesson]

### 2. Behavioral Objectives
By the end of this lesson, students should be able to:
- [Objective 1 - should be measurable and specific]
- [Objective 2 - should be measurable and specific]
- [Objective 3 - should be measurable and specific]
- [Objective 4 - should be measurable and specific]

### 3. Instructional Materials
[List all materials, resources, and equipment needed]

### 4. Previous Knowledge
[What students should already know before this lesson]

### 5. Introduction (5 minutes)
[Engaging introduction to capture students' attention and connect to previous knowledge]

### 6. Lesson Presentation (${(config.duration || 45) - 15} minutes)
[Step-by-step content delivery with:
- Clear explanations
- Nigerian context examples
- Diagrams/tables where applicable
- LaTeX for mathematical content]

### 7. Student Activities
[Individual and group activities with clear instructions]

### 8. Evaluation/Assessment
[3-5 questions to check understanding]

### 9. Summary and Conclusion
[Key takeaways and summary]

### 10. Assignment/Homework
[Meaningful assignment that reinforces learning]

### 11. References
[Nigerian textbooks and academic resources]

## Formatting Requirements:
- Use ## for main headings (H2)
- Use ### for subheadings (H3)
- Use bullet points with - for lists
- Use **bold** for emphasis
- Use code blocks for code snippets
- Use $$ ... $$ for display math equations
- Use $ ... $ for inline math equations
- Include a horizontal rule (---) between sections

Important: Do NOT use asterisks (*) or underscores (_) for emphasis. Use proper Markdown syntax.
Use clear, professional Nigerian English throughout.
`;
  },
  format: 'markdown',
};

// ============================================
// LESSON PLAN PROMPT
// ============================================

export const lessonPlanPrompt: PromptTemplate = {
  system: `You are an expert Nigerian curriculum planner and instructional designer.
You specialize in creating detailed lesson plans for Nigerian educational institutions.
Your responses must be in valid Markdown format with proper structure.
For mathematical expressions, use LaTeX notation.
Use proper Nigerian educational context.

${MATH_FORMATTING_BLOCK}`,

  user: (config: PromptConfig) => {
    return `
Generate a detailed lesson plan for:
- Institution Type: ${config.institutionType}
- Course/Subject: ${config.courseName || config.topic}
- Topic: ${config.topic}
- Class/Level: ${config.classLevel}
- Duration: ${config.duration || 45} minutes
${config.department ? `- Department: ${config.department}` : ''}
${config.faculty ? `- Faculty: ${config.faculty}` : ''}
${config.levelCategory ? `- Level Category: ${config.levelCategory}` : ''}
${config.keywords ? `- Key Areas/Focus: ${config.keywords}` : ''}
${config.additionalInstructions ? `- Additional Instructions: ${config.additionalInstructions}` : ''}
${config.examStandard ? `- Exam Standard: ${config.examStandard}` : ''}

## Lesson Plan Structure

### 1. Learning Objectives (SMART Format)
By the end of this lesson, students should be able to:
- [Specific, Measurable, Achievable, Relevant, Time-bound objective 1]
- [Specific, Measurable, Achievable, Relevant, Time-bound objective 2]
- [Specific, Measurable, Achievable, Relevant, Time-bound objective 3]

### 2. Prerequisite Knowledge
[List what students need to already know]

### 3. Core Concepts to Cover
[List the key concepts that will be addressed]

### 4. Teaching Methodology
[Describe the teaching methods: lecture, discussion, demonstration, discovery, etc.]

### 5. Step-by-Step Lesson Procedure
[Detailed procedure with timing]

#### Phase 1: Introduction/Starter (5 minutes)
- Teacher's actions:
- Students' actions:
- Key questions:

#### Phase 2: Main Activity 1 (${Math.floor((config.duration || 45) * 0.3)} minutes)
- Teacher's actions:
- Students' actions:
- Key questions:

#### Phase 3: Main Activity 2 (${Math.floor((config.duration || 45) * 0.3)} minutes)
- Teacher's actions:
- Students' actions:
- Key questions:

#### Phase 4: Assessment for Learning (${Math.floor((config.duration || 45) * 0.2)} minutes)
- Assessment strategies:
- Success criteria:
- Key questions:

#### Phase 5: Plenary/Closure (10 minutes)
- Summary of key points:
- Final check for understanding:
- Next lesson preview:

### 6. Differentiation Strategies
[How to cater to different learning levels: support, extension, adaptation]

### 7. Resources Required
[List all resources needed]

### 8. Assessment Criteria
[How learning will be assessed and evaluated]

### 9. Homework/Extension Activities
[Meaningful extension work]

### 10. Teacher Self-Reflection Notes
[For post-lesson reflection]

## Formatting Requirements:
- Use ## for main headings (H2)
- Use ### for subheadings (H3)
- Use bullet points with - for lists
- Use numbered lists for steps
- Use **bold** for emphasis
- Use $$ ... $$ for display math
- Use $ ... $ for inline math
- Include a horizontal rule (---) between sections

Important: Do NOT use asterisks (*) or underscores (_) for emphasis. Use proper Markdown syntax.
`;
  },
  format: 'markdown',
};

// ============================================
// MCQ GENERATION PROMPT
// ============================================

export const mcqPrompt: PromptTemplate = {
  system: `You are an expert Nigerian examination question setter.
You create high-quality multiple-choice questions.
Your responses must be in valid JSON format.
Each question must have exactly 4 options (A, B, C, D) with one correct answer.
Return ONLY valid JSON. No explanations outside the JSON.
The JSON must be a valid array.
NO trailing commas.
NO comments.
NO markdown formatting.
Use Nigerian context and examples.
For mathematical expressions, use LaTeX notation.

${MATH_FORMATTING_BLOCK}

${JSON_DISCIPLINE_BLOCK}`,

  user: (config: PromptConfig) => {
    const hasDocument = Boolean(config.sourceDocumentText?.trim());

    return `Generate ${config.numberOfQuestions || 10} multiple-choice questions for:
Topic: ${config.topic}
Course: ${config.courseName || config.topic}
Level: ${config.classLevel}
Difficulty: ${config.difficulty || 'Medium'}
${config.department ? `Department: ${config.department}` : ''}
${config.faculty ? `Faculty: ${config.faculty}` : ''}
${config.levelCategory ? `Level Category: ${config.levelCategory}` : ''}
${config.keywords ? `Focus areas: ${config.keywords}` : ''}
${config.examStandard ? `Exam Standard: ${config.examStandard}` : ''}
${config.additionalInstructions ? `Additional instructions: ${config.additionalInstructions}` : ''}

${hasDocument ? `
--- SOURCE DOCUMENT ---
The following is the source material. Extract and adapt questions from it.
If the document contains questions, reuse them (with corrections if needed).
If the document contains only content, generate NEW questions based on it.
Do NOT invent facts that contradict the document.

${config.sourceDocumentText}

--- END SOURCE DOCUMENT ---
` : ''}

Return ONLY a JSON array like this:
[
  {
    "question_text": "Question text here",
    "option_a": "Option A",
    "option_b": "Option B",
    "option_c": "Option C",
    "option_d": "Option D",
    "correct_answer": "A",
    "explanation": "Why this is correct (2-4 sentences only)",
    "difficulty": "${config.difficulty || 'Medium'}",
    "topic": "${config.topic}",
    "cognitive_level": "Application",
    "nigerian_context": true
  }
]

Rules:
- NO trailing commas anywhere
- NO comments in the JSON
- Each question must have all fields
- Use Nigerian examples where possible (Lagos, Abuja, Naira, etc.)
- The JSON must be parseable
- Return ONLY the JSON array, nothing else
- Do NOT include a "marks" field
- Option text must be UNIQUE — no duplicate options
- Explanations must be SHORT (2-4 sentences). Do not include deliberation.`;
  },
  format: 'json',
};

// ============================================
// THEORY QUESTIONS GENERATION PROMPT
// ============================================

export const theoryPrompt: PromptTemplate = {
  system: `You are an expert Nigerian examination question setter.
You specialize in creating high-quality theory questions.
Your responses must be in valid JSON format.
Each question should include model answer and marking rubric.
Return ONLY valid JSON. NO trailing commas.
Keep the question_text as a single string with \\n for line breaks.
For mathematical expressions, use LaTeX notation.

${MATH_FORMATTING_BLOCK}

${JSON_DISCIPLINE_BLOCK}`,

  user: (config: PromptConfig) => {
    const isSecondary = config.institutionType === 'Secondary';
    const hasDocument = Boolean(config.sourceDocumentText?.trim());

    return `Generate ${config.numberOfQuestions || 5} theory questions for:
Topic: ${config.topic}
Course: ${config.courseName || config.topic}
Level: ${config.classLevel}
Difficulty: ${config.difficulty || 'Medium'}
${config.department ? `Department: ${config.department}` : ''}
${config.faculty ? `Faculty: ${config.faculty}` : ''}
${config.levelCategory ? `Level Category: ${config.levelCategory}` : ''}
${config.keywords ? `Focus: ${config.keywords}` : ''}
${config.examStandard ? `Standard: ${config.examStandard}` : ''}
${config.additionalInstructions ? `Additional instructions: ${config.additionalInstructions}` : ''}

${hasDocument ? `
--- SOURCE DOCUMENT ---
The following is the source material. Extract and adapt questions from it.
If the document contains questions, reuse them (with corrections if needed).
If the document contains only content, generate NEW questions based on it.
Do NOT invent facts that contradict the document.

${config.sourceDocumentText}

--- END SOURCE DOCUMENT ---
` : ''}

${isSecondary ? `
Each question must have sub-questions (a, b, c, d)
Total: 12.5 marks - a(4), b(4), c(4), d(0.5)
` : `
University style with clear marking rubric
`}

Return a JSON array like this:
[
  {
    "question_text": "Question text here with \\n for new lines and (a), (b), (c), (d) sub-questions",
    "model_answer": "Detailed model answer with key points (concise paragraphs)",
    "marking_rubric": {
      "criteria": ["Criterion 1", "Criterion 2"],
      "marks_allocation": [4, 3, 3, 2.5],
      "total_marks": 12.5
    },
    "difficulty": "${config.difficulty || 'Medium'}",
    "topic": "${config.topic}"
  }
]

IMPORTANT RULES:
- NO trailing commas
- question_text must be a SINGLE string - use \\n for new lines
- Return ONLY the JSON array
- NO comments or explanations outside the JSON
- Do NOT include a "marks" field in the question object
- Model answers must be concise. Do not include internal deliberation.`;
  },
  format: 'json',
};

// ============================================
// PROMPT FACTORY - Get prompt by type
// ============================================

export const getPrompt = (
  type: 'lesson_note' | 'lesson_plan' | 'mcq' | 'theory'
): PromptTemplate => {
  switch (type) {
    case 'lesson_note':
      return lessonNotePrompt;
    case 'lesson_plan':
      return lessonPlanPrompt;
    case 'mcq':
      return mcqPrompt;
    case 'theory':
      return theoryPrompt;
    default:
      return lessonNotePrompt;
  }
};