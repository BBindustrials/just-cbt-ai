/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { FormPage } from '../../components/common/FormPage';
import { MarkdownRenderer } from '../../components/common/MarkdownRenderer';
import { aiService } from '../../services/ai/aiService';
import './QuestionBankFormPage.css';

interface Question {
  id: string;
  question_text: string;
  question_type: 'MCQ' | 'Theory';
  difficulty: string;
  topic: string;
  subject: string;
  marks: number;
  is_approved: boolean;
  created_at: string;
  option_a?: string;
  option_b?: string;
  option_c?: string;
  option_d?: string;
  correct_answer?: string;
  explanation?: string;
  model_answer?: string;
  marking_rubric?: any;
  word_limit_min?: number;
  word_limit_max?: number;
  created_by?: string;
}

// ============================================
// CREDIT COST CONSTANTS
// ============================================
const MAX_QUESTIONS_PER_GENERATION = 15;
const CREDIT_COST_TIER_1 = 1; // 0-10 questions
const CREDIT_COST_TIER_2 = 2; // 11-15 questions

const getCreditCost = (numQuestions: number): number => {
  if (numQuestions <= 10) return CREDIT_COST_TIER_1;
  return CREDIT_COST_TIER_2;
};

// ============================================
// AI QUESTION QUALITY GUARDS
// Reject anything containing the AI's internal
// deliberation, duplicate options, or runaway
// explanations. Prevents the "let me recheck"
// spirals we saw in production logs.
// ============================================
const BANNED_PHRASES = [
  'let me',
  "let's re-evaluate",
  "let's assume",
  "let's recheck",
  'let us assume',
  'i will proceed',
  'wait,',
  'wait.',
  'none of the options',
  'not matching any option',
  'there is a definite error',
  'this is not in the options',
  'recheck',
  're-examine',
  're-evaluate',
  'check the options again',
  'the question should have been',
  'the question should be',
];

function isQuestionClean(
  q: any,
  isMCQ: boolean
): { ok: boolean; reason?: string } {
  const haystack = `${q.question_text || ''} ${q.explanation || ''} ${
    q.model_answer || ''
  }`.toLowerCase();

  for (const phrase of BANNED_PHRASES) {
    if (haystack.includes(phrase)) {
      return { ok: false, reason: `contains meta-phrase "${phrase}"` };
    }
  }

  if ((q.explanation || '').length > 800) {
    return { ok: false, reason: 'explanation too long (likely rambling)' };
  }

  if (isMCQ) {
    const opts = [q.option_a, q.option_b, q.option_c, q.option_d];
    if (opts.some((o) => !o || !String(o).trim())) {
      return { ok: false, reason: 'missing option' };
    }
    const normalized = opts.map((o) => String(o).trim().toLowerCase());
    if (new Set(normalized).size < 4) {
      return { ok: false, reason: 'duplicate options' };
    }
    if (
      !['A', 'B', 'C', 'D'].includes(
        String(q.correct_answer || '').toUpperCase()
      )
    ) {
      return { ok: false, reason: 'invalid correct_answer' };
    }
  } else {
    if (!q.model_answer || String(q.model_answer).trim().length < 20) {
      return { ok: false, reason: 'missing or too-short model answer' };
    }
  }

  return { ok: true };
}

export const QuestionBankFormPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { type } = useParams<{ type: string }>();

  const questionType = type === 'theory' ? 'theory' : 'mcq';
  const isMCQ = questionType === 'mcq';

  const [loading, setLoading] = useState(true);
  const [institutionId, setInstitutionId] = useState<string | null>(null);
  const [institutionType, setInstitutionType] = useState<
    'secondary' | 'university' | 'polytechnic' | 'college'
  >('secondary');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [filteredQuestions, setFilteredQuestions] = useState<Question[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDifficulty, setFilterDifficulty] = useState('all');
  const [filterTopic, setFilterTopic] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [subjects, setSubjects] = useState<string[]>([]);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(
    null
  );
  const [formLoading, setFormLoading] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  // Credit state
  const [creditBalance, setCreditBalance] = useState<number>(0);
  const [loadingBalance, setLoadingBalance] = useState(false);

  // Generation states
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [genMethod, setGenMethod] = useState<'ai' | 'pdf' | 'manual'>('ai');
  const [generating, setGenerating] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState<any[] | null>(
    null
  );
  const [generationWarning, setGenerationWarning] = useState<string | null>(
    null
  );
  const [genConfig, setGenConfig] = useState({
    topic: '',
    courseName: '',
    classLevel: '',
    department: '',
    faculty: '',
    levelCategory: 'undergraduate' as 'undergraduate' | 'postgraduate',
    numberOfQuestions: 5,
    difficulty: 'Medium' as 'Easy' | 'Medium' | 'Hard' | 'Expert',
    keywords: '',
    additionalInstructions: '',
    examStandard: 'WAEC' as
      | 'WAEC'
      | 'NECO'
      | 'JAMB'
      | 'University'
      | 'Professional',
  });

  // PDF Extraction states
  const [showPDFExtractModal, setShowPDFExtractModal] = useState(false);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [extractingPDF, setExtractingPDF] = useState(false);
  const [pdfMetadata, setPdfMetadata] = useState({
    subject: '',
    courseName: '',
    classLevel: '',
    numberOfQuestions: 10,
    difficulty: 'Medium' as 'Easy' | 'Medium' | 'Hard' | 'Expert',
    examStandard: 'WAEC' as
      | 'WAEC'
      | 'NECO'
      | 'JAMB'
      | 'University'
      | 'Professional',
    keywords: '',
    additionalInstructions: '',
  });

  // CSV Import states
  const [showImportModal, setShowImportModal] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);

  // Manual entry states
  const [manualQuestions, setManualQuestions] = useState<any[]>([
    {
      question_text: '',
      options: ['', '', '', ''],
      correct_answer: '',
      marks: 1,
      difficulty: 'Medium',
      subject: '',
      topic: '',
    },
  ]);

  const isUniversity =
    institutionType === 'university' ||
    institutionType === 'polytechnic' ||
    institutionType === 'college';

  // ============================================
  // LOAD CREDIT BALANCE
  // ============================================
  const loadCreditBalance = async () => {
    if (!institutionId) return;
    setLoadingBalance(true);
    try {
      const { data, error } = await supabase
        .from('credits')
        .select('balance')
        .eq('institution_id', institutionId)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') throw error;
      setCreditBalance(data?.balance || 0);
    } catch (error) {
      console.error('Error loading credit balance:', error);
    } finally {
      setLoadingBalance(false);
    }
  };

  useEffect(() => {
    if (institutionId) {
      loadCreditBalance();
    }
  }, [institutionId]);

  // ============================================
  // DEDUCT CREDITS
  // ============================================
  const deductCredits = async (
    amount: number,
    description: string
  ): Promise<boolean> => {
    if (!institutionId || !user?.id) return false;

    try {
      const { data: creditData, error: fetchError } = await supabase
        .from('credits')
        .select('balance, lifetime_used')
        .eq('institution_id', institutionId)
        .maybeSingle();

      if (fetchError) throw fetchError;
      if (!creditData) {
        setMessage({
          type: 'error',
          text: `❌ No credit record found for your institution. Please contact the Platform Admin.`,
        });
        return false;
      }

      if (creditData.balance < amount) {
        setMessage({
          type: 'error',
          text: `❌ Insufficient credits. You need ${amount} credits. Institution balance: ${creditData.balance}`,
        });
        return false;
      }

      const newBalance = creditData.balance - amount;
      const newLifetimeUsed = (creditData.lifetime_used || 0) + amount;

      const { error: updateError } = await supabase
        .from('credits')
        .update({
          balance: newBalance,
          lifetime_used: newLifetimeUsed,
          updated_at: new Date().toISOString(),
        })
        .eq('institution_id', institutionId);

      if (updateError) throw updateError;

      await supabase.from('credit_transactions').insert({
        institution_id: institutionId,
        user_id: user.id,
        amount: -amount,
        balance_after: newBalance,
        type: 'usage',
        description,
      });

      setCreditBalance(newBalance);
      return true;
    } catch (error) {
      console.error('Error deducting credits:', error);
      setMessage({
        type: 'error',
        text: 'Failed to deduct credits. Please try again.',
      });
      return false;
    }
  };

  // ============================================
  // LOAD INSTITUTION
  // ============================================
  useEffect(() => {
    const loadInstitution = async () => {
      if (!user?.id) return;

      try {
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('institution_id')
          .eq('id', user.id)
          .single();

        if (profileError) {
          console.error('Error loading profile:', profileError);
          setMessage({ type: 'error', text: 'Failed to load institution' });
          setLoading(false);
          return;
        }

        if (profile?.institution_id) {
          setInstitutionId(profile.institution_id);

          const { data: inst, error: instError } = await supabase
            .from('institutions')
            .select('type')
            .eq('id', profile.institution_id)
            .single();

          if (!instError && inst) {
            setInstitutionType(inst.type);
          }
        } else {
          setMessage({
            type: 'error',
            text: 'No institution found for your account',
          });
        }
      } catch (error) {
        console.error('Error loading institution:', error);
        setMessage({ type: 'error', text: 'Failed to load institution' });
      } finally {
        setLoading(false);
      }
    };

    loadInstitution();
  }, [user?.id]);

  // ============================================
  // LOAD QUESTIONS
  // ============================================
  useEffect(() => {
    const loadQuestions = async () => {
      if (!institutionId || !user?.id) return;
      setLoading(true);

      try {
        const table = isMCQ ? 'mcq_questions' : 'theory_questions';

        const { data, error } = await supabase
          .from(table)
          .select('*')
          .eq('institution_id', institutionId)
          .eq('created_by', user.id)
          .eq('is_approved', true)
          .order('created_at', { ascending: false });

        if (error) throw error;

        const mapped = (data || []).map((q: any) => ({
          ...q,
          question_type: isMCQ ? 'MCQ' : 'Theory',
        }));

        setQuestions(mapped);
        setFilteredQuestions(mapped);

        const uniqueSubjects = [
          ...new Set(mapped.map((q: any) => q.subject || '').filter(Boolean)),
        ];
        setSubjects(uniqueSubjects);
      } catch (error: any) {
        console.error('Error loading questions:', error);
        setMessage({
          type: 'error',
          text: `Failed to load questions: ${error.message}`,
        });
      } finally {
        setLoading(false);
      }
    };

    loadQuestions();
  }, [institutionId, isMCQ, user?.id]);

  // ============================================
  // APPLY FILTERS
  // ============================================
  useEffect(() => {
    let filtered = [...questions];

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (q) =>
          q.question_text.toLowerCase().includes(term) ||
          q.topic?.toLowerCase().includes(term) ||
          q.subject?.toLowerCase().includes(term)
      );
    }

    if (filterDifficulty !== 'all') {
      filtered = filtered.filter((q) => q.difficulty === filterDifficulty);
    }

    if (filterTopic) {
      filtered = filtered.filter((q) =>
        q.topic?.toLowerCase().includes(filterTopic.toLowerCase())
      );
    }

    if (selectedSubject) {
      filtered = filtered.filter((q) => q.subject === selectedSubject);
    }

    setFilteredQuestions(filtered);
  }, [questions, searchTerm, filterDifficulty, filterTopic, selectedSubject]);

  const showMessage = (type: string, text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  // ============================================
  // JSON PARSER
  // ============================================
  const cleanAndParseJSON = (content: string): any[] => {
    if (!content || typeof content !== 'string') {
      throw new Error('Invalid content: content is empty or not a string');
    }

    let cleaned = content
      .replace(/```json\s*/gi, '')
      .replace(/```\s*/g, '')
      .trim();

    let jsonStr = '';
    const arrayStart = cleaned.indexOf('[');
    const arrayEnd = cleaned.lastIndexOf(']');

    if (arrayStart !== -1 && arrayEnd !== -1 && arrayEnd > arrayStart) {
      jsonStr = cleaned.substring(arrayStart, arrayEnd + 1);
    } else {
      const objStart = cleaned.indexOf('{');
      const objEnd = cleaned.lastIndexOf('}');
      if (objStart !== -1 && objEnd !== -1 && objEnd > objStart) {
        jsonStr = `[${cleaned.substring(objStart, objEnd + 1)}]`;
      } else {
        throw new Error('No JSON array or object found in response');
      }
    }

    jsonStr = jsonStr.replace(/,\s*}/g, '}').replace(/,\s*\]/g, ']');
    jsonStr = jsonStr.replace(
      /([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g,
      '$1"$2":'
    );
    jsonStr = jsonStr.replace(/:\s*'([^']*)'/g, ':"$1"');
    jsonStr = jsonStr.replace(/\}\s*\{/g, '}, {');
    jsonStr = jsonStr.replace(/"\s*\n\s*"/g, '');
    jsonStr = jsonStr.replace(/\s+/g, ' ');

    try {
      return JSON.parse(jsonStr);
    } catch {
      const aggressive = jsonStr.replace(/,\s*}/g, '}').replace(/,\s*\]/g, ']');
      try {
        return JSON.parse(aggressive);
      } catch {
        const objects = aggressive.match(/\{[^{}]*\}/g);
        if (objects && objects.length > 0) {
          const parsedObjects = objects
            .map((obj) => {
              try {
                const cleanObj = obj
                  .replace(/,\s*}/g, '}')
                  .replace(
                    /([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g,
                    '$1"$2":'
                  )
                  .replace(/:\s*'([^']*)'/g, ':"$1"');
                return JSON.parse(cleanObj);
              } catch {
                return null;
              }
            })
            .filter((obj) => obj !== null);

          if (parsedObjects.length > 0) return parsedObjects;
        }
        throw new Error(`Failed to parse JSON after multiple attempts.`);
      }
    }
  };

  // ============================================
  // AI GENERATE
  // ============================================
  const handleAIGenerate = async () => {
    if (!genConfig.topic || !genConfig.classLevel) {
      showMessage('error', 'Please enter topic and class/level');
      return;
    }

    const requestedCost = getCreditCost(genConfig.numberOfQuestions);

    if (creditBalance < requestedCost) {
      showMessage(
        'error',
        `❌ Insufficient credits. You need ${requestedCost} credit(s) to generate ${genConfig.numberOfQuestions} questions. Your balance: ${creditBalance}`
      );
      return;
    }

    setGenerating(true);
    setGeneratedQuestions(null);
    setGenerationWarning(null);

    try {
      const result = await aiService.generateWithFallback(
        isMCQ ? 'mcq' : 'theory',
        {
          institutionType: isUniversity ? 'University' : 'Secondary',
          topic: genConfig.topic,
          courseName: genConfig.courseName || genConfig.topic,
          classLevel: genConfig.classLevel,
          department: genConfig.department || undefined,
          faculty: genConfig.faculty || undefined,
          levelCategory: genConfig.levelCategory,
          numberOfQuestions: genConfig.numberOfQuestions,
          difficulty: genConfig.difficulty,
          keywords: genConfig.keywords,
          additionalInstructions: genConfig.additionalInstructions,
          examStandard: genConfig.examStandard,
        },
        user?.id
      );

      let questionsData: any[] = [];
      try {
        questionsData = cleanAndParseJSON(result.content);
      } catch (parseError: any) {
        showMessage(
          'error',
          `Failed to parse generated questions: ${parseError.message}`
        );
        setGenerating(false);
        return;
      }

      if (!Array.isArray(questionsData) || questionsData.length === 0) {
        showMessage('error', 'No valid questions generated');
        setGenerating(false);
        return;
      }

      // ---- Quality filter ----
      const rejected: { q: any; reason: string }[] = [];
      const cleanQuestions = questionsData.filter((q: any) => {
        const check = isQuestionClean(q, isMCQ);
        if (!check.ok) {
          rejected.push({ q, reason: check.reason || 'unknown' });
          return false;
        }
        return true;
      });

      if (rejected.length > 0) {
        console.warn('Rejected AI questions:', rejected);
      }

      if (cleanQuestions.length === 0) {
        showMessage(
          'error',
          'The AI generated questions that failed validation (contained reasoning, duplicates, or missing fields). Please try again with a more specific topic.'
        );
        setGenerating(false);
        return;
      }

      const questionsWithMetadata = cleanQuestions.map((q: any) => ({
        ...q,
        subject: genConfig.courseName || genConfig.topic || 'General',
        topic: genConfig.topic,
        class_level: genConfig.classLevel,
      }));

      // ---- Charge based on what actually came back ----
      const actualCost = getCreditCost(questionsWithMetadata.length);

      const deducted = await deductCredits(
        actualCost,
        `AI generated ${questionsWithMetadata.length} ${
          isMCQ ? 'MCQ' : 'Theory'
        } questions on "${genConfig.topic}"`
      );

      if (!deducted) {
        setGenerating(false);
        return;
      }

      setGeneratedQuestions(questionsWithMetadata);

      if (rejected.length > 0) {
        setGenerationWarning(
          `${rejected.length} question(s) were discarded for quality reasons (AI reasoning leaked, duplicate options, or missing fields).`
        );
        showMessage(
          'warning',
          `${questionsWithMetadata.length} usable questions generated. ${rejected.length} discarded. ${actualCost} credit(s) deducted.`
        );
      } else {
        showMessage(
          'success',
          `${questionsWithMetadata.length} questions generated! ${actualCost} credit(s) deducted. Remaining: ${(
            creditBalance - actualCost
          ).toFixed(2)}`
        );
      }
    } catch (error: any) {
      console.error('Generation error:', error);
      showMessage('error', `Failed to generate: ${error.message}`);
    } finally {
      setGenerating(false);
    }
  };

  // ============================================
  // SAVE GENERATED
  // ============================================
  const handleSaveGeneratedQuestions = async () => {
    if (!generatedQuestions || generatedQuestions.length === 0) {
      showMessage('error', 'No questions to save');
      return;
    }

    setFormLoading(true);
    try {
      let savedCount = 0;
      let errorCount = 0;
      const table = isMCQ ? 'mcq_questions' : 'theory_questions';

      for (const q of generatedQuestions) {
        let marksValue = 1;
        if (q.marks !== undefined && q.marks !== null) {
          const parsed =
            typeof q.marks === 'string' ? parseFloat(q.marks) : q.marks;
          if (!isNaN(parsed) && parsed > 0) {
            marksValue = Math.round(parsed);
          }
        }

        const subjectValue =
          q.subject || genConfig.courseName || genConfig.topic || 'General';
        const difficultyValue = q.difficulty || genConfig.difficulty || 'Medium';

        const insertData: any = {
          institution_id: institutionId,
          created_by: user?.id,
          question_text: q.question_text,
          difficulty: difficultyValue,
          topic: q.topic || genConfig.topic || 'General',
          subject: subjectValue,
          marks: marksValue,
          is_approved: true,
        };

        if (isMCQ) {
          insertData.option_a = q.option_a || '';
          insertData.option_b = q.option_b || '';
          insertData.option_c = q.option_c || '';
          insertData.option_d = q.option_d || '';
          insertData.correct_answer = q.correct_answer || 'A';
          insertData.explanation = q.explanation || '';
        } else {
          insertData.question_type = q.question_type || 'Essay';
          insertData.model_answer = q.model_answer || '';
          insertData.marking_rubric = q.marking_rubric || {};
          insertData.word_limit_min = q.word_limit_min || null;
          insertData.word_limit_max = q.word_limit_max || null;
        }

        const { error } = await supabase.from(table).insert(insertData);
        if (error) {
          errorCount++;
        } else {
          savedCount++;
        }
      }

      if (savedCount > 0) {
        showMessage(
          'success',
          `${savedCount} questions saved successfully${
            errorCount > 0 ? `, ${errorCount} failed` : ''
          }`
        );

        const { data } = await supabase
          .from(table)
          .select('*')
          .eq('institution_id', institutionId)
          .eq('created_by', user?.id)
          .eq('is_approved', true)
          .order('created_at', { ascending: false });

        if (data) {
          const mapped = data.map((q: any) => ({
            ...q,
            question_type: isMCQ ? 'MCQ' : 'Theory',
          }));
          setQuestions(mapped);
          setFilteredQuestions(mapped);
        }

        setJustSaved(true);
      } else {
        showMessage('error', `Failed to save questions. ${errorCount} errors.`);
      }

      setGeneratedQuestions(null);
      setGenerationWarning(null);
      setShowGenerateModal(false);
    } catch (error: any) {
      console.error('Save error:', error);
      showMessage('error', `Failed to save: ${error.message}`);
    } finally {
      setFormLoading(false);
    }
  };

  // ============================================
  // PDF EXTRACT
  // ============================================
  const handlePDFExtract = async () => {
    if (!pdfFile) {
      showMessage('error', 'Please select a document file');
      return;
    }
    if (!pdfMetadata.subject) {
      showMessage('error', 'Please enter a subject');
      return;
    }
    if (!pdfMetadata.classLevel) {
      showMessage('error', 'Please enter a class/level');
      return;
    }

    const requestedCost = getCreditCost(pdfMetadata.numberOfQuestions);

    if (creditBalance < requestedCost) {
      showMessage(
        'error',
        `❌ Insufficient credits. You need ${requestedCost} credit(s). Your balance: ${creditBalance}`
      );
      return;
    }

    setExtractingPDF(true);
    try {
      let text = '';
      try {
        text = await pdfFile.text();
      } catch {
        showMessage(
          'error',
          "Failed to read file content. Please ensure it's a text-based document."
        );
        setExtractingPDF(false);
        return;
      }

      if (text.length < 100) {
        showMessage(
          'error',
          'Document content too short or unreadable. Please try a different file.'
        );
        setExtractingPDF(false);
        return;
      }

      // Cap at ~8000 chars to keep the prompt within token limits
      const truncatedText = text.substring(0, 8000);

      const result = await aiService.generateWithFallback(
        isMCQ ? 'mcq' : 'theory',
        {
          institutionType: isUniversity ? 'University' : 'Secondary',
          topic: pdfMetadata.subject,
          courseName: pdfMetadata.courseName || pdfMetadata.subject,
          classLevel: pdfMetadata.classLevel,
          numberOfQuestions: pdfMetadata.numberOfQuestions || 10,
          difficulty: pdfMetadata.difficulty,
          keywords: pdfMetadata.keywords,
          additionalInstructions: pdfMetadata.additionalInstructions,
          examStandard: pdfMetadata.examStandard,
          sourceDocumentText: truncatedText,
        },
        user?.id
      );

      let questionsData: any[] = [];
      try {
        questionsData = cleanAndParseJSON(result.content);
      } catch (parseError: any) {
        showMessage(
          'error',
          `Failed to parse extracted questions: ${parseError.message}`
        );
        setExtractingPDF(false);
        return;
      }

      if (!Array.isArray(questionsData) || questionsData.length === 0) {
        showMessage('error', 'No questions extracted from document');
        setExtractingPDF(false);
        return;
      }

      // ---- Quality filter ----
      const rejected: { q: any; reason: string }[] = [];
      const cleanQuestions = questionsData.filter((q: any) => {
        const check = isQuestionClean(q, isMCQ);
        if (!check.ok) {
          rejected.push({ q, reason: check.reason || 'unknown' });
          return false;
        }
        return true;
      });

      if (rejected.length > 0) {
        console.warn('Rejected extracted questions:', rejected);
      }

      if (cleanQuestions.length === 0) {
        showMessage(
          'error',
          'Extracted questions failed validation. Please try a different document.'
        );
        setExtractingPDF(false);
        return;
      }

      const questionsWithMetadata = cleanQuestions.map((q: any) => ({
        ...q,
        topic: pdfMetadata.subject,
        subject: pdfMetadata.courseName || pdfMetadata.subject,
        class_level: pdfMetadata.classLevel,
        difficulty: pdfMetadata.difficulty,
      }));

      const actualCost = getCreditCost(questionsWithMetadata.length);

      const deducted = await deductCredits(
        actualCost,
        `AI extracted ${questionsWithMetadata.length} questions from document`
      );

      if (!deducted) {
        setExtractingPDF(false);
        return;
      }

      setGeneratedQuestions(questionsWithMetadata);
      if (rejected.length > 0) {
        setGenerationWarning(
          `${rejected.length} question(s) were discarded for quality reasons.`
        );
      } else {
        setGenerationWarning(null);
      }

      setShowPDFExtractModal(false);
      setPdfFile(null);

      setPdfMetadata({
        subject: '',
        courseName: '',
        classLevel: '',
        numberOfQuestions: 10,
        difficulty: 'Medium',
        examStandard: 'WAEC',
        keywords: '',
        additionalInstructions: '',
      });

      showMessage(
        'success',
        `${questionsWithMetadata.length} questions extracted! ${actualCost} credit(s) deducted.`
      );
      setShowGenerateModal(true);
    } catch (error: any) {
      console.error('PDF extraction error:', error);
      showMessage('error', `Failed to extract: ${error.message}`);
    } finally {
      setExtractingPDF(false);
    }
  };

  // ============================================
  // CSV IMPORT
  // ============================================
  const handleCSVImport = async () => {
    if (!csvFile) {
      showMessage('error', 'Please select a CSV file');
      return;
    }
    setFormLoading(true);
    try {
      const text = await csvFile.text();
      const lines = text.split('\n');
      const headers = lines[0]
        .split(',')
        .map((h: string) => h.trim().toLowerCase());

      const questionsData: any[] = [];
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const values = lines[i].split(',').map((v: string) => v.trim());
        const q: any = {};
        headers.forEach((h: string, idx: number) => {
          q[h] = values[idx] || '';
        });
        questionsData.push(q);
      }

      let savedCount = 0;
      let errorCount = 0;
      const table = isMCQ ? 'mcq_questions' : 'theory_questions';

      for (const q of questionsData) {
        const subjectValue = q.subject || q.topic || 'General';
        const insertData: any = {
          institution_id: institutionId,
          created_by: user?.id,
          question_text: q.question_text || q.question || q.text,
          difficulty: q.difficulty || 'Medium',
          topic: q.topic || subjectValue,
          subject: subjectValue,
          marks: parseInt(q.marks) || 1,
          is_approved: true,
        };
        if (isMCQ) {
          insertData.option_a = q.option_a || q.a || '';
          insertData.option_b = q.option_b || q.b || '';
          insertData.option_c = q.option_c || q.c || '';
          insertData.option_d = q.option_d || q.d || '';
          insertData.correct_answer = q.correct_answer || q.answer || 'A';
          insertData.explanation = q.explanation || '';
        } else {
          insertData.question_type = q.question_type || 'Essay';
          insertData.model_answer = q.model_answer || q.answer || '';
        }
        const { error } = await supabase.from(table).insert(insertData);
        if (error) errorCount++;
        else savedCount++;
      }

      if (savedCount > 0) {
        showMessage(
          'success',
          `${savedCount} questions imported successfully${
            errorCount > 0 ? `, ${errorCount} failed` : ''
          }`
        );
        const { data } = await supabase
          .from(table)
          .select('*')
          .eq('institution_id', institutionId)
          .eq('created_by', user?.id)
          .eq('is_approved', true)
          .order('created_at', { ascending: false });

        if (data) {
          const mapped = data.map((q: any) => ({
            ...q,
            question_type: isMCQ ? 'MCQ' : 'Theory',
          }));
          setQuestions(mapped);
          setFilteredQuestions(mapped);
        }

        setJustSaved(true);
      } else {
        showMessage(
          'error',
          `Failed to import questions. ${errorCount} errors.`
        );
      }

      setShowImportModal(false);
      setCsvFile(null);
    } catch (error: any) {
      showMessage('error', `Failed to import: ${error.message}`);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    if (!confirm('Are you sure you want to delete this question?')) return;
    try {
      const table = isMCQ ? 'mcq_questions' : 'theory_questions';
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;
      showMessage('success', 'Question deleted');
      setQuestions(questions.filter((q) => q.id !== id));
      setFilteredQuestions(filteredQuestions.filter((q) => q.id !== id));
    } catch (error: any) {
      showMessage('error', `Failed to delete: ${error.message}`);
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty?.toLowerCase()) {
      case 'easy':
        return 'badge-easy';
      case 'medium':
        return 'badge-medium';
      case 'hard':
        return 'badge-hard';
      case 'expert':
        return 'badge-expert';
      default:
        return 'badge-medium';
    }
  };

  // ============================================
  // MEMOIZED HEAVY TREES
  // ============================================
  const questionsList = useMemo(() => {
    if (filteredQuestions.length === 0) {
      return (
        <div
          className="empty-state"
          style={{
            textAlign: 'center',
            padding: '60px 20px',
            background: '#f8fafc',
            borderRadius: '12px',
          }}
        >
          <div style={{ fontSize: '4rem', marginBottom: '12px' }}>📚</div>
          <p style={{ color: '#6b7a8f', fontSize: '16px' }}>
            No questions available. Generate, import, or extract from document!
          </p>
        </div>
      );
    }

    return (
      <div className="questions-list">
        {filteredQuestions.map((q) => (
          <div
            key={q.id}
            className="question-card"
            style={{
              background: 'white',
              border: '1px solid #e5e7eb',
              borderRadius: '10px',
              padding: '16px',
              marginBottom: '12px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
            }}
          >
            <div
              className="q-header"
              style={{
                display: 'flex',
                gap: '10px',
                flexWrap: 'wrap',
                alignItems: 'center',
                marginBottom: '10px',
              }}
            >
              <span
                className={`q-difficulty ${getDifficultyColor(q.difficulty)}`}
                style={{
                  padding: '2px 12px',
                  borderRadius: '12px',
                  fontSize: '12px',
                  fontWeight: '600',
                  background:
                    q.difficulty === 'Easy'
                      ? '#dcfce7'
                      : q.difficulty === 'Medium'
                      ? '#fef3c7'
                      : q.difficulty === 'Hard'
                      ? '#fee2e2'
                      : '#f3e8ff',
                  color:
                    q.difficulty === 'Easy'
                      ? '#166534'
                      : q.difficulty === 'Medium'
                      ? '#92400e'
                      : q.difficulty === 'Hard'
                      ? '#991b1b'
                      : '#6d28d9',
                }}
              >
                {q.difficulty || 'Medium'}
              </span>
              <span
                className="q-type"
                style={{
                  padding: '2px 12px',
                  borderRadius: '12px',
                  fontSize: '12px',
                  fontWeight: '600',
                  background: '#dbeafe',
                  color: '#1e40af',
                }}
              >
                {q.question_type}
              </span>
              <span
                className="q-marks"
                style={{
                  padding: '2px 12px',
                  borderRadius: '12px',
                  fontSize: '12px',
                  fontWeight: '600',
                  background: '#fce7f3',
                  color: '#9d174d',
                }}
              >
                {q.marks} mark{q.marks > 1 ? 's' : ''}
              </span>
              <span
                className="q-subject"
                style={{
                  padding: '2px 12px',
                  borderRadius: '12px',
                  fontSize: '12px',
                  background: '#f1f5f9',
                  color: '#475569',
                }}
              >
                {q.subject || q.topic || 'General'}
              </span>
              <button
                className="q-delete"
                onClick={() => handleDeleteQuestion(q.id)}
                style={{
                  marginLeft: 'auto',
                  padding: '4px 10px',
                  border: 'none',
                  borderRadius: '4px',
                  background: '#fee2e2',
                  color: '#991b1b',
                  cursor: 'pointer',
                  fontSize: '14px',
                }}
              >
                🗑️
              </button>
            </div>
            <div className="q-content">
              <MarkdownRenderer content={q.question_text} />
              {isMCQ && (
                <div
                  className="q-options"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '4px 16px',
                    marginTop: '8px',
                    padding: '8px 12px',
                    background: '#f8fafc',
                    borderRadius: '6px',
                  }}
                >
                  <span>
                    <MarkdownRenderer content={`A) ${q.option_a ?? ''}`} />
                  </span>
                  <span>
                    <MarkdownRenderer content={`B) ${q.option_b ?? ''}`} />
                  </span>
                  <span>
                    <MarkdownRenderer content={`C) ${q.option_c ?? ''}`} />
                  </span>
                  <span>
                    <MarkdownRenderer content={`D) ${q.option_d ?? ''}`} />
                  </span>
                  <span
                    className="q-answer"
                    style={{
                      gridColumn: '1 / -1',
                      fontWeight: '600',
                      color: '#166534',
                      marginTop: '4px',
                    }}
                  >
                    ✅ Answer: {q.correct_answer}
                  </span>
                </div>
              )}
              {q.explanation && (
                <div
                  className="q-explanation"
                  style={{
                    marginTop: '8px',
                    padding: '8px 12px',
                    background: '#fef3c7',
                    borderRadius: '6px',
                    fontSize: '14px',
                  }}
                >
                  💡 <MarkdownRenderer content={q.explanation} />
                </div>
              )}
              {!isMCQ && q.model_answer && (
                <div
                  className="q-model-answer"
                  style={{
                    marginTop: '8px',
                    padding: '8px 12px',
                    background: '#dcfce7',
                    borderRadius: '6px',
                  }}
                >
                  <strong>📝 Model Answer:</strong>
                  <MarkdownRenderer content={q.model_answer} />
                </div>
              )}
              {q.topic && (
                <span
                  className="q-topic"
                  style={{
                    display: 'inline-block',
                    marginTop: '8px',
                    padding: '2px 10px',
                    borderRadius: '4px',
                    background: '#e0f2fe',
                    color: '#0369a1',
                    fontSize: '12px',
                  }}
                >
                  📂 {q.topic}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }, [filteredQuestions, isMCQ]);

  const generatedPreview = useMemo(() => {
    if (!generatedQuestions || generatedQuestions.length === 0) return null;

    return (
      <div
        className="generated-questions-preview"
        style={{
          marginTop: '16px',
          border: '1px solid #e5e7eb',
          borderRadius: '8px',
          overflow: 'hidden',
        }}
      >
        <div
          className="generated-header"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px 16px',
            background: '#f8fafc',
            borderBottom: '1px solid #e5e7eb',
          }}
        >
          <h4 style={{ margin: 0 }}>📄 Generated Questions Preview</h4>
          <div className="generated-actions">
            <button
              className="btn-sm btn-secondary"
              onClick={() => {
                navigator.clipboard.writeText(
                  JSON.stringify(generatedQuestions, null, 2)
                );
                showMessage('success', 'Copied to clipboard!');
              }}
              style={{
                padding: '4px 12px',
                background: '#f1f5f9',
                border: '1px solid #d1d5db',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '12px',
              }}
            >
              📋 Copy
            </button>
          </div>
        </div>
        <div
          className="questions-list"
          style={{ padding: '12px 16px', maxHeight: '300px', overflowY: 'auto' }}
        >
          {generatedQuestions.map((q: any, idx: number) => (
            <div
              key={idx}
              className="question-card"
              style={{
                border: '1px solid #e5e7eb',
                borderRadius: '6px',
                padding: '12px',
                marginBottom: '8px',
              }}
            >
              <div
                className="q-header"
                style={{
                  display: 'flex',
                  gap: '8px',
                  flexWrap: 'wrap',
                  marginBottom: '6px',
                }}
              >
                <span
                  className="q-difficulty"
                  style={{
                    padding: '2px 10px',
                    borderRadius: '12px',
                    fontSize: '11px',
                    fontWeight: '600',
                    background: '#f1f5f9',
                    color: '#475569',
                  }}
                >
                  {q.difficulty || 'Medium'}
                </span>
                <span
                  className="q-type"
                  style={{
                    padding: '2px 10px',
                    borderRadius: '12px',
                    fontSize: '11px',
                    fontWeight: '600',
                    background: '#dbeafe',
                    color: '#1e40af',
                  }}
                >
                  {isMCQ ? 'MCQ' : 'Theory'}
                </span>
                <span
                  className="q-marks"
                  style={{
                    padding: '2px 10px',
                    borderRadius: '12px',
                    fontSize: '11px',
                    fontWeight: '600',
                    background: '#fce7f3',
                    color: '#9d174d',
                  }}
                >
                  {q.marks || 1} marks
                </span>
              </div>
              <div className="q-content">
                <MarkdownRenderer content={q.question_text} />
                {isMCQ && (
                  <div
                    className="q-options"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '2px 12px',
                      marginTop: '6px',
                      fontSize: '13px',
                    }}
                  >
                    <span>
                      <MarkdownRenderer content={`A) ${q.option_a ?? ''}`} />
                    </span>
                    <span>
                      <MarkdownRenderer content={`B) ${q.option_b ?? ''}`} />
                    </span>
                    <span>
                      <MarkdownRenderer content={`C) ${q.option_c ?? ''}`} />
                    </span>
                    <span>
                      <MarkdownRenderer content={`D) ${q.option_d ?? ''}`} />
                    </span>
                    <span
                      style={{
                        gridColumn: '1 / -1',
                        fontWeight: '600',
                        color: '#166534',
                      }}
                    >
                      ✅ Answer: {q.correct_answer}
                    </span>
                  </div>
                )}
                {!isMCQ && q.model_answer && (
                  <div style={{ marginTop: '6px', fontSize: '13px' }}>
                    <strong>📝 Model Answer:</strong>{' '}
                    {String(q.model_answer).substring(0, 100)}...
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }, [generatedQuestions, isMCQ]);

  // ============================================
  // RENDER
  // ============================================
  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading question bank...</p>
      </div>
    );
  }

  return (
    <FormPage
      title={`📚 ${isMCQ ? 'MCQ' : 'Theory'} Question Bank`}
      subtitle={`Manage ${
        isMCQ ? 'multiple-choice' : 'theory'
      } questions for your institution`}
      onSave={() => {}}
      saveLoading={formLoading}
      maxWidth="xl"
    >
      {/* Credit Badge */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          marginBottom: '12px',
        }}
      >
        <span
          style={{
            padding: '8px 16px',
            background: 'linear-gradient(135deg, #fef3c7, #fde68a)',
            color: '#92400e',
            borderRadius: '999px',
            fontWeight: 800,
            fontSize: '0.9rem',
            boxShadow: '0 4px 10px rgba(245, 158, 11, 0.15)',
          }}
        >
          🪙 {loadingBalance ? '...' : creditBalance.toFixed(2)} AI Credits
        </span>
      </div>

      {/* Message */}
      {message && (
        <div className={`alert alert-${message.type}`}>
          {message.text}
          <button className="alert-close" onClick={() => setMessage(null)}>
            ✕
          </button>
        </div>
      )}

      {/* Action Buttons */}
      {justSaved ? (
        <div
          className="qb-actions"
          style={{
            display: 'flex',
            gap: '10px',
            flexWrap: 'wrap',
            marginBottom: '16px',
            padding: '16px',
            background: 'linear-gradient(135deg, #dcfce7, #bbf7d0)',
            borderRadius: '12px',
            border: '1px solid #86efac',
          }}
        >
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
            }}
          >
            <strong style={{ color: '#166534', fontSize: '1.05rem' }}>
              ✅ Questions saved successfully!
            </strong>
            <span style={{ color: '#15803d', fontSize: '0.9rem' }}>
              What would you like to do next?
            </span>
          </div>
          <button
            className="btn-primary"
            onClick={() => {
              setJustSaved(false);
              setShowGenerateModal(true);
              setGenMethod('ai');
            }}
            style={{
              padding: '12px 24px',
              background: 'linear-gradient(135deg, #7c3aed, #8b5cf6)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '10px',
              fontWeight: 800,
              cursor: 'pointer',
              fontSize: '0.95rem',
            }}
          >
            🤖 Generate More Questions
          </button>
          <button
            className="btn-secondary"
            onClick={() => navigate('/teacher')}
            style={{
              padding: '12px 24px',
              background: '#ffffff',
              color: '#0369a1',
              border: '1.5px solid rgba(2, 132, 199, 0.3)',
              borderRadius: '10px',
              fontWeight: 800,
              cursor: 'pointer',
              fontSize: '0.95rem',
            }}
          >
            🏠 Back to Dashboard
          </button>
        </div>
      ) : (
        <div
          className="qb-actions"
          style={{
            display: 'flex',
            gap: '10px',
            flexWrap: 'wrap',
            marginBottom: '16px',
          }}
        >
          <button
            className="btn-primary"
            onClick={() => setShowGenerateModal(true)}
            style={{
              padding: '10px 20px',
              background: 'linear-gradient(135deg, #7c3aed, #8b5cf6)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            🤖 Generate Questions
          </button>
          <button
            className="btn-secondary"
            onClick={() => setShowImportModal(true)}
          >
            📥 Import CSV
          </button>
          <button
            className="btn-secondary"
            onClick={() => setShowPDFExtractModal(true)}
          >
            📄 Extract from Document
          </button>
          <button
            className="btn-secondary"
            onClick={() =>
              navigate(`/teacher/question-bank-form/${isMCQ ? 'theory' : 'mcq'}`)
            }
          >
            🔄 Switch to {isMCQ ? 'Theory' : 'MCQ'}
          </button>
        </div>
      )}

      {/* Filters */}
      <div
        className="qb-filters"
        style={{
          display: 'flex',
          gap: '10px',
          flexWrap: 'wrap',
          marginBottom: '16px',
          alignItems: 'center',
        }}
      >
        <input
          type="text"
          placeholder="🔍 Search questions..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            flex: '2',
            minWidth: '150px',
            padding: '8px 12px',
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            fontSize: '14px',
          }}
        />
        <select
          value={filterDifficulty}
          onChange={(e) => setFilterDifficulty(e.target.value)}
          style={{
            padding: '8px 12px',
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            fontSize: '14px',
            background: 'white',
          }}
        >
          <option value="all">All Difficulties</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
          <option value="Expert">Expert</option>
        </select>
        <input
          type="text"
          placeholder="Filter by topic"
          value={filterTopic}
          onChange={(e) => setFilterTopic(e.target.value)}
          style={{
            flex: '1',
            minWidth: '120px',
            padding: '8px 12px',
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            fontSize: '14px',
          }}
        />
        {subjects.length > 0 && (
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            style={{
              padding: '8px 12px',
              border: '1px solid #d1d5db',
              borderRadius: '6px',
              fontSize: '14px',
              background: 'white',
            }}
          >
            <option value="">All Subjects</option>
            {subjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        )}
        <span
          style={{ padding: '8px 12px', color: '#6b7a8f', fontWeight: '500' }}
        >
          {filteredQuestions.length} questions
        </span>
      </div>

      {/* Questions List */}
      {questionsList}

      {/* ============================================================
          GENERATE MODAL
         ============================================================ */}
      {showGenerateModal && (
        <div
          className="modal-overlay"
          onClick={() => {
            setShowGenerateModal(false);
            setGeneratedQuestions(null);
            setGenerationWarning(null);
          }}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '700px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              className="modal-header"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '16px 24px',
                borderBottom: '1px solid #e5e7eb',
              }}
            >
              <h3 style={{ margin: 0 }}>
                🤖 Generate {isMCQ ? 'MCQ' : 'Theory'} Questions
              </h3>
              <button
                className="modal-close"
                onClick={() => {
                  setShowGenerateModal(false);
                  setGeneratedQuestions(null);
                  setGenerationWarning(null);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '24px',
                  cursor: 'pointer',
                  color: '#94a3b8',
                }}
              >
                ✕
              </button>
            </div>

            <div
              className="gen-methods"
              style={{
                display: 'flex',
                gap: '8px',
                padding: '12px 24px',
                borderBottom: '1px solid #e5e7eb',
              }}
            >
              <button
                className={`gen-method ${genMethod === 'ai' ? 'active' : ''}`}
                onClick={() => setGenMethod('ai')}
                style={{
                  padding: '8px 16px',
                  borderRadius: '6px',
                  border: '1px solid #d1d5db',
                  background: genMethod === 'ai' ? '#0284c7' : 'white',
                  color: genMethod === 'ai' ? 'white' : '#475569',
                  cursor: 'pointer',
                  fontWeight: '500',
                }}
              >
                🤖 AI Generate
              </button>
              <button
                className={`gen-method ${genMethod === 'pdf' ? 'active' : ''}`}
                onClick={() => setGenMethod('pdf')}
                style={{
                  padding: '8px 16px',
                  borderRadius: '6px',
                  border: '1px solid #d1d5db',
                  background: genMethod === 'pdf' ? '#0284c7' : 'white',
                  color: genMethod === 'pdf' ? 'white' : '#475569',
                  cursor: 'pointer',
                  fontWeight: '500',
                }}
              >
                📄 From Document
              </button>
              <button
                className={`gen-method ${
                  genMethod === 'manual' ? 'active' : ''
                }`}
                onClick={() => setGenMethod('manual')}
                style={{
                  padding: '8px 16px',
                  borderRadius: '6px',
                  border: '1px solid #d1d5db',
                  background: genMethod === 'manual' ? '#0284c7' : 'white',
                  color: genMethod === 'manual' ? 'white' : '#475569',
                  cursor: 'pointer',
                  fontWeight: '500',
                }}
              >
                ✏️ Manual Entry
              </button>
            </div>

            <div
              className="modal-body"
              style={{
                padding: '20px 24px',
                overflowY: 'auto',
                flex: 1,
              }}
            >
              {/* Generation warning (if some questions were discarded) */}
              {generationWarning && (
                <div
                  className="alert alert-warning"
                  style={{ marginBottom: '16px' }}
                >
                  ⚠️ {generationWarning}
                </div>
              )}

              {genMethod === 'ai' && (
                <>
                  <div className="form-group">
                    <label>Topic *</label>
                    <input
                      type="text"
                      placeholder="e.g., Algebra, Data Structures"
                      value={genConfig.topic}
                      onChange={(e) =>
                        setGenConfig({ ...genConfig, topic: e.target.value })
                      }
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #d1d5db',
                        borderRadius: '6px',
                      }}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Subject/Course</label>
                    <input
                      type="text"
                      placeholder="e.g., Mathematics, Computer Science"
                      value={genConfig.courseName}
                      onChange={(e) =>
                        setGenConfig({ ...genConfig, courseName: e.target.value })
                      }
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #d1d5db',
                        borderRadius: '6px',
                      }}
                    />
                  </div>

                  {isUniversity && (
                    <>
                      <div className="form-group">
                        <label>Faculty</label>
                        <input
                          type="text"
                          placeholder="e.g., Faculty of Science"
                          value={genConfig.faculty}
                          onChange={(e) =>
                            setGenConfig({
                              ...genConfig,
                              faculty: e.target.value,
                            })
                          }
                          style={{
                            width: '100%',
                            padding: '8px 12px',
                            border: '1px solid #d1d5db',
                            borderRadius: '6px',
                          }}
                        />
                      </div>
                      <div className="form-group">
                        <label>Department</label>
                        <input
                          type="text"
                          placeholder="e.g., Computer Science"
                          value={genConfig.department}
                          onChange={(e) =>
                            setGenConfig({
                              ...genConfig,
                              department: e.target.value,
                            })
                          }
                          style={{
                            width: '100%',
                            padding: '8px 12px',
                            border: '1px solid #d1d5db',
                            borderRadius: '6px',
                          }}
                        />
                      </div>
                      <div className="form-group">
                        <label>Level Category</label>
                        <select
                          value={genConfig.levelCategory}
                          onChange={(e) =>
                            setGenConfig({
                              ...genConfig,
                              levelCategory: e.target.value as any,
                            })
                          }
                          style={{
                            width: '100%',
                            padding: '8px 12px',
                            border: '1px solid #d1d5db',
                            borderRadius: '6px',
                          }}
                        >
                          <option value="undergraduate">Undergraduate</option>
                          <option value="postgraduate">
                            Postgraduate (PGD, Master's, PhD)
                          </option>
                        </select>
                      </div>
                    </>
                  )}

                  <div className="form-group">
                    <label>Class/Level *</label>
                    <input
                      type="text"
                      placeholder="e.g., SS2, 200L, JS3"
                      value={genConfig.classLevel}
                      onChange={(e) =>
                        setGenConfig({ ...genConfig, classLevel: e.target.value })
                      }
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #d1d5db',
                        borderRadius: '6px',
                      }}
                      required
                    />
                  </div>

                  <div
                    className="form-row"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '12px',
                    }}
                  >
                    <div className="form-group">
                      <label>Number of Questions (Max 15)</label>
                      <input
                        type="number"
                        value={genConfig.numberOfQuestions}
                        onChange={(e) => {
                          const val = parseInt(e.target.value) || 1;
                          setGenConfig({
                            ...genConfig,
                            numberOfQuestions: Math.min(
                              Math.max(val, 1),
                              MAX_QUESTIONS_PER_GENERATION
                            ),
                          });
                        }}
                        min="1"
                        max={MAX_QUESTIONS_PER_GENERATION}
                        style={{
                          width: '100%',
                          padding: '8px 12px',
                          border: '1px solid #d1d5db',
                          borderRadius: '6px',
                        }}
                      />
                      <small style={{ color: '#7c3aed', fontWeight: 600 }}>
                        Cost: {getCreditCost(genConfig.numberOfQuestions)}{' '}
                        credit(s)
                      </small>
                    </div>
                    <div className="form-group">
                      <label>Difficulty</label>
                      <select
                        value={genConfig.difficulty}
                        onChange={(e) =>
                          setGenConfig({
                            ...genConfig,
                            difficulty: e.target.value as any,
                          })
                        }
                        style={{
                          width: '100%',
                          padding: '8px 12px',
                          border: '1px solid #d1d5db',
                          borderRadius: '6px',
                        }}
                      >
                        <option value="Easy">Easy</option>
                        <option value="Medium">Medium</option>
                        <option value="Hard">Hard</option>
                        <option value="Expert">Expert</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Exam Standard</label>
                    <select
                      value={genConfig.examStandard}
                      onChange={(e) =>
                        setGenConfig({
                          ...genConfig,
                          examStandard: e.target.value as any,
                        })
                      }
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #d1d5db',
                        borderRadius: '6px',
                      }}
                    >
                      <option value="WAEC">WAEC</option>
                      <option value="NECO">NECO</option>
                      <option value="JAMB">JAMB</option>
                      <option value="University">University</option>
                      <option value="Professional">Professional</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Key Areas / Focus (comma separated)</label>
                    <input
                      type="text"
                      placeholder="e.g., functions, arrays, recursion"
                      value={genConfig.keywords}
                      onChange={(e) =>
                        setGenConfig({ ...genConfig, keywords: e.target.value })
                      }
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #d1d5db',
                        borderRadius: '6px',
                      }}
                    />
                  </div>

                  <div className="form-group">
                    <label>Additional Instructions</label>
                    <textarea
                      placeholder="Any specific requirements or focus areas..."
                      value={genConfig.additionalInstructions}
                      onChange={(e) =>
                        setGenConfig({
                          ...genConfig,
                          additionalInstructions: e.target.value,
                        })
                      }
                      rows={2}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #d1d5db',
                        borderRadius: '6px',
                        fontSize: '14px',
                      }}
                    />
                  </div>

                  <div
                    style={{
                      padding: '12px 16px',
                      background: '#f0f9ff',
                      borderRadius: '8px',
                      border: '1px solid #bae6fd',
                      marginTop: '8px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: '4px',
                      }}
                    >
                      <span style={{ color: '#0369a1', fontWeight: 600 }}>
                        Credits Required:
                      </span>
                      <span style={{ color: '#0369a1', fontWeight: 800 }}>
                        {getCreditCost(genConfig.numberOfQuestions)}
                      </span>
                    </div>
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between' }}
                    >
                      <span style={{ color: '#0369a1', fontWeight: 600 }}>
                        Your Balance:
                      </span>
                      <span
                        style={{
                          color:
                            creditBalance >=
                            getCreditCost(genConfig.numberOfQuestions)
                              ? '#166534'
                              : '#991b1b',
                          fontWeight: 800,
                        }}
                      >
                        {creditBalance.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <button
                    className="btn-primary"
                    onClick={handleAIGenerate}
                    disabled={
                      generating ||
                      !genConfig.topic ||
                      !genConfig.classLevel ||
                      creditBalance <
                        getCreditCost(genConfig.numberOfQuestions)
                    }
                    style={{
                      padding: '10px 20px',
                      background: 'linear-gradient(135deg, #7c3aed, #8b5cf6)',
                      color: 'white',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      width: '100%',
                      marginTop: '8px',
                      opacity:
                        creditBalance <
                        getCreditCost(genConfig.numberOfQuestions)
                          ? 0.6
                          : 1,
                    }}
                  >
                    {generating
                      ? 'Generating...'
                      : `🚀 Generate with AI (${getCreditCost(
                          genConfig.numberOfQuestions
                        )} credit${
                          getCreditCost(genConfig.numberOfQuestions) > 1
                            ? 's'
                            : ''
                        })`}
                  </button>
                </>
              )}

              {genMethod === 'pdf' && (
                <div className="pdf-upload">
                  <p>Upload a document file to extract questions using AI.</p>
                  <p className="text-muted" style={{ color: '#6b7a8f' }}>
                    The AI will analyze the document and extract questions with
                    your specified metadata.
                  </p>
                  <button
                    className="btn-primary"
                    onClick={() => {
                      setGenMethod('ai');
                      setShowPDFExtractModal(true);
                    }}
                    style={{
                      padding: '10px 20px',
                      background: '#0284c7',
                      color: 'white',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: '600',
                      cursor: 'pointer',
                    }}
                  >
                    📄 Go to Document Extraction
                  </button>
                </div>
              )}

              {genMethod === 'manual' && (
                <div className="manual-entry">
                  <p>
                    Enter questions manually. Click "Add Question" to add more.
                  </p>
                  {manualQuestions.map((q, idx) => (
                    <div
                      key={idx}
                      className="manual-question"
                      style={{
                        border: '1px solid #e5e7eb',
                        borderRadius: '8px',
                        padding: '16px',
                        marginBottom: '12px',
                      }}
                    >
                      <div className="form-group">
                        <label>Question {idx + 1} *</label>
                        <textarea
                          placeholder="Enter question text..."
                          value={q.question_text}
                          onChange={(e) => {
                            const updated = [...manualQuestions];
                            updated[idx].question_text = e.target.value;
                            setManualQuestions(updated);
                          }}
                          rows={2}
                          style={{
                            width: '100%',
                            padding: '8px 12px',
                            border: '1px solid #d1d5db',
                            borderRadius: '6px',
                          }}
                          required
                        />
                      </div>
                      {isMCQ && (
                        <div
                          className="form-row"
                          style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 1fr',
                            gap: '10px',
                          }}
                        >
                          {['A', 'B', 'C', 'D'].map((letter, optIdx) => (
                            <div key={optIdx} className="form-group">
                              <label>Option {letter}</label>
                              <input
                                type="text"
                                value={q.options[optIdx] || ''}
                                onChange={(e) => {
                                  const updated = [...manualQuestions];
                                  updated[idx].options[optIdx] =
                                    e.target.value;
                                  setManualQuestions(updated);
                                }}
                                style={{
                                  width: '100%',
                                  padding: '8px 12px',
                                  border: '1px solid #d1d5db',
                                  borderRadius: '6px',
                                }}
                              />
                            </div>
                          ))}
                        </div>
                      )}
                      <div
                        className="form-row"
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr 1fr',
                          gap: '10px',
                        }}
                      >
                        <div className="form-group">
                          <label>Correct Answer</label>
                          <input
                            type="text"
                            value={q.correct_answer}
                            onChange={(e) => {
                              const updated = [...manualQuestions];
                              updated[idx].correct_answer = e.target.value;
                              setManualQuestions(updated);
                            }}
                            placeholder={isMCQ ? 'A, B, C, or D' : 'Model answer'}
                            style={{
                              width: '100%',
                              padding: '8px 12px',
                              border: '1px solid #d1d5db',
                              borderRadius: '6px',
                            }}
                          />
                        </div>
                        <div className="form-group">
                          <label>Marks</label>
                          <input
                            type="number"
                            value={q.marks}
                            onChange={(e) => {
                              const updated = [...manualQuestions];
                              updated[idx].marks =
                                parseInt(e.target.value) || 1;
                              setManualQuestions(updated);
                            }}
                            min="1"
                            style={{
                              width: '100%',
                              padding: '8px 12px',
                              border: '1px solid #d1d5db',
                              borderRadius: '6px',
                            }}
                          />
                        </div>
                      </div>
                      <button
                        className="btn-sm btn-danger"
                        onClick={() => {
                          if (manualQuestions.length > 1) {
                            setManualQuestions(
                              manualQuestions.filter((_, i) => i !== idx)
                            );
                          }
                        }}
                        style={{
                          padding: '4px 12px',
                          background: '#fee2e2',
                          color: '#991b1b',
                          border: 'none',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          fontSize: '12px',
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button
                      className="btn-secondary"
                      onClick={() =>
                        setManualQuestions([
                          ...manualQuestions,
                          {
                            question_text: '',
                            options: ['', '', '', ''],
                            correct_answer: '',
                            marks: 1,
                            difficulty: 'Medium',
                            subject: '',
                            topic: '',
                          },
                        ])
                      }
                      style={{
                        padding: '8px 16px',
                        background: '#f1f5f9',
                        border: '1px solid #d1d5db',
                        borderRadius: '6px',
                        cursor: 'pointer',
                      }}
                    >
                      + Add Question
                    </button>
                    <button
                      className="btn-primary"
                      onClick={async () => {
                        showMessage('info', 'Manual entry save coming soon!');
                      }}
                      style={{
                        padding: '8px 16px',
                        background: '#0284c7',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                      }}
                    >
                      💾 Save Manual Questions
                    </button>
                  </div>
                </div>
              )}

              {/* Generated preview */}
              {generatedPreview}
            </div>

            <div
              className="modal-footer"
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px',
                padding: '16px 24px',
                borderTop: '1px solid #e5e7eb',
              }}
            >
              <button
                className="btn-secondary"
                onClick={() => {
                  setShowGenerateModal(false);
                  setGeneratedQuestions(null);
                  setGenerationWarning(null);
                }}
                style={{
                  padding: '8px 16px',
                  background: '#f1f5f9',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              {generatedQuestions && generatedQuestions.length > 0 && (
                <button
                  className="btn-primary"
                  onClick={handleSaveGeneratedQuestions}
                  disabled={formLoading}
                  style={{
                    padding: '8px 16px',
                    background: 'linear-gradient(135deg, #16a34a, #22c55e)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                  }}
                >
                  💾 Save All Questions ({generatedQuestions.length})
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          PDF EXTRACT MODAL
         ============================================================ */}
      {showPDFExtractModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowPDFExtractModal(false)}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '600px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              className="modal-header"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '16px 24px',
                borderBottom: '1px solid #e5e7eb',
              }}
            >
              <h3 style={{ margin: 0 }}>📄 Extract Questions from Document</h3>
              <button
                className="modal-close"
                onClick={() => setShowPDFExtractModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '24px',
                  cursor: 'pointer',
                  color: '#94a3b8',
                }}
              >
                ✕
              </button>
            </div>
            <div
              className="modal-body"
              style={{
                padding: '20px 24px',
                overflowY: 'auto',
                flex: 1,
              }}
            >
              <div className="form-group">
                <label>Subject *</label>
                <input
                  type="text"
                  placeholder="e.g., Mathematics, English, Physics"
                  value={pdfMetadata.subject}
                  onChange={(e) =>
                    setPdfMetadata({
                      ...pdfMetadata,
                      subject: e.target.value,
                    })
                  }
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                  }}
                  required
                />
              </div>
              <div className="form-group">
                <label>Course/Subject Name</label>
                <input
                  type="text"
                  placeholder="e.g., Algebra, Data Structures"
                  value={pdfMetadata.courseName}
                  onChange={(e) =>
                    setPdfMetadata({
                      ...pdfMetadata,
                      courseName: e.target.value,
                    })
                  }
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                  }}
                />
              </div>
              <div className="form-group">
                <label>Class/Level *</label>
                <input
                  type="text"
                  placeholder="e.g., SS2, 200L, JS3"
                  value={pdfMetadata.classLevel}
                  onChange={(e) =>
                    setPdfMetadata({
                      ...pdfMetadata,
                      classLevel: e.target.value,
                    })
                  }
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                  }}
                  required
                />
              </div>
              <div className="form-group">
                <label>Number of Questions to Extract (Max 15)</label>
                <input
                  type="number"
                  value={pdfMetadata.numberOfQuestions}
                  onChange={(e) => {
                    const val = parseInt(e.target.value) || 1;
                    setPdfMetadata({
                      ...pdfMetadata,
                      numberOfQuestions: Math.min(
                        Math.max(val, 1),
                        MAX_QUESTIONS_PER_GENERATION
                      ),
                    });
                  }}
                  min="1"
                  max={MAX_QUESTIONS_PER_GENERATION}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                  }}
                />
                <small style={{ color: '#7c3aed', fontWeight: 600 }}>
                  Cost: {getCreditCost(pdfMetadata.numberOfQuestions)} credit(s)
                </small>
              </div>
              <div className="form-group">
                <label>Difficulty</label>
                <select
                  value={pdfMetadata.difficulty}
                  onChange={(e) =>
                    setPdfMetadata({
                      ...pdfMetadata,
                      difficulty: e.target.value as any,
                    })
                  }
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                  }}
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                  <option value="Expert">Expert</option>
                </select>
              </div>
              <div className="form-group">
                <label>Exam Standard</label>
                <select
                  value={pdfMetadata.examStandard}
                  onChange={(e) =>
                    setPdfMetadata({
                      ...pdfMetadata,
                      examStandard: e.target.value as any,
                    })
                  }
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                  }}
                >
                  <option value="WAEC">WAEC</option>
                  <option value="NECO">NECO</option>
                  <option value="JAMB">JAMB</option>
                  <option value="University">University</option>
                  <option value="Professional">Professional</option>
                </select>
              </div>
              <div className="form-group">
                <label>Key Areas / Focus (comma separated)</label>
                <input
                  type="text"
                  placeholder="e.g., functions, arrays, recursion"
                  value={pdfMetadata.keywords}
                  onChange={(e) =>
                    setPdfMetadata({
                      ...pdfMetadata,
                      keywords: e.target.value,
                    })
                  }
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                  }}
                />
              </div>
              <div className="form-group">
                <label>Additional Instructions</label>
                <textarea
                  placeholder="Any specific requirements or focus areas..."
                  value={pdfMetadata.additionalInstructions}
                  onChange={(e) =>
                    setPdfMetadata({
                      ...pdfMetadata,
                      additionalInstructions: e.target.value,
                    })
                  }
                  rows={2}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #d1d5db',
                    borderRadius: '6px',
                    fontSize: '14px',
                  }}
                />
              </div>
              <div className="form-group">
                <label>Document File *</label>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt"
                  onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                  style={{ width: '100%' }}
                />
                <small style={{ color: '#6b7a8f', fontSize: '12px' }}>
                  Upload a PDF, DOCX, or TXT file containing questions.
                </small>
              </div>
              <div
                className="pdf-info"
                style={{
                  marginTop: '12px',
                  padding: '12px 16px',
                  background: '#f0f9ff',
                  borderRadius: '6px',
                  border: '1px solid #bae6fd',
                }}
              >
                <p
                  style={{
                    margin: '4px 0',
                    fontSize: '14px',
                    color: '#0369a1',
                  }}
                >
                  💡 The AI will analyze the document and extract questions with
                  the metadata you provided.
                </p>
                <p
                  style={{
                    margin: '4px 0',
                    fontSize: '13px',
                    color: '#6b7a8f',
                  }}
                >
                  Supported formats: PDF, DOCX, TXT
                </p>
              </div>
            </div>
            <div
              className="modal-footer"
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px',
                padding: '16px 24px',
                borderTop: '1px solid #e5e7eb',
              }}
            >
              <button
                className="btn-secondary"
                onClick={() => setShowPDFExtractModal(false)}
                style={{
                  padding: '8px 16px',
                  background: '#f1f5f9',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                className="btn-primary"
                onClick={handlePDFExtract}
                disabled={
                  !pdfFile ||
                  !pdfMetadata.subject ||
                  !pdfMetadata.classLevel ||
                  extractingPDF
                }
                style={{
                  padding: '8px 16px',
                  background: 'linear-gradient(135deg, #7c3aed, #8b5cf6)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  opacity:
                    !pdfFile ||
                    !pdfMetadata.subject ||
                    !pdfMetadata.classLevel ||
                    extractingPDF
                      ? 0.6
                      : 1,
                }}
              >
                {extractingPDF
                  ? 'Extracting...'
                  : `Extract Questions (${getCreditCost(
                      pdfMetadata.numberOfQuestions
                    )} credit${
                      getCreditCost(pdfMetadata.numberOfQuestions) > 1 ? 's' : ''
                    })`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          IMPORT CSV MODAL
         ============================================================ */}
      {showImportModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowImportModal(false)}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '550px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              className="modal-header"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '16px 24px',
                borderBottom: '1px solid #e5e7eb',
              }}
            >
              <h3 style={{ margin: 0 }}>📥 Import Questions from CSV</h3>
              <button
                className="modal-close"
                onClick={() => setShowImportModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '24px',
                  cursor: 'pointer',
                  color: '#94a3b8',
                }}
              >
                ✕
              </button>
            </div>
            <div
              className="modal-body"
              style={{
                padding: '20px 24px',
                overflowY: 'auto',
                flex: 1,
              }}
            >
              <div
                className="csv-info"
                style={{
                  padding: '12px 16px',
                  background: '#fef3c7',
                  borderRadius: '6px',
                  border: '1px solid #fcd34d',
                  marginBottom: '16px',
                }}
              >
                <p style={{ margin: '4px 0' }}>
                  📄 Download the template below, fill it with your questions,
                  and upload.
                </p>
                <button
                  className="btn-secondary"
                  style={{
                    padding: '4px 16px',
                    background: '#f1f5f9',
                    border: '1px solid #d1d5db',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    marginTop: '8px',
                    fontSize: '13px',
                  }}
                >
                  📄 Download CSV Template
                </button>
              </div>
              <div className="form-group">
                <label>CSV File</label>
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                  style={{ width: '100%' }}
                />
              </div>
              <div
                className="csv-preview"
                style={{
                  padding: '12px 16px',
                  background: '#f8fafc',
                  borderRadius: '6px',
                  border: '1px solid #e5e7eb',
                }}
              >
                <h4 style={{ margin: '0 0 8px 0', fontSize: '14px' }}>
                  Expected format:
                </h4>
                <pre
                  style={{
                    background: '#f1f5f9',
                    padding: '8px 12px',
                    borderRadius: '4px',
                    fontSize: '12px',
                    overflowX: 'auto',
                    margin: 0,
                  }}
                >
                  {isMCQ
                    ? 'question_text,option_a,option_b,option_c,option_d,correct_answer,explanation,topic,subject,difficulty,marks'
                    : 'question_text,model_answer,question_type,topic,subject,difficulty,marks'}
                </pre>
              </div>
            </div>
            <div
              className="modal-footer"
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px',
                padding: '16px 24px',
                borderTop: '1px solid #e5e7eb',
              }}
            >
              <button
                className="btn-secondary"
                onClick={() => setShowImportModal(false)}
                style={{
                  padding: '8px 16px',
                  background: '#f1f5f9',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                className="btn-primary"
                onClick={handleCSVImport}
                disabled={!csvFile || formLoading}
                style={{
                  padding: '8px 16px',
                  background: 'linear-gradient(135deg, #16a34a, #22c55e)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  opacity: !csvFile || formLoading ? 0.6 : 1,
                }}
              >
                {formLoading ? 'Importing...' : 'Import CSV'}
              </button>
            </div>
          </div>
        </div>
      )}
    </FormPage>
  );
};