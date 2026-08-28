/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { MarkdownRenderer } from '../../components/common/MarkdownRenderer';
import { FormPage } from '../../components/common/FormPage';
import { aiService } from '../../services/ai/aiService';
import './QuestionBank.css';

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
}

interface QuestionBankProps {
  institutionId?: string;
  institutionType?: 'secondary' | 'university' | 'polytechnic' | 'college';
  onSelectQuestion?: (question: Question) => void;
  selectable?: boolean;
  filterSubject?: string;
  subjects?: string[];
  isFormPage?: boolean;
}

export const QuestionBank: React.FC<QuestionBankProps> = ({ 
  institutionId: propInstitutionId, 
  institutionType: propInstitutionType = 'secondary',
  onSelectQuestion, 
  selectable = false,
  filterSubject = '',
  subjects = [],
  isFormPage = false
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { type } = useParams<{ type: string }>();
  
  // Determine if we're in form page mode
  const isFormPageMode = isFormPage || window.location.pathname.includes('/question-bank-form');
  
  const [activeTab, setActiveTab] = useState<'mcq' | 'theory'>(
    type === 'theory' ? 'theory' : 'mcq'
  );
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDifficulty, setFilterDifficulty] = useState('all');
  const [filterTopic, setFilterTopic] = useState('');
  const [selectedSubject, setSelectedSubject] = useState(filterSubject);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showPDFExtractModal, setShowPDFExtractModal] = useState(false);
  const [selectedQuestions, setSelectedQuestions] = useState<string[]>([]);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);

  // Generation states
  const [genMethod, setGenMethod] = useState<'ai' | 'pdf' | 'csv' | 'manual'>('ai');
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
    examStandard: 'WAEC' as 'WAEC' | 'NECO' | 'JAMB' | 'University' | 'Professional',
  });
  const [generating, setGenerating] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState<any[] | null>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [extractingPDF, setExtractingPDF] = useState(false);
  
  const [pdfMetadata, setPdfMetadata] = useState({
    subject: '',
    courseName: '',
    classLevel: '',
    numberOfQuestions: 10,
    difficulty: 'Medium' as 'Easy' | 'Medium' | 'Hard' | 'Expert',
    examStandard: 'WAEC' as 'WAEC' | 'NECO' | 'JAMB' | 'University' | 'Professional',
    keywords: '',
    additionalInstructions: '',
  });
  
  const [manualQuestions, setManualQuestions] = useState<any[]>([
    { question_text: '', options: ['', '', '', ''], correct_answer: '', marks: 1, difficulty: 'Medium' }
  ]);

  // Get institutionId from props or from URL params
  const [institutionId, setInstitutionId] = useState<string | null>(propInstitutionId || null);
  const [institutionType, setInstitutionType] = useState<'secondary' | 'university' | 'polytechnic' | 'college'>(propInstitutionType);

  const isUniversity = institutionType === 'university' || institutionType === 'polytechnic' || institutionType === 'college';

  // Load institution if not provided
  useEffect(() => {
    const loadInstitution = async () => {
      if (propInstitutionId) {
        setInstitutionId(propInstitutionId);
        setInstitutionType(propInstitutionType);
        return;
      }

      if (!user?.id) return;

      try {
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('institution_id')
          .eq('id', user.id)
          .single();

        if (profileError) {
          console.error('Error loading profile:', profileError);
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
        }
      } catch (error) {
        console.error('Error loading institution:', error);
      }
    };

    loadInstitution();
  }, [propInstitutionId, propInstitutionType, user?.id]);

  const loadQuestions = async () => {
    if (!institutionId) return;
    setLoading(true);
    try {
      let query = supabase
        .from(activeTab === 'mcq' ? 'mcq_questions' : 'theory_questions')
        .select('*')
        .eq('institution_id', institutionId)
        .eq('is_approved', true)
        .order('created_at', { ascending: false });

      if (filterDifficulty !== 'all') {
        query = query.eq('difficulty', filterDifficulty);
      }
      if (filterTopic) {
        query = query.ilike('topic', `%${filterTopic}%`);
      }
      if (selectedSubject) {
        query = query.eq('subject', selectedSubject);
      }

      const { data, error } = await query;
      if (error) {
        console.error('Error loading questions:', error);
        showMessage('error', 'Failed to load questions');
        return;
      }
      
      const mapped = (data || []).map((q: any) => ({
        ...q,
        question_type: activeTab === 'mcq' ? 'MCQ' : 'Theory',
      }));
      setQuestions(mapped);
    } catch (error) {
      console.error('Error loading questions:', error);
      showMessage('error', 'Failed to load questions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (institutionId) {
      loadQuestions();
    }
  }, [institutionId, activeTab, filterDifficulty, filterTopic, selectedSubject]);

  const showMessage = (type: string, text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  const cleanAndParseJSON = (content: string): any[] => {
    let cleaned = content
      .replace(/```json/g, '')
      .replace(/```/g, '')
      .trim();
    
    const jsonMatch = cleaned.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      const possibleJson = cleaned.match(/[\s\S]*?(\[[\s\S]*\]|\{[\s\S]*\})/);
      if (possibleJson) {
        cleaned = possibleJson[1];
      } else {
        cleaned = cleaned.replace(/^[^{[]*/, '').replace(/[^}\]]*$/, '');
      }
    } else {
      cleaned = jsonMatch[0];
    }
    
    cleaned = cleaned
      .replace(/,\s*}/g, '}')
      .replace(/,\s*\]/g, ']')
      .replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":')
      .replace(/:\s*'([^']*)'/g, ':"$1"')
      .replace(/\\/g, '\\\\')
      .replace(/"\s*\n\s*"/g, '""')
      .replace(/\n/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    
    try {
      return JSON.parse(cleaned);
    } catch (e) {
      try {
        const unescaped = cleaned
          .replace(/\\\\/g, '\\')
          .replace(/\\\(/g, '\\(')
          .replace(/\\\)/g, '\\)')
          .replace(/\\\[/g, '\\[')
          .replace(/\\\]/g, '\\]');
        return JSON.parse(unescaped);
      } catch (e2) {
        const arrayMatch = cleaned.match(/\[[\s\S]*?\]/);
        if (arrayMatch) {
          const arrayStr = arrayMatch[0]
            .replace(/,\s*}/g, '}')
            .replace(/,\s*\]/g, ']')
            .replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":');
          return JSON.parse(arrayStr);
        }
        throw new Error('Failed to parse JSON after multiple attempts');
      }
    }
  };

  const handleAIGenerate = async () => {
    if (!genConfig.topic || !genConfig.classLevel) {
      showMessage('error', 'Please enter topic and class/level');
      return;
    }
    
    setGenerating(true);
    setGeneratedQuestions(null);
    try {
      const result = await aiService.generateWithFallback(
        activeTab === 'mcq' ? 'mcq' : 'theory',
        {
          institutionType: isUniversity ? 'University' : 'Secondary',
          topic: genConfig.topic,
          courseName: genConfig.courseName || genConfig.topic,
          classLevel: genConfig.classLevel,
          department: genConfig.department,
          faculty: genConfig.faculty,
          levelCategory: genConfig.levelCategory,
          numberOfQuestions: genConfig.numberOfQuestions,
          difficulty: genConfig.difficulty,
          keywords: genConfig.keywords,
          additionalInstructions: genConfig.additionalInstructions,
          examStandard: genConfig.examStandard,
        },
        user?.id
      );

      let questionsData = [];
      try {
        questionsData = cleanAndParseJSON(result.content);
      } catch (parseError: any) {
        console.error('Failed to parse JSON:', parseError);
        showMessage('error', `Failed to parse generated questions: ${parseError.message}`);
        setGenerating(false);
        return;
      }

      if (!Array.isArray(questionsData) || questionsData.length === 0) {
        showMessage('error', 'No valid questions generated');
        setGenerating(false);
        return;
      }

      const validQuestions = questionsData.filter((q: any) => {
        if (activeTab === 'mcq') {
          return q.question_text && q.option_a && q.option_b && q.option_c && q.option_d && q.correct_answer;
        } else {
          return q.question_text && q.model_answer;
        }
      });

      if (validQuestions.length === 0) {
        showMessage('error', 'Generated questions missing required fields');
        setGenerating(false);
        return;
      }

      const questionsWithMetadata = validQuestions.map((q: any) => ({
        ...q,
        subject: genConfig.courseName || genConfig.topic || 'General',
        topic: genConfig.topic,
        class_level: genConfig.classLevel,
      }));

      setGeneratedQuestions(questionsWithMetadata);
      showMessage('success', `${questionsWithMetadata.length} questions generated successfully!`);
    } catch (error: any) {
      console.error('Generation error:', error);
      showMessage('error', `Failed to generate: ${error.message}`);
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveGeneratedQuestions = async () => {
    if (!generatedQuestions || generatedQuestions.length === 0) {
      showMessage('error', 'No questions to save');
      return;
    }
  
    setGenerating(true);
    try {
      let savedCount = 0;
      let errorCount = 0;
  
      for (const q of generatedQuestions) {
        let marksValue = 1;
        if (q.marks !== undefined && q.marks !== null) {
          const parsed = typeof q.marks === 'string' ? parseFloat(q.marks) : q.marks;
          if (!isNaN(parsed)) {
            marksValue = Math.round(parsed);
            if (marksValue < 1) marksValue = 1;
          }
        }
        
        const subjectValue = q.subject || genConfig.courseName || genConfig.topic || 'General';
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
        
        if (activeTab === 'mcq') {
          insertData.option_a = q.option_a || '';
          insertData.option_b = q.option_b || '';
          insertData.option_c = q.option_c || '';
          insertData.option_d = q.option_d || '';
          insertData.correct_answer = q.correct_answer || 'A';
          insertData.explanation = q.explanation || '';
          
          const { error } = await supabase.from('mcq_questions').insert(insertData);
          if (error) {
            console.error('MCQ Insert error:', error);
            errorCount++;
          } else {
            savedCount++;
          }
        } else {
          insertData.question_type = q.question_type || 'Essay';
          insertData.model_answer = q.model_answer || '';
          insertData.marking_rubric = q.marking_rubric || {};
          insertData.word_limit_min = q.word_limit_min || null;
          insertData.word_limit_max = q.word_limit_max || null;
          
          const { error } = await supabase.from('theory_questions').insert(insertData);
          if (error) {
            console.error('Theory Insert error:', error);
            errorCount++;
          } else {
            savedCount++;
          }
        }
      }
      
      if (savedCount > 0) {
        showMessage('success', `${savedCount} questions saved successfully${errorCount > 0 ? `, ${errorCount} failed` : ''}`);
      } else {
        showMessage('error', `Failed to save questions. ${errorCount} errors.`);
      }
      
      setGeneratedQuestions(null);
      setShowGenerateModal(false);
      await loadQuestions();
    } catch (error: any) {
      console.error('Save error:', error);
      showMessage('error', `Failed to save: ${error.message}`);
    } finally {
      setGenerating(false);
    }
  };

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
    
    setExtractingPDF(true);
    try {
      let text = '';
      try {
        text = await pdfFile.text();
      } catch (e) {
        showMessage('error', 'Failed to read file content. Please ensure it\'s a text-based document.');
        setExtractingPDF(false);
        return;
      }

      if (text.length < 100) {
        showMessage('error', 'Document content too short or unreadable. Please try a different file.');
        setExtractingPDF(false);
        return;
      }

      const truncatedText = text.substring(0, 8000);
      
      const prompt = `
        Extract ${activeTab === 'mcq' ? 'multiple-choice questions' : 'theory questions'} from the following text.
        Subject: ${pdfMetadata.subject}
        Course Name: ${pdfMetadata.courseName || pdfMetadata.subject}
        Class/Level: ${pdfMetadata.classLevel}
        Difficulty: ${pdfMetadata.difficulty}
        Exam Standard: ${pdfMetadata.examStandard}
        ${pdfMetadata.keywords ? `Focus areas: ${pdfMetadata.keywords}` : ''}
        ${pdfMetadata.additionalInstructions ? `Additional Instructions: ${pdfMetadata.additionalInstructions}` : ''}
        Extract approximately ${pdfMetadata.numberOfQuestions || 10} questions.
        ${activeTab === 'mcq' 
          ? 'Each question must have 4 options (A, B, C, D) with one correct answer.'
          : 'Each question must include model answer and sub-questions (a, b, c, d) if applicable.'}
        Return as a valid JSON array only.
        
        Text:
        ${truncatedText}
      `;

      const result = await aiService.generateWithFallback(
        activeTab === 'mcq' ? 'mcq' : 'theory',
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
        },
        user?.id
      );

      let questionsData = [];
      try {
        questionsData = cleanAndParseJSON(result.content);
      } catch (parseError: any) {
        console.error('Failed to parse extracted questions:', parseError);
        showMessage('error', `Failed to parse extracted questions: ${parseError.message}`);
        setExtractingPDF(false);
        return;
      }

      if (!Array.isArray(questionsData) || questionsData.length === 0) {
        showMessage('error', 'No questions extracted from document');
        setExtractingPDF(false);
        return;
      }

      const questionsWithMetadata = questionsData.map((q: any) => ({
        ...q,
        topic: pdfMetadata.subject,
        subject: pdfMetadata.courseName || pdfMetadata.subject,
        class_level: pdfMetadata.classLevel,
        difficulty: pdfMetadata.difficulty,
      }));

      setGeneratedQuestions(questionsWithMetadata);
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
      
      showMessage('success', `${questionsWithMetadata.length} questions extracted! Click "Save All Questions" to save.`);
      setShowGenerateModal(true);
    } catch (error: any) {
      console.error('PDF extraction error:', error);
      showMessage('error', `Failed to extract: ${error.message}`);
    } finally {
      setExtractingPDF(false);
    }
  };

  const handleCSVImport = async () => {
    if (!csvFile) {
      showMessage('error', 'Please select a CSV file');
      return;
    }
    setGenerating(true);
    try {
      const text = await csvFile.text();
      const lines = text.split('\n');
      const headers = lines[0].split(',').map((h: string) => h.trim().toLowerCase());
      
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
        if (activeTab === 'mcq') {
          insertData.option_a = q.option_a || q.a || '';
          insertData.option_b = q.option_b || q.b || '';
          insertData.option_c = q.option_c || q.c || '';
          insertData.option_d = q.option_d || q.d || '';
          insertData.correct_answer = q.correct_answer || q.answer || 'A';
          insertData.explanation = q.explanation || '';
          const { error } = await supabase.from('mcq_questions').insert(insertData);
          if (error) errorCount++;
          else savedCount++;
        } else {
          insertData.question_type = q.question_type || 'Essay';
          insertData.model_answer = q.model_answer || q.answer || '';
          const { error } = await supabase.from('theory_questions').insert(insertData);
          if (error) errorCount++;
          else savedCount++;
        }
      }
      
      if (savedCount > 0) {
        showMessage('success', `${savedCount} questions imported successfully${errorCount > 0 ? `, ${errorCount} failed` : ''}`);
      } else {
        showMessage('error', `Failed to import questions. ${errorCount} errors.`);
      }
      
      await loadQuestions();
      setShowImportModal(false);
      setCsvFile(null);
    } catch (error: any) {
      showMessage('error', `Failed to import: ${error.message}`);
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    if (!confirm('Are you sure you want to delete this question?')) return;
    try {
      const table = activeTab === 'mcq' ? 'mcq_questions' : 'theory_questions';
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;
      showMessage('success', 'Question deleted');
      await loadQuestions();
    } catch (error: any) {
      showMessage('error', `Failed to delete: ${error.message}`);
    }
  };

  const handleSelectQuestion = (question: Question) => {
    if (selectable && onSelectQuestion) {
      onSelectQuestion(question);
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty?.toLowerCase()) {
      case 'easy': return 'badge-easy';
      case 'medium': return 'badge-medium';
      case 'hard': return 'badge-hard';
      case 'expert': return 'badge-expert';
      default: return 'badge-medium';
    }
  };

  const getLevelOptions = () => {
    if (isUniversity) {
      return [
        '100L', '200L', '300L', '400L', '500L', 
        'PGD', 'Master\'s', 'PhD'
      ];
    }
    return [
      'JS1', 'JS2', 'JS3', 
      'SS1', 'SS2', 'SS3'
    ];
  };

  const uniqueSubjects = [...new Set(questions.map(q => q.subject || '').filter(Boolean))];
  const allSubjects = subjects.length > 0 ? subjects : uniqueSubjects;

  // If we're in form page mode, wrap in FormPage
  if (isFormPageMode) {
    return (
      <FormPage
        title={`📚 ${activeTab === 'mcq' ? 'MCQ' : 'Theory'} Question Bank`}
        subtitle={`Manage ${activeTab === 'mcq' ? 'multiple-choice' : 'theory'} questions`}
        onSave={() => {}} // No save action needed for view-only
        saveLoading={loading}
        maxWidth="xl"
      >
        {renderContent()}
      </FormPage>
    );
  }

  // Otherwise render as a component (for embedding in other pages)
  return renderContent();

  function renderContent() {
    return (
      <div className="question-bank">
        {/* Header */}
        <div className="qb-header">
          <div className="qb-header-left">
            <div className="qb-tabs">
              <button 
                className={`qb-tab ${activeTab === 'mcq' ? 'active' : ''}`} 
                onClick={() => setActiveTab('mcq')}
              >
                📝 MCQ Questions
              </button>
              <button 
                className={`qb-tab ${activeTab === 'theory' ? 'active' : ''}`} 
                onClick={() => setActiveTab('theory')}
              >
                📖 Theory Questions
              </button>
            </div>
          </div>
          <div className="qb-header-actions">
            <button className="btn-secondary" onClick={() => setShowImportModal(true)}>
              📥 Import CSV
            </button>
            <button className="btn-secondary" onClick={() => setShowPDFExtractModal(true)}>
              📄 Extract from Document
            </button>
            {!isFormPageMode && (
              <button 
                className="btn-primary-outline" 
                onClick={() => navigate('/teacher/question-bank-form/mcq')}
              >
                📚 Full Question Bank
              </button>
            )}
          </div>
        </div>

        {/* Message */}
        {message && (
          <div className={`alert alert-${message.type}`}>
            {message.text}
            <button className="alert-close" onClick={() => setMessage(null)}>✕</button>
          </div>
        )}

        {/* Filters */}
        <div className="qb-filters">
          <input
            type="text"
            placeholder="🔍 Search questions..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
          <select
            value={filterDifficulty}
            onChange={(e) => setFilterDifficulty(e.target.value)}
            className="filter-select"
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
            className="filter-input"
          />
          {allSubjects.length > 0 && (
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="filter-select"
            >
              <option value="">All Subjects</option>
              {allSubjects.map(sub => (
                <option key={sub} value={sub}>{sub}</option>
              ))}
            </select>
          )}
          <span className="question-count">{questions.length} questions</span>
        </div>

        {/* Questions List */}
        {loading ? (
          <div className="loading-spinner"><div className="spinner"></div></div>
        ) : questions.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📚</div>
            <p>No questions available. Generate, import, or extract from document!</p>
          </div>
        ) : (
          <div className="questions-list">
            {questions
              .filter(q => q.question_text.toLowerCase().includes(searchTerm.toLowerCase()))
              .map((q) => (
                <div
                  key={q.id}
                  className={`question-card ${selectable ? 'selectable' : ''}`}
                  onClick={() => handleSelectQuestion(q)}
                >
                  <div className="q-header">
                    <span className={`q-difficulty ${getDifficultyColor(q.difficulty)}`}>
                      {q.difficulty || 'Medium'}
                    </span>
                    <span className="q-type">{q.question_type}</span>
                    <span className="q-marks">{q.marks} mark{q.marks > 1 ? 's' : ''}</span>
                    <span className="q-subject">{q.subject || q.topic || 'General'}</span>
                    <button
                      className="q-delete"
                      onClick={(e) => { e.stopPropagation(); handleDeleteQuestion(q.id); }}
                    >
                      🗑️
                    </button>
                  </div>
                  <div className="q-content">
                    <MarkdownRenderer content={q.question_text} />
                    {q.question_type === 'MCQ' && (
                      <div className="q-options">
                        <span><MarkdownRenderer content={`A) ${q.option_a}`} /></span>
                        <span><MarkdownRenderer content={`B) ${q.option_b}`} /></span>
                        <span><MarkdownRenderer content={`C) ${q.option_c}`} /></span>
                        <span><MarkdownRenderer content={`D) ${q.option_d}`} /></span>
                        <span className="q-answer">✅ Answer: {q.correct_answer}</span>
                      </div>
                    )}
                    {q.explanation && (
                      <div className="q-explanation">💡 <MarkdownRenderer content={q.explanation} /></div>
                    )}
                    {q.question_type === 'Theory' && q.model_answer && (
                      <div className="q-model-answer">
                        <strong>📝 Model Answer:</strong>
                        <MarkdownRenderer content={q.model_answer} />
                      </div>
                    )}
                    {q.topic && <span className="q-topic">📂 {q.topic}</span>}
                  </div>
                </div>
              ))}
          </div>
        )}

        {/* Generate Modal */}
        {showGenerateModal && (
          <div className="modal-overlay" onClick={() => setShowGenerateModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3>📝 Generate {activeTab === 'mcq' ? 'MCQ' : 'Theory'} Questions</h3>
                <button className="modal-close" onClick={() => setShowGenerateModal(false)}>✕</button>
              </div>

              <div className="gen-methods">
                <button className={`gen-method ${genMethod === 'ai' ? 'active' : ''}`} onClick={() => setGenMethod('ai')}>
                  🤖 AI Generate
                </button>
                <button className={`gen-method ${genMethod === 'pdf' ? 'active' : ''}`} onClick={() => setGenMethod('pdf')}>
                  📄 From Document
                </button>
                <button className={`gen-method ${genMethod === 'manual' ? 'active' : ''}`} onClick={() => setGenMethod('manual')}>
                  ✏️ Manual Entry
                </button>
              </div>

              <div className="gen-content">
                {genMethod === 'ai' && (
                  <>
                    <div className="form-group">
                      <label>Topic *</label>
                      <input
                        type="text"
                        placeholder="e.g., Algebra, Data Structures"
                        value={genConfig.topic}
                        onChange={(e) => setGenConfig({ ...genConfig, topic: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>Subject/Course</label>
                      <input
                        type="text"
                        placeholder="e.g., Mathematics, Computer Science"
                        value={genConfig.courseName}
                        onChange={(e) => setGenConfig({ ...genConfig, courseName: e.target.value })}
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
                            onChange={(e) => setGenConfig({ ...genConfig, faculty: e.target.value })}
                          />
                        </div>
                        <div className="form-group">
                          <label>Department</label>
                          <input
                            type="text"
                            placeholder="e.g., Computer Science"
                            value={genConfig.department}
                            onChange={(e) => setGenConfig({ ...genConfig, department: e.target.value })}
                          />
                        </div>
                        <div className="form-group">
                          <label>Level Category</label>
                          <select
                            value={genConfig.levelCategory}
                            onChange={(e) => setGenConfig({ ...genConfig, levelCategory: e.target.value as any })}
                          >
                            <option value="undergraduate">Undergraduate</option>
                            <option value="postgraduate">Postgraduate (PGD, Master's, PhD)</option>
                          </select>
                        </div>
                      </>
                    )}

                    <div className="form-group">
                      <label>Class/Level *</label>
                      <input
                        type="text"
                        placeholder="e.g., SS2, 200L, JS3, Primary 3"
                        value={genConfig.classLevel}
                        onChange={(e) => setGenConfig({ ...genConfig, classLevel: e.target.value })}
                        required
                      />
                    </div>

                    {(activeTab === 'mcq' || activeTab === 'theory') && (
                      <>
                        <div className="form-row">
                          <div className="form-group">
                            <label>Number of Questions</label>
                            <input
                              type="number"
                              value={genConfig.numberOfQuestions}
                              onChange={(e) => setGenConfig({ ...genConfig, numberOfQuestions: parseInt(e.target.value) || 5 })}
                              min="1"
                              max="50"
                            />
                          </div>
                          <div className="form-group">
                            <label>Difficulty</label>
                            <select
                              value={genConfig.difficulty}
                              onChange={(e) => setGenConfig({ ...genConfig, difficulty: e.target.value as any })}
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
                            onChange={(e) => setGenConfig({ ...genConfig, examStandard: e.target.value as any })}
                          >
                            <option value="WAEC">WAEC</option>
                            <option value="NECO">NECO</option>
                            <option value="JAMB">JAMB</option>
                            <option value="University">University</option>
                            <option value="Professional">Professional</option>
                          </select>
                        </div>
                      </>
                    )}

                    <div className="form-group">
                      <label>Key Areas / Focus (comma separated)</label>
                      <input
                        type="text"
                        placeholder="e.g., functions, arrays, recursion"
                        value={genConfig.keywords}
                        onChange={(e) => setGenConfig({ ...genConfig, keywords: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label>Additional Instructions</label>
                      <textarea
                        placeholder="Any specific requirements or focus areas..."
                        value={genConfig.additionalInstructions}
                        onChange={(e) => setGenConfig({ ...genConfig, additionalInstructions: e.target.value })}
                        rows={2}
                      />
                    </div>
                    <button className="btn-primary" onClick={handleAIGenerate} disabled={generating || !genConfig.topic || !genConfig.classLevel}>
                      {generating ? 'Generating...' : 'Generate with AI'}
                    </button>
                  </>
                )}

                {genMethod === 'pdf' && (
                  <div className="pdf-upload">
                    <p>Upload a document file to extract questions using AI.</p>
                    <p className="text-muted">The AI will analyze the document and extract questions with your specified metadata.</p>
                    <button 
                      className="btn-primary" 
                      onClick={() => {
                        setGenMethod('ai');
                        setShowPDFExtractModal(true);
                      }}
                    >
                      📄 Go to Document Extraction
                    </button>
                  </div>
                )}

                {genMethod === 'manual' && (
                  <div className="manual-entry">
                    <p>Enter questions manually. Click "Add Question" to add more.</p>
                    {manualQuestions.map((q, idx) => (
                      <div key={idx} className="manual-question">
                        <div className="form-group">
                          <label>Question {idx + 1}</label>
                          <textarea
                            placeholder="Enter question text..."
                            value={q.question_text}
                            onChange={(e) => {
                              const updated = [...manualQuestions];
                              updated[idx].question_text = e.target.value;
                              setManualQuestions(updated);
                            }}
                            rows={2}
                          />
                        </div>
                        {activeTab === 'mcq' && (
                          <div className="form-row">
                            {['A', 'B', 'C', 'D'].map((letter, optIdx) => (
                              <div key={optIdx} className="form-group">
                                <label>Option {letter}</label>
                                <input
                                  type="text"
                                  value={q.options[optIdx] || ''}
                                  onChange={(e) => {
                                    const updated = [...manualQuestions];
                                    updated[idx].options[optIdx] = e.target.value;
                                    setManualQuestions(updated);
                                  }}
                                />
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="form-row">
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
                              placeholder={activeTab === 'mcq' ? 'A, B, C, or D' : 'Model answer'}
                            />
                          </div>
                          <div className="form-group">
                            <label>Marks</label>
                            <input
                              type="number"
                              value={q.marks}
                              onChange={(e) => {
                                const updated = [...manualQuestions];
                                updated[idx].marks = parseInt(e.target.value) || 1;
                                setManualQuestions(updated);
                              }}
                            />
                          </div>
                        </div>
                        <button className="btn-sm btn-danger" onClick={() => {
                          if (manualQuestions.length > 1) {
                            setManualQuestions(manualQuestions.filter((_, i) => i !== idx));
                          }
                        }}>Remove</button>
                      </div>
                    ))}
                    <button className="btn-secondary" onClick={() => setManualQuestions([...manualQuestions, { question_text: '', options: ['', '', '', ''], correct_answer: '', marks: 1, difficulty: 'Medium' }])}>
                      + Add Question
                    </button>
                    <button className="btn-primary" onClick={async () => {
                      showMessage('info', 'Manual entry save coming soon!');
                    }}>Save Manual Questions</button>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button className="btn-secondary" onClick={() => {
                  setShowGenerateModal(false);
                  setGeneratedQuestions(null);
                }}>Cancel</button>
                {generatedQuestions && generatedQuestions.length > 0 && (
                  <button className="btn-primary" onClick={handleSaveGeneratedQuestions} disabled={generating}>
                    💾 Save All Questions ({generatedQuestions.length})
                  </button>
                )}
              </div>

              {/* Generated Questions Preview */}
              {generatedQuestions && generatedQuestions.length > 0 && (
                <div className="generated-questions-preview">
                  <div className="generated-header">
                    <h4>📄 Generated Questions Preview</h4>
                    <div className="generated-actions">
                      <button className="btn-sm btn-secondary" onClick={() => {
                        navigator.clipboard.writeText(JSON.stringify(generatedQuestions, null, 2));
                        showMessage('success', 'Copied to clipboard!');
                      }}>📋 Copy</button>
                    </div>
                  </div>
                  <div className="questions-list">
                    {generatedQuestions.map((q: any, idx: number) => (
                      <div key={idx} className="question-card">
                        <div className="q-header">
                          <span className={`q-difficulty ${getDifficultyColor(q.difficulty)}`}>
                            {q.difficulty || 'Medium'}
                          </span>
                          <span className="q-type">{activeTab === 'mcq' ? 'MCQ' : 'Theory'}</span>
                          <span className="q-marks">{q.marks || 1} mark{q.marks > 1 ? 's' : ''}</span>
                        </div>
                        <div className="q-content">
                          <MarkdownRenderer content={q.question_text} />
                          {activeTab === 'mcq' && (
                            <div className="q-options">
                              <span><MarkdownRenderer content={`A) ${q.option_a}`} /></span>
                              <span><MarkdownRenderer content={`B) ${q.option_b}`} /></span>
                              <span><MarkdownRenderer content={`C) ${q.option_c}`} /></span>
                              <span><MarkdownRenderer content={`D) ${q.option_d}`} /></span>
                              <span className="q-answer">✅ Answer: {q.correct_answer}</span>
                            </div>
                          )}
                          {activeTab === 'theory' && q.model_answer && (
                            <div className="q-model-answer">
                              <strong>📝 Model Answer:</strong>
                              <MarkdownRenderer content={q.model_answer} />
                            </div>
                          )}
                          {q.explanation && (
                            <div className="q-explanation">💡 <MarkdownRenderer content={q.explanation} /></div>
                          )}
                          {q.topic && <span className="q-topic">📂 {q.topic}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* PDF Extract Modal */}
        {showPDFExtractModal && (
          <div className="modal-overlay" onClick={() => setShowPDFExtractModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3>📄 Extract Questions from Document</h3>
                <button className="modal-close" onClick={() => setShowPDFExtractModal(false)}>✕</button>
              </div>
              <div className="modal-body">
                <div className="form-group">
                  <label>Subject *</label>
                  <input
                    type="text"
                    placeholder="e.g., Mathematics, English, Physics"
                    value={pdfMetadata.subject}
                    onChange={(e) => setPdfMetadata({ ...pdfMetadata, subject: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Course/Subject Name</label>
                  <input
                    type="text"
                    placeholder="e.g., Algebra, Data Structures"
                    value={pdfMetadata.courseName}
                    onChange={(e) => setPdfMetadata({ ...pdfMetadata, courseName: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Class/Level *</label>
                  <input
                    type="text"
                    placeholder="e.g., SS2, 200L, JS3, Primary 3"
                    value={pdfMetadata.classLevel}
                    onChange={(e) => setPdfMetadata({ ...pdfMetadata, classLevel: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Number of Questions to Extract</label>
                  <input
                    type="number"
                    value={pdfMetadata.numberOfQuestions}
                    onChange={(e) => setPdfMetadata({ ...pdfMetadata, numberOfQuestions: parseInt(e.target.value) || 10 })}
                    min="1"
                    max="50"
                  />
                  <small className="form-hint">How many questions to extract from the document</small>
                </div>
                <div className="form-group">
                  <label>Difficulty</label>
                  <select
                    value={pdfMetadata.difficulty}
                    onChange={(e) => setPdfMetadata({ ...pdfMetadata, difficulty: e.target.value as any })}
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
                    onChange={(e) => setPdfMetadata({ ...pdfMetadata, examStandard: e.target.value as any })}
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
                    onChange={(e) => setPdfMetadata({ ...pdfMetadata, keywords: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Additional Instructions</label>
                  <textarea
                    placeholder="Any specific requirements or focus areas..."
                    value={pdfMetadata.additionalInstructions}
                    onChange={(e) => setPdfMetadata({ ...pdfMetadata, additionalInstructions: e.target.value })}
                    rows={2}
                  />
                </div>
                <div className="form-group">
                  <label>Document File *</label>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt"
                    onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                  />
                  <small className="form-hint">Upload a PDF, DOCX, or TXT file containing questions.</small>
                </div>
                <div className="pdf-info">
                  <p>💡 The AI will analyze the document and extract questions with the metadata you provided.</p>
                  <p>Supported formats: PDF, DOCX, TXT</p>
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn-secondary" onClick={() => setShowPDFExtractModal(false)}>Cancel</button>
                <button 
                  className="btn-primary" 
                  onClick={handlePDFExtract} 
                  disabled={!pdfFile || !pdfMetadata.subject || !pdfMetadata.classLevel || extractingPDF}
                >
                  {extractingPDF ? 'Extracting...' : 'Extract Questions'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Import CSV Modal */}
        {showImportModal && (
          <div className="modal-overlay" onClick={() => setShowImportModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3>📥 Import Questions from CSV</h3>
                <button className="modal-close" onClick={() => setShowImportModal(false)}>✕</button>
              </div>
              <div className="modal-body">
                <div className="csv-info">
                  <p>Download the template below, fill it with your questions, and upload.</p>
                  <button className="btn-secondary">📄 Download CSV Template</button>
                </div>
                <div className="form-group">
                  <label>CSV File</label>
                  <input
                    type="file"
                    accept=".csv"
                    onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                  />
                </div>
                <div className="csv-preview">
                  <h4>Expected format:</h4>
                  <pre>
                    {activeTab === 'mcq' 
                      ? 'question_text,option_a,option_b,option_c,option_d,correct_answer,explanation,topic,subject,difficulty,marks'
                      : 'question_text,model_answer,question_type,topic,subject,difficulty,marks'}
                  </pre>
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn-secondary" onClick={() => setShowImportModal(false)}>Cancel</button>
                <button className="btn-primary" onClick={handleCSVImport} disabled={!csvFile || generating}>
                  {generating ? 'Importing...' : 'Import CSV'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
};