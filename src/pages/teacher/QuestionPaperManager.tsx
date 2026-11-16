/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { supabase } from '../../services/supabase/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { MarkdownRenderer } from '../../components/common/MarkdownRenderer';
import { PaperTemplate, SchoolBranding, PREBUILT_TEMPLATES } from '../../types/paperTemplates';
import './QuestionPaperManager.css';

interface QuestionPaper {
  id: string;
  title: string;
  description: string | null;
  course_code: string | null;
  subject: string | null;
  instructions: string | null;
  total_questions: number;
  total_marks: number;
  status: 'draft' | 'published' | 'archived';
  include_answer_key: boolean;
  created_at: string;
}

interface Question {
  id: string;
  question_text: string;
  question_type: 'MCQ' | 'Theory';
  difficulty: string;
  topic: string;
  marks: number;
  option_a?: string;
  option_b?: string;
  option_c?: string;
  option_d?: string;
  correct_answer?: string;
  explanation?: string;
  model_answer?: string;
}

interface QuestionPaperManagerProps {
  institutionId: string;
  subjects: string[];
  branding?: SchoolBranding;
}

type SelectedItem = { question: Question; customMarks: number };

type ExtendedTemplate = PaperTemplate & { 
  optionsLayout: '2-col' | '1-row';
  marginSize: 'narrow' | 'standard' | 'wide';
};

export const QuestionPaperManager: React.FC<QuestionPaperManagerProps> = ({
  institutionId,
  subjects,
  branding,
}) => {
  const { user } = useAuth();

  // ============ STATE ============
  const [papers, setPapers] = useState<QuestionPaper[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [selectedPaper, setSelectedPaper] = useState<QuestionPaper | null>(null);
  const [editingPaper, setEditingPaper] = useState<QuestionPaper | null>(null);
  const [previewQuestions, setPreviewQuestions] = useState<Question[]>([]);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);

  // Download & Template State
  const [downloadOptions, setDownloadOptions] = useState({
    includeAnswerKey: false,
    includeModelAnswers: false,
  });
  
  const [activeTemplate, setActiveTemplate] = useState<ExtendedTemplate>({
    ...PREBUILT_TEMPLATES[0],
    optionsLayout: '2-col', 
    marginSize: 'standard',
  });
  
  const [showTemplateModal, setShowTemplateModal] = useState(false);

  // Question Bank State
  const [availableQuestions, setAvailableQuestions] = useState<Question[]>([]);
  const [selectedQuestions, setSelectedQuestions] = useState<SelectedItem[]>([]);
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set());
  const [questionFilter, setQuestionFilter] = useState({
    search: '',
    type: 'all' as 'all' | 'MCQ' | 'Theory',
    difficulty: 'all',
  });

  const [paperForm, setPaperForm] = useState({
    title: '',
    class_name: '',
    description: '',
    course_code: '',
    subject: '',
    instructions: 'Answer all questions. Read each question carefully before answering.',
  });

  const loadingRef = useRef(false);

  // ============ HELPERS ============
  const showMessage = (type: string, text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  const getCurrentUser = useCallback(async () => {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (!session?.user) throw new Error('Your session has expired. Please refresh the page.');
    return session.user;
  }, []);

  // ============ LOAD ============
  const loadPapers = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('question_papers')
        .select('*')
        .eq('institution_id', institutionId)
        .eq('created_by', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setPapers(data || []);
    } catch (error: any) {
      showMessage('error', `Failed to load papers: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }, [institutionId, user?.id]);

  const loadQuestions = useCallback(async () => {
    if (!institutionId || !user?.id) return;
    try {
      const { data: mcqData } = await supabase.from('mcq_questions').select('*').eq('institution_id', institutionId).eq('created_by', user.id).eq('is_approved', true);
      const { data: theoryData } = await supabase.from('theory_questions').select('*').eq('institution_id', institutionId).eq('created_by', user.id).eq('is_approved', true);

      const all: Question[] = [
        ...(mcqData || []).map((q: any) => ({ ...q, question_type: 'MCQ' as const })),
        ...(theoryData || []).map((q: any) => ({ ...q, question_type: 'Theory' as const })),
      ];
      setAvailableQuestions(all);
    } catch (error: any) {
      showMessage('error', `Failed to load questions: ${error.message}`);
    }
  }, [institutionId, user?.id]);

  useEffect(() => {
    loadPapers();
    loadQuestions();
  }, [institutionId, loadPapers, loadQuestions]);

  // ============ GROUPED QUESTIONS ============
  const filteredQuestions = useMemo(() => {
    return availableQuestions.filter((q) => {
      const matchesSearch = q.question_text.toLowerCase().includes(questionFilter.search.toLowerCase());
      const matchesType = questionFilter.type === 'all' || q.question_type === questionFilter.type;
      const matchesDifficulty = questionFilter.difficulty === 'all' || q.difficulty === questionFilter.difficulty;
      return matchesSearch && matchesType && matchesDifficulty;
    });
  }, [availableQuestions, questionFilter]);

  const groupedByTopic = useMemo(() => {
    const groups: Record<string, Question[]> = {};
    filteredQuestions.forEach((q) => {
      const topic = q.topic?.trim() || 'Uncategorized';
      if (!groups[topic]) groups[topic] = [];
      groups[topic].push(q);
    });
    const difficultyRank: Record<string, number> = { Easy: 1, Medium: 2, Hard: 3, Expert: 4 };
    Object.keys(groups).forEach((t) => {
      groups[t].sort((a, b) => (difficultyRank[a.difficulty] || 2) - (difficultyRank[b.difficulty] || 2));
    });
    return groups;
  }, [filteredQuestions]);

  const topicsList = useMemo(() => Object.keys(groupedByTopic).sort(), [groupedByTopic]);

  const toggleTopic = (topic: string) => {
    setExpandedTopics((prev) => {
      const next = new Set(prev);
      if (next.has(topic)) next.delete(topic);
      else next.add(topic);
      return next;
    });
  };

  // ============ SELECTION ============
  const toggleQuestionSelection = (question: Question) => {
    setSelectedQuestions((prev) => {
      const exists = prev.find((i) => i.question.id === question.id);
      if (exists) return prev.filter((i) => i.question.id !== question.id);
      return [...prev, { question, customMarks: question.marks || 1 }];
    });
  };

  const updateQuestionMarks = (questionId: string, marks: number) => {
    setSelectedQuestions((prev) =>
      prev.map((i) => (i.question.id === questionId ? { ...i, customMarks: Math.max(0, marks) } : i))
    );
  };

  const selectAllInTopic = (topic: string) => {
    const topicQuestions = groupedByTopic[topic] || [];
    setSelectedQuestions((prev) => {
      const existing = new Set(prev.map((i) => i.question.id));
      const toAdd = topicQuestions.filter((q) => !existing.has(q.id)).map((q) => ({ question: q, customMarks: q.marks || 1 }));
      return [...prev, ...toAdd];
    });
  };

  const clearTopic = (topic: string) => {
    const topicIds = new Set((groupedByTopic[topic] || []).map((q) => q.id));
    setSelectedQuestions((prev) => prev.filter((i) => !topicIds.has(i.question.id)));
  };

  // ============ CRUD ============
  const resetForm = () => {
    setPaperForm({ title: '', class_name: '', description: '', course_code: '', subject: '', instructions: 'Answer all questions.' });
    setSelectedQuestions([]);
    setExpandedTopics(new Set());
    setQuestionFilter({ search: '', type: 'all', difficulty: 'all' });
  };

  const handleCreatePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paperForm.title.trim() || selectedQuestions.length === 0) return;
    
    setLoading(true);
    try {
      const currentUser = await getCurrentUser();
      const map = new Map<string, SelectedItem>();
      selectedQuestions.forEach((i) => map.set(i.question.id, i));
      const unique = Array.from(map.values());
      const totalMarks = unique.reduce((s, i) => s + (i.customMarks || 0), 0);

      const { data: paper, error: paperError } = await supabase.from('question_papers').insert({
        institution_id: institutionId,
        created_by: currentUser.id,
        title: `${paperForm.title} ${paperForm.class_name ? `- ${paperForm.class_name}` : ''}`,
        description: paperForm.description || null,
        course_code: paperForm.course_code || null,
        subject: paperForm.subject || null,
        instructions: paperForm.instructions || null,
        total_questions: unique.length,
        total_marks: totalMarks,
        status: 'draft',
        include_answer_key: false,
      }).select().single();

      if (paperError) throw paperError;

      const rows = unique.map((i, idx) => ({
        paper_id: paper.id,
        question_id: i.question.id,
        question_type: i.question.question_type === 'MCQ' ? 'MCQ' : 'THEORY',
        marks: i.customMarks || 1,
        order_index: idx,
      }));

      const { error: qErr } = await supabase.from('question_paper_questions').insert(rows);
      if (qErr) {
        await supabase.from('question_papers').delete().eq('id', paper.id);
        throw qErr;
      }

      showMessage('success', `✅ Paper created!`);
      setShowCreateModal(false);
      resetForm();
      await loadPapers();
    } catch (error: any) {
      showMessage('error', `Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleEditPaper = async (paper: QuestionPaper) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setEditingPaper(paper);
    setLoading(true);
    try {
      const { data: pqs } = await supabase.from('question_paper_questions').select('*').eq('paper_id', paper.id).order('order_index', { ascending: true });
      const loaded: SelectedItem[] = [];
      for (const pq of pqs || []) {
        const { data: q } = await supabase.from(pq.question_type === 'MCQ' ? 'mcq_questions' : 'theory_questions').select('*').eq('id', pq.question_id).maybeSingle();
        if (q) loaded.push({ question: { ...q, question_type: pq.question_type === 'MCQ' ? 'MCQ' : 'Theory' }, customMarks: pq.marks || 1 });
      }
      setSelectedQuestions(loaded);
      setPaperForm({ 
        title: paper.title.split(' - ')[0] || paper.title, 
        class_name: paper.title.split(' - ')[1] || '', 
        description: paper.description || '', 
        course_code: paper.course_code || '', 
        subject: paper.subject || '', 
        instructions: paper.instructions || '' 
      });
      setExpandedTopics(new Set(loaded.map(i => i.question.topic || 'Uncategorized')));
      setShowEditModal(true);
    } catch (error: any) {
      showMessage('error', `Failed to load: ${error.message}`);
    } finally {
      setLoading(false);
      loadingRef.current = false;
    }
  };

  const handleUpdatePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPaper || !paperForm.title.trim() || selectedQuestions.length === 0) return;

    setLoading(true);
    try {
      await getCurrentUser();
      const map = new Map<string, SelectedItem>();
      selectedQuestions.forEach((i) => map.set(i.question.id, i));
      const unique = Array.from(map.values());
      const totalMarks = unique.reduce((s, i) => s + (i.customMarks || 0), 0);

      await supabase.from('question_papers').update({
        title: `${paperForm.title} ${paperForm.class_name ? `- ${paperForm.class_name}` : ''}`, 
        description: paperForm.description || null, 
        course_code: paperForm.course_code || null, 
        subject: paperForm.subject || null, 
        instructions: paperForm.instructions || null, 
        total_questions: unique.length, 
        total_marks: totalMarks, 
        updated_at: new Date().toISOString(),
      }).eq('id', editingPaper.id);

      await supabase.from('question_paper_questions').delete().eq('paper_id', editingPaper.id);
      const rows = unique.map((i, idx) => ({ paper_id: editingPaper.id, question_id: i.question.id, question_type: i.question.question_type === 'MCQ' ? 'MCQ' : 'THEORY', marks: i.customMarks || 1, order_index: idx }));
      await supabase.from('question_paper_questions').insert(rows);

      showMessage('success', `✅ Paper updated!`);
      setShowEditModal(false);
      resetForm();
      await loadPapers();
    } catch (error: any) {
      showMessage('error', `Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePaper = async (id: string, title: string) => {
    if (!confirm(`Delete "${title}"?`)) return;
    setLoading(true);
    try {
      await supabase.from('question_paper_questions').delete().eq('paper_id', id);
      await supabase.from('question_papers').delete().eq('id', id);
      showMessage('success', '✅ Paper deleted.');
      await loadPapers();
    } catch (error: any) {
      showMessage('error', `Failed to delete: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handlePublishPaper = async (id: string) => {
    if (!confirm('Publish this paper?')) return;
    setLoading(true);
    try {
      await supabase.from('question_papers').update({ status: 'published', published_at: new Date().toISOString() }).eq('id', id);
      showMessage('success', '✅ Paper published.');
      await loadPapers();
    } catch (error: any) {
      showMessage('error', `Failed: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ============ PREVIEW ============
  const handlePreviewPaper = async (paper: QuestionPaper) => {
    setSelectedPaper(paper);
    setLoading(true);
    try {
      const { data: pqs } = await supabase.from('question_paper_questions').select('*').eq('paper_id', paper.id).order('order_index', { ascending: true });
      const questions: Question[] = [];
      for (const pq of pqs || []) {
        const { data: q } = await supabase.from(pq.question_type === 'MCQ' ? 'mcq_questions' : 'theory_questions').select('*').eq('id', pq.question_id).maybeSingle();
        if (q) questions.push({ ...q, question_type: pq.question_type === 'MCQ' ? 'MCQ' : 'Theory', marks: pq.marks });
      }
      setPreviewQuestions(questions);
      setShowPreviewModal(true);
    } catch (error: any) {
      showMessage('error', `Failed: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ============ HTML GENERATOR ============
  const buildPrintableHtml = (paper: QuestionPaper, questions: Question[], includeAnswerKey: boolean, includeModelAnswers: boolean, template: ExtendedTemplate, brand?: SchoolBranding): string => {
    const safeBrand = {
      schoolName: brand?.schoolName || 'School Name',
      address: brand?.address || '',
      logoUrl: brand?.logoUrl || null,
    };

    // ✅ Recursive brace parser to handle nested braces like \sqrt{3}
    const readBraceGroup = (str: string, startIndex: number): { content: string, endIndex: number } | null => {
      if (str[startIndex] !== '{') return null;
      let depth = 0;
      for (let i = startIndex; i < str.length; i++) {
        if (str[i] === '{') depth++;
        else if (str[i] === '}') {
          depth--;
          if (depth === 0) return { content: str.slice(startIndex + 1, i), endIndex: i + 1 };
        }
      }
      return null;
    };

    const fixNestedFractions = (text: string): string => {
      let result = '';
      let i = 0;
      while (i < text.length) {
        const match = text.slice(i).match(/\\frac|(?<![a-zA-Z\\])frac/);
        if (!match || match.index === undefined) {
          result += text.slice(i);
          break;
        }
        
        const startIdx = i + match.index;
        result += text.slice(i, startIdx);
        
        let cursor = startIdx + match[0].length;
        while (cursor < text.length && /\s/.test(text[cursor])) cursor++;
        
        const num = readBraceGroup(text, cursor);
        if (!num) {
          result += match[0];
          i = startIdx + match[0].length;
          continue;
        }
        cursor = num.endIndex;
        
        while (cursor < text.length && /\s/.test(text[cursor])) cursor++;
        if (text[cursor] === ',') {
          cursor++;
          while (cursor < text.length && /\s/.test(text[cursor])) cursor++;
        }
        
        const den = readBraceGroup(text, cursor);
        if (!den) {
          result += match[0];
          i = startIdx + match[0].length;
          continue;
        }
        cursor = den.endIndex;
        
        result += `\\frac{${num.content}}{${den.content}}`;
        i = cursor;
      }
      return result;
    };

    const processText = (text: string | undefined) => {
      if (!text) return '';
      
      let cleaned = text.replace(/\\\\/g, '\\');
      cleaned = fixNestedFractions(cleaned);
      
      const parts = cleaned.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g);
      
      return parts.map(part => {
        if (part.startsWith('$')) {
          return part
            .replace(/(?<!\\)\b(sin|cos|tan|cot|sec|csc)\b/g, '\\$1')
            .replace(/(?<!\\)\b(sin|cos|tan)\^\{?-1\}?/g, '\\$1^{-1}')
            .replace(/\\frac\s*\{([^{}]*)\}\s*,?\s*\{([^{}]*)\}/g, '\\frac{$1}{$2}');
        }
        return part
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\\n/g, '<br/>')
          .replace(/\n/g, '<br/>');
      }).join('');
    };

    const mcqs = questions.filter(q => q.question_type === 'MCQ');
    const theories = questions.filter(q => q.question_type === 'Theory');
    let currentQNumber = 0;

    let pageMargin = '15mm';
    if (template.marginSize === 'narrow') pageMargin = '10mm';
    if (template.marginSize === 'wide') pageMargin = '25mm';

    const optionsGridStyle = template.optionsLayout === '1-row' 
      ? 'display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px;' 
      : 'display: grid; grid-template-columns: 1fr 1fr; gap: 4px 12px;';

    const renderQuestion = (q: Question, isTheory: boolean) => {
      currentQNumber++;
      const qNum = currentQNumber;
      
      const options = !isTheory 
        ? `<div class="options" style="${optionsGridStyle}">
             <div>A) ${processText(q.option_a)}</div>
             <div>B) ${processText(q.option_b)}</div>
             <div>C) ${processText(q.option_c)}</div>
             <div>D) ${processText(q.option_d)}</div>
           </div>` 
        : '';

      return `<div class="question">
          <div class="q-row">
            <span class="q-num">${qNum}.</span>
            <div class="q-content">
               <span class="q-meta">[${q.marks} mark${q.marks > 1 ? 's' : ''}]</span>
               <span class="q-text">${processText(q.question_text)}</span>
            </div>
          </div>
          ${options}
        </div>`;
    };

    const mcqBlocks = mcqs.map(q => renderQuestion(q, false)).join('');
    const theoryBlocks = theories.map(q => renderQuestion(q, true)).join('');

    const answerKeyBlocks = includeAnswerKey ? questions.map((q, i) => {
        if (q.question_type === 'MCQ') return `<div class="ans-item"><strong>Q${i + 1}:</strong> ${processText(q.correct_answer) || '—'}${q.explanation ? `<div class="explain">${processText(q.explanation)}</div>` : ''}</div>`;
        if (includeModelAnswers) return `<div class="ans-item"><strong>Q${i + 1}:</strong><div class="model">${processText(q.model_answer || '—')}</div></div>`;
        return `<div class="ans-item"><strong>Q${i + 1}:</strong> (theory — manual marking)</div>`;
      }).join('') : '';

    let watermarkHtml = '';
    if (template.watermark === 'name') watermarkHtml = `<div class="watermark-text">${safeBrand.schoolName}</div>`;
    else if (template.watermark === 'logo' && safeBrand.logoUrl) watermarkHtml = `<div class="watermark-image" style="background-image: url('${safeBrand.logoUrl}')"></div>`;

    const logoHtml = template.showLogo && safeBrand.logoUrl ? `<img src="${safeBrand.logoUrl}" class="school-logo" alt="Logo" />` : '';
    const addressHtml = template.showAddress && safeBrand.address ? `<div class="school-address">${safeBrand.address}</div>` : '';
    const instructionsHtml = paper.instructions ? `<div class="instructions"><strong>Instructions</strong>${processText(paper.instructions)}</div>` : '';
    const font = template.fontFamily === 'sans-serif' ? 'Arial, sans-serif' : 'Georgia, "Times New Roman", serif';
    
    return `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${paper.title}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css" crossorigin="anonymous">
<script src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js" crossorigin="anonymous"></script>
<script src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/contrib/auto-render.min.js" crossorigin="anonymous"></script>

<style>
  * { box-sizing: border-box; }
  @page { margin: ${pageMargin}; size: A4; }
  
  body { font-family: ${font}; color: #111; margin: 0; padding: 0; position: relative; -webkit-print-color-adjust: exact; }
  .q-text, .options, .instructions, .ans-item { line-height: 1.5; }

  /* ✅ FIX: Force KaTeX to render fractions without being crushed by line-height */
  .katex { font-size: 1.1em !important; line-height: normal !important; text-rendering: auto !important; }
  .katex .mfrac { font-size: 1em !important; }
  .katex .frac-line { border-bottom-width: 0.04em !important; }

  .watermark-text { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-45deg); font-size: 100px; font-weight: bold; color: rgba(0,0,0,0.05); white-space: nowrap; pointer-events: none; z-index: -1; }
  .watermark-image { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 400px; height: 400px; background-size: contain; background-repeat: no-repeat; background-position: center; opacity: 0.05; pointer-events: none; z-index: -1; }
  
  .exam-header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 12px; margin-bottom: 16px; }
  .header-top { display: flex; align-items: center; justify-content: center; gap: 16px; margin-bottom: 8px; }
  .school-logo { max-height: 70px; max-width: 200px; object-fit: contain; }
  .school-name { font-size: 24px; font-weight: bold; margin: 0; text-transform: uppercase; }
  .school-address { font-size: 12px; color: #444; margin-top: 4px; }
  .exam-title { font-size: 18px; font-weight: bold; margin: 12px 0 8px; }
  .exam-meta { display: flex; justify-content: center; gap: 24px; font-size: 13px; font-weight: bold; }
  .instructions { font-size: 12px; border: 1px solid #999; padding: 10px 14px; margin: 16px 0; background: #fafafa; border-radius: 4px; }
  .instructions strong { display: block; margin-bottom: 4px; }
  
  .section-header { font-size: 16px; font-weight: bold; text-align: center; margin: 24px 0 10px; text-transform: uppercase; border-bottom: 1px dashed #ccc; padding-bottom: 4px; }
  .section-desc { text-align: center; font-size: 12px; font-style: italic; margin-bottom: 16px; color: #555; }

  .questions-container { ${template.layout === 'two-column' ? 'column-count: 2; column-gap: 32px;' : ''} }
  .question { margin-bottom: 20px; page-break-inside: avoid; break-inside: avoid; }
  .q-row { display: flex; align-items: flex-start; gap: 8px; }
  .q-num { font-weight: bold; font-size: 14px; color: #000; min-width: 24px; }
  .q-content { flex: 1; }
  .q-meta { float: right; font-size: 11px; color: #555; margin-top: 2px; }
  .q-text { display: block; margin-top: 2px; font-size: 14px; }
  
  .options { margin-left: 32px; margin-top: 8px; font-size: 13px; }
  
  .answer-key { margin-top: 36px; page-break-before: always; }
  .answer-key h2 { font-size: 16px; border-bottom: 1px solid #333; padding-bottom: 4px; }
  .ans-item { margin: 8px 0; font-size: 13px; }
  .ans-item .explain, .ans-item .model { color: #333; font-size: 12px; margin-top: 2px; padding-left: 12px; }
</style>
</head>
<body>
  ${watermarkHtml}
  <div class="exam-header">
    <div class="header-top">${logoHtml}<div>${safeBrand.schoolName ? `<h1 class="school-name">${safeBrand.schoolName}</h1>` : ''}${addressHtml}</div></div>
    <div class="exam-title">${paper.title}</div>
    <div class="exam-meta">
      ${paper.subject ? `<span>Subject: ${paper.subject}</span>` : ''}${paper.course_code ? `<span>Course: ${paper.course_code}</span>` : ''}
      <span>Total Questions: ${questions.length}</span><span>Total Marks: ${questions.reduce((s, q) => s + (q.marks || 0), 0)}</span>
    </div>
    ${template.showInstructionsHeader ? instructionsHtml : ''}
  </div>
  ${!template.showInstructionsHeader ? instructionsHtml : ''}
  
  ${mcqs.length > 0 ? `
    <div class="section-header">SECTION A: OBJECTIVE QUESTIONS</div>
    <div class="section-desc">Answer all questions in this section. Each question carries the marks indicated.</div>
    <div class="questions-container">${mcqBlocks}</div>
  ` : ''}

  ${theories.length > 0 ? `
    <div class="section-header" style="page-break-before: ${mcqs.length > 0 ? 'always' : 'auto'};">SECTION B: THEORY QUESTIONS</div>
    <div class="section-desc">Answer all questions in this section. Each question carries the marks indicated.</div>
    <div class="questions-container">${theoryBlocks}</div>
  ` : ''}

  ${includeAnswerKey ? `<div class="answer-key"><h2>Answer Key</h2>${answerKeyBlocks}</div>` : ''}

<script>
  document.addEventListener("DOMContentLoaded", function() {
    renderMathInElement(document.body, {
      delimiters: [
        {left: '$$', right: '$$', display: true},
        {left: '$', right: '$', display: false},
        {left: '\\\\(', right: '\\\\)', display: false},
        {left: '\\\\[', right: '\\\\]', display: true}
      ],
      throwOnError: false
    });
  });
</script>
</body></html>`;
  };

  // Print (PDF)
  const handleDownloadPaper = async (paper: QuestionPaper) => {
    setLoading(true);
    try {
      const { data: pqs } = await supabase.from('question_paper_questions').select('*').eq('paper_id', paper.id).order('order_index', { ascending: true });
      const questions: Question[] = [];
      for (const pq of pqs || []) {
        const { data: q } = await supabase.from(pq.question_type === 'MCQ' ? 'mcq_questions' : 'theory_questions').select('*').eq('id', pq.question_id).maybeSingle();
        if (q) questions.push({ ...q, question_type: pq.question_type === 'MCQ' ? 'MCQ' : 'Theory', marks: pq.marks });
      }

      const html = buildPrintableHtml(paper, questions, downloadOptions.includeAnswerKey, downloadOptions.includeModelAnswers, activeTemplate, branding);

      if (downloadOptions.includeAnswerKey !== paper.include_answer_key) {
        await supabase.from('question_papers').update({ include_answer_key: downloadOptions.includeAnswerKey }).eq('id', paper.id);
      }

      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed'; iframe.style.right = '0'; iframe.style.bottom = '0'; iframe.style.width = '0'; iframe.style.height = '0'; iframe.style.border = '0';
      document.body.appendChild(iframe);
      const doc = iframe.contentWindow?.document;
      if (doc) {
        doc.open(); doc.write(html); doc.close();
        setTimeout(() => { 
            iframe.contentWindow?.focus(); 
            iframe.contentWindow?.print(); 
            setTimeout(() => document.body.removeChild(iframe), 1000); 
        }, 2500);
      }
      setShowDownloadModal(false);
    } catch (error: any) {
      showMessage('error', `Failed to prepare: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ============ RENDER HELPERS ============
  if (loading && !showCreateModal && !showEditModal) {
    return <div className="exam-manager-loading"><div className="spinner"></div><p>Loading...</p></div>;
  }

  const renderQuestionPicker = () => (
    <div className="question-picker-container">
      <div className="question-selection-header">
        <h4>📚 Select Questions <span className="question-category-badge">{selectedQuestions.length} selected</span></h4>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn-secondary btn-sm" onClick={() => setExpandedTopics(new Set(topicsList))}>⤢ Expand</button>
          <button type="button" className="btn-secondary btn-sm" onClick={() => setExpandedTopics(new Set())}>⤡ Collapse</button>
        </div>
      </div>

      <div className="question-filters">
        <input type="text" placeholder="🔍 Search questions..." value={questionFilter.search} onChange={(e) => setQuestionFilter({ ...questionFilter, search: e.target.value })} className="filter-input" />
        <select value={questionFilter.type} onChange={(e) => setQuestionFilter({ ...questionFilter, type: e.target.value as any })} className="filter-select">
          <option value="all">All Types</option><option value="MCQ">MCQ</option><option value="Theory">Theory</option>
        </select>
        <select value={questionFilter.difficulty} onChange={(e) => setQuestionFilter({ ...questionFilter, difficulty: e.target.value })} className="filter-select">
          <option value="all">All Difficulties</option><option value="Easy">Easy</option><option value="Medium">Medium</option><option value="Hard">Hard</option><option value="Expert">Expert</option>
        </select>
      </div>

      <div className="topics-accordion">
        {topicsList.length === 0 && <div className="empty-state small"><p>No questions match your filters.</p></div>}
        {topicsList.map((topic) => {
          const qs = groupedByTopic[topic];
          const isOpen = expandedTopics.has(topic);
          return (
            <div key={topic} className="topic-group">
              <div className="topic-header" onClick={() => toggleTopic(topic)}>
                <span className="topic-caret">{isOpen ? '▼' : '▶'}</span>
                <span className="topic-name">📂 {topic}</span>
                <span className="topic-count">{qs.length} questions</span>
                <div className="topic-actions" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="btn-sm btn-secondary" onClick={() => selectAllInTopic(topic)}>Select all</button>
                  <button type="button" className="btn-sm btn-secondary" onClick={() => clearTopic(topic)}>Clear</button>
                </div>
              </div>
              {isOpen && (
                <div className="topic-questions-scroll">
                  {qs.map((q) => {
                    const isSelected = selectedQuestions.some(i => i.question.id === q.id);
                    const sel = selectedQuestions.find(i => i.question.id === q.id);
                    return (
                      <div key={q.id} className={`question-item ${isSelected ? 'selected' : ''}`}>
                        <div className="question-item-clickable" onClick={() => toggleQuestionSelection(q)}>
                          <div className="question-item-header">
                            <span className="question-type">{q.question_type}</span>
                            <span className={`question-difficulty badge-${(q.difficulty || 'medium').toLowerCase()}`}>{q.difficulty || 'Medium'}</span>
                            {isSelected && <span className="selected-badge">✅ Selected</span>}
                          </div>
                          <div className="question-text"><MarkdownRenderer content={q.question_text} /></div>
                        </div>
                        {isSelected && (
                          <div className="question-marks-input">
                            <label>
                              <span>Marks:</span>
                              <div className="marks-input-wrapper">
                                <button type="button" className="marks-btn" onClick={(e) => { e.stopPropagation(); updateQuestionMarks(q.id, Math.max(0, (sel?.customMarks || 0) - 0.5)); }}>−</button>
                                <input type="number" min="0" step="0.5" value={sel?.customMarks || 0} onChange={(e) => updateQuestionMarks(q.id, parseFloat(e.target.value) || 0)} onClick={(e) => e.stopPropagation()} />
                                <button type="button" className="marks-btn" onClick={(e) => { e.stopPropagation(); updateQuestionMarks(q.id, (sel?.customMarks || 0) + 0.5); }}>+</button>
                              </div>
                            </label>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderFormFields = () => (
    <div className="exam-form-layout">
      <div className="exam-form-section">
        <h4>📋 Paper Details</h4>
        <div className="form-group"><label>Paper Title *</label><input type="text" placeholder="e.g., Biology Midterm" value={paperForm.title} onChange={(e) => setPaperForm({ ...paperForm, title: e.target.value })} /></div>
        <div className="form-row">
          <div className="form-group"><label>Class</label><input type="text" placeholder="e.g., JSS2, SS1" value={paperForm.class_name} onChange={(e) => setPaperForm({ ...paperForm, class_name: e.target.value })} /></div>
          <div className="form-group"><label>Subject</label><select value={paperForm.subject} onChange={(e) => setPaperForm({ ...paperForm, subject: e.target.value })}><option value="">— Select —</option>{subjects.map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
          <div className="form-group"><label>Course Code</label><input type="text" placeholder="e.g., BIO101" value={paperForm.course_code} onChange={(e) => setPaperForm({ ...paperForm, course_code: e.target.value })} /></div>
        </div>
        <div className="form-group"><label>Instructions</label><textarea rows={3} value={paperForm.instructions} onChange={(e) => setPaperForm({ ...paperForm, instructions: e.target.value })} /></div>
      </div>
      <div className="exam-form-section">{renderQuestionPicker()}</div>
    </div>
  );

  return (
    <div className="exam-manager">
      <div className="em-header">
        <div className="em-header-left"><h2>📄 Question Paper Bank for Schools without CBT centre</h2><span className="exam-count">{papers.length} papers</span></div>
        <button className="btn-primary" onClick={() => { resetForm(); setShowCreateModal(true); }}>+ Create Paper</button>
      </div>

      {message && <div className={`alert alert-${message.type}`}>{message.text}<button className="alert-close" onClick={() => setMessage(null)}>✕</button></div>}

      {papers.length === 0 ? (
        <div className="empty-state"><div className="empty-icon">📄</div><p>No papers yet. Click "Create Paper" to get started.</p></div>
      ) : (
        <div className="exams-grid">
          {papers.map((paper) => (
            <div key={paper.id} className="exam-card">
              <div className="exam-card-header">
                <div><h3>{paper.title}</h3>{paper.subject && <span className="badge badge-info">{paper.subject}</span>}{paper.course_code && <span className="badge badge-secondary" style={{ marginLeft: 4 }}>{paper.course_code}</span>}</div>
                <span className={`status-badge status-${paper.status}`}>{paper.status.toUpperCase()}</span>
              </div>
              <div className="exam-card-body">
                <p className="exam-description">{paper.description || 'No description'}</p>
                <div className="exam-details"><span>📚 {paper.total_questions} Qs</span><span>🎯 {paper.total_marks} Marks</span></div>
              </div>
              <div className="exam-card-actions">
                <button className="btn-sm btn-secondary" onClick={() => handlePreviewPaper(paper)}>👁️ View</button>
                <button className="btn-sm btn-success" onClick={() => { setSelectedPaper(paper); setShowDownloadModal(true); }}>⬇️ Download</button>
                {paper.status === 'draft' && <button className="btn-sm btn-warning" onClick={() => handlePublishPaper(paper.id)}>Publish</button>}
                <button className="btn-sm btn-primary" onClick={() => handleEditPaper(paper)}>✏️ Edit</button>
                <button className="btn-sm btn-danger" onClick={() => handleDeletePaper(paper.id, paper.title)}>🗑️ Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE MODAL */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content large-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3>📄 Create Paper</h3><button className="modal-close" onClick={() => setShowCreateModal(false)}>✕</button></div>
            <div className="modal-body">{renderFormFields()}</div>
            <div className="modal-footer">
              <div className="exam-summary"><span>📚 {selectedQuestions.length} Qs</span><span>Total Marks: {selectedQuestions.reduce((s, i) => s + (i.customMarks || 0), 0)}</span></div>
              <div className="modal-actions">
                <button className="btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
                <button className="btn-primary" onClick={handleCreatePaper} disabled={!paperForm.title || selectedQuestions.length === 0 || loading}>{loading ? 'Saving...' : '🚀 Create Paper'}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {showEditModal && editingPaper && (
        <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="modal-content large-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3>✏️ Edit Paper</h3><button className="modal-close" onClick={() => setShowEditModal(false)}>✕</button></div>
            <div className="modal-body">{renderFormFields()}</div>
            <div className="modal-footer">
              <div className="exam-summary"><span>📚 {selectedQuestions.length} Qs</span><span>Total Marks: {selectedQuestions.reduce((s, i) => s + (i.customMarks || 0), 0)}</span></div>
              <div className="modal-actions">
                <button className="btn-secondary" onClick={() => setShowEditModal(false)}>Cancel</button>
                <button className="btn-primary" onClick={handleUpdatePaper} disabled={!paperForm.title || selectedQuestions.length === 0 || loading}>{loading ? 'Updating...' : '💾 Update'}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PREVIEW MODAL */}
      {showPreviewModal && selectedPaper && (
        <div className="modal-overlay" onClick={() => setShowPreviewModal(false)}>
          <div className="modal-content preview-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3>📋 Preview: {selectedPaper.title}</h3><button className="modal-close" onClick={() => setShowPreviewModal(false)}>✕</button></div>
            <div className="modal-body">
              <div className="preview-questions-list">
                {previewQuestions.map((q, i) => (
                  <div key={q.id} className="preview-question-item">
                    <div className="preview-question-header"><span className="question-number">Question {i + 1}</span><span className={`badge ${q.question_type === 'MCQ' ? 'badge-info' : 'badge-warning'}`}>{q.question_type}</span><span className="question-marks-preview">{q.marks} marks</span></div>
                    <div className="preview-question-content"><MarkdownRenderer content={q.question_text} /></div>
                    {q.question_type === 'MCQ' && <div className="preview-options"><div>A) {q.option_a}</div><div>B) {q.option_b}</div><div>C) {q.option_c}</div><div>D) {q.option_d}</div><div className="correct-answer">✅ {q.correct_answer}</div></div>}
                  </div>
                ))}
              </div>
            </div>
            <div className="modal-footer"><button className="btn-secondary" onClick={() => setShowPreviewModal(false)}>Close</button></div>
          </div>
        </div>
      )}

      {/* DOWNLOAD MODAL */}
      {showDownloadModal && selectedPaper && (
        <div className="modal-overlay" onClick={() => setShowDownloadModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <div className="modal-header"><h3>⬇️ Export Paper</h3><button className="modal-close" onClick={() => setShowDownloadModal(false)}>✕</button></div>
            <div className="modal-body">
              <p><strong>{selectedPaper.title}</strong></p>
              
              <div className="form-group" style={{ marginTop: 16 }}>
                <label>Document Template</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <select value={activeTemplate.id} onChange={(e) => { const t = PREBUILT_TEMPLATES.find(x => x.id === e.target.value); if (t) setActiveTemplate({ ...t, optionsLayout: activeTemplate.optionsLayout, marginSize: activeTemplate.marginSize }); }} style={{ flex: 1, padding: '8px', borderRadius: '6px', border: '1px solid #ccc' }}>
                    {PREBUILT_TEMPLATES.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                  <button type="button" className="btn-secondary" onClick={() => setShowTemplateModal(true)}>⚙️ Customize</button>
                </div>
                <small style={{ color: '#666', marginTop: 4, display: 'block' }}>{activeTemplate.description}</small>
              </div>

              <div className="checkbox-group" style={{ marginTop: 16 }}>
                <label className="checkbox-label">
                  <input type="checkbox" checked={downloadOptions.includeAnswerKey} onChange={(e) => setDownloadOptions({ ...downloadOptions, includeAnswerKey: e.target.checked })} />
                  <span>Include answer key</span>
                </label>
                <label className="checkbox-label">
                  <input type="checkbox" checked={downloadOptions.includeModelAnswers} disabled={!downloadOptions.includeAnswerKey} onChange={(e) => setDownloadOptions({ ...downloadOptions, includeModelAnswers: e.target.checked })} />
                  <span>Include model answers for theory</span>
                </label>
              </div>
            </div>
            <div className="modal-footer" style={{ display: 'flex', gap: 8 }}>
              <button className="btn-secondary" onClick={() => setShowDownloadModal(false)}>Cancel</button>
              <button className="btn-primary" onClick={() => handleDownloadPaper(selectedPaper)} disabled={loading} style={{ marginLeft: 'auto' }}>
                {loading ? 'Preparing...' : '🖨️ Print / Save PDF'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOMIZE TEMPLATE MODAL */}
      {showTemplateModal && (
        <div className="modal-overlay" onClick={() => setShowTemplateModal(false)} style={{ zIndex: 1100 }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 500 }}>
            <div className="modal-header"><h3>⚙️ Customize Template</h3><button className="modal-close" onClick={() => setShowTemplateModal(false)}>✕</button></div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              
              <div className="form-group">
                <label>Document Margin</label>
                <select value={activeTemplate.marginSize} onChange={(e) => setActiveTemplate({ ...activeTemplate, marginSize: e.target.value as any })}>
                  <option value="narrow">Narrow (10mm)</option>
                  <option value="standard">Standard (15mm)</option>
                  <option value="wide">Wide (25mm)</option>
                </select>
              </div>

              <div className="form-group">
                <label>Options Layout</label>
                <select value={activeTemplate.optionsLayout} onChange={(e) => setActiveTemplate({ ...activeTemplate, optionsLayout: e.target.value as any })}>
                  <option value="2-col">2 Columns (Standard)</option>
                  <option value="1-row">1 Row (Straight line)</option>
                </select>
              </div>

              <div className="form-group"><label>Paper Layout</label><select value={activeTemplate.layout} onChange={(e) => setActiveTemplate({ ...activeTemplate, layout: e.target.value as any })}><option value="standard">Standard (Single Column)</option><option value="two-column">Two Columns (Saves Space)</option></select></div>
              <div className="form-group"><label>Font</label><select value={activeTemplate.fontFamily} onChange={(e) => setActiveTemplate({ ...activeTemplate, fontFamily: e.target.value as any })}><option value="serif">Serif (Traditional)</option><option value="sans-serif">Sans-Serif (Modern)</option></select></div>
              <div className="form-group"><label>Watermark</label><select value={activeTemplate.watermark} onChange={(e) => setActiveTemplate({ ...activeTemplate, watermark: e.target.value as any })}><option value="none">None</option><option value="name">School Name</option><option value="logo">School Logo</option></select></div>
              <div className="checkbox-group">
                <label className="checkbox-label"><input type="checkbox" checked={activeTemplate.showLogo} onChange={(e) => setActiveTemplate({ ...activeTemplate, showLogo: e.target.checked })} /><span>Show Logo</span></label>
                <label className="checkbox-label"><input type="checkbox" checked={activeTemplate.showInstructionsHeader} onChange={(e) => setActiveTemplate({ ...activeTemplate, showInstructionsHeader: e.target.checked })} /><span>Box Instructions in Header</span></label>
              </div>
            </div>
            <div className="modal-footer"><button className="btn-primary" onClick={() => setShowTemplateModal(false)}>Save & Close</button></div>
          </div>
        </div>
      )}
    </div>
  );
};