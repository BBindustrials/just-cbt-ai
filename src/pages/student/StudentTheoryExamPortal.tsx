/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import { MarkdownRenderer } from '../../components/common/MarkdownRenderer';
import './StudentTheoryExamPortal.css';

interface TheoryQuestion {
  id: string;
  question_id: string;
  question_text: string;
  marks: number;
  order_index: number;
  model_answer?: string;
}

export const StudentTheoryExamPortal = () => {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState<any>(null);
  const [questions, setQuestions] = useState<TheoryQuestion[]>([]);
  const [assignment, setAssignment] = useState<any>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<any>(null);
  const [saveStatus, setSaveStatus] = useState<Record<string, string>>({});
  
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isSubmittingRef = useRef(false);
  const isSavingRef = useRef<Record<string, boolean>>({});
  const answerTextRef = useRef<Record<string, string>>({});

  // Load exam data
  useEffect(() => {
    if (examId) loadExamData();
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [examId]);

  const loadExamData = async () => {
    try {
      setLoading(true);
      
      const { data: examData, error: examError } = await supabase
        .from('exams')
        .select('*')
        .eq('id', examId)
        .single();
      if (examError) throw examError;
      setExam(examData);

      const { data: examQuestions, error: qError } = await supabase
        .from('exam_questions')
        .select('*')
        .eq('exam_id', examId)
        .eq('question_type', 'THEORY')
        .order('order_index', { ascending: true });
      if (qError) throw qError;

      const questionIds = examQuestions?.map(q => q.question_id) || [];
      const { data: theoryQuestions, error: tError } = await supabase
        .from('theory_questions')
        .select('*')
        .in('id', questionIds);
      if (tError) throw tError;

      const mappedQuestions = examQuestions?.map(eq => {
        const tq = theoryQuestions?.find(t => t.id === eq.question_id);
        return {
          id: eq.id,
          question_id: eq.question_id,
          question_text: tq?.question_text || 'Question text not available',
          marks: eq.marks || 5,
          order_index: eq.order_index || 0,
          model_answer: tq?.model_answer,
        };
      }) || [];

      setQuestions(mappedQuestions);

      const { data: userData } = await supabase.auth.getUser();
      const userId = userData?.user?.id;

      if (userId) {
        let { data: assignmentData } = await supabase
          .from('exam_assignments')
          .select('*')
          .eq('exam_id', examId)
          .eq('student_id', userId)
          .maybeSingle();

        if (!assignmentData) {
          const { data: newAssignment } = await supabase
            .from('exam_assignments')
            .insert({
              exam_id: examId,
              student_id: userId,
              status: 'in_progress',
              started_at: new Date().toISOString(),
            })
            .select()
            .single();
          assignmentData = newAssignment;
        }

        setAssignment(assignmentData);

        if (assignmentData?.id) {
          const { data: responseData } = await supabase
            .from('responses')
            .select('question_id, answer')
            .eq('exam_assignment_id', assignmentData.id)
            .eq('question_type', 'THEORY');

          const answerMap: Record<string, string> = {};
          responseData?.forEach((r: any) => {
            const answer = r.answer || '';
            answerMap[r.question_id] = answer;
            answerTextRef.current[r.question_id] = answer;
          });
          setAnswers(answerMap);
        }
      }

      const remaining = examData.time_limit_minutes || 60;
      setTimeRemaining(remaining);

      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = setInterval(() => {
        setTimeRemaining(prev => (prev <= 0 ? 0 : prev - 0.0167));
      }, 1000);

    } catch (error) {
      console.error('Error loading exam:', error);
    } finally {
      setLoading(false);
    }
  };

  // ============================================
  // DIRECT SAVE USING RPC FUNCTION
  // ============================================

  const saveAnswerDirect = useCallback(async (questionId: string, text: string) => {
    if (!assignment?.id || examSubmitted) return;
    
    if (isSavingRef.current[questionId]) {
      console.log(`⏳ Save already in progress for ${questionId}`);
      return;
    }

    const fullText = text || '';
    
    console.log(`💾 SAVING via RPC: Q:${questionId}`);
    console.log(`📝 Length: ${fullText.length} chars`);
    console.log(`📝 Full text: "${fullText}"`);

    isSavingRef.current[questionId] = true;
    setSaveStatus(prev => ({ ...prev, [questionId]: 'saving' }));

    try {
      // Call the RPC function that bypasses RLS
      const { data, error } = await supabase.rpc('save_theory_answer_full', {
        p_assignment_id: assignment.id,
        p_question_id: questionId,
        p_answer: fullText
      });

      if (error) {
        console.error('❌ RPC error:', error);
        throw error;
      }

      console.log('✅ RPC save result:', data);

      // Verify by fetching the saved data
      const { data: verifyData, error: verifyError } = await supabase
        .from('responses')
        .select('answer')
        .eq('exam_assignment_id', assignment.id)
        .eq('question_id', questionId)
        .single();

      if (!verifyError && verifyData) {
        console.log(`✅ Verified saved length: ${verifyData.answer?.length || 0} chars`);
        if (verifyData.answer === fullText) {
          console.log('✅ Text matches! Full text saved correctly.');
        } else {
          console.warn(`⚠️ Text mismatch! Original: ${fullText.length}, Saved: ${verifyData.answer?.length || 0}`);
          console.warn(`⚠️ Original: "${fullText}"`);
          console.warn(`⚠️ Saved: "${verifyData.answer}"`);
        }
      }

      // Update state and ref
      setAnswers(prev => ({ ...prev, [questionId]: fullText }));
      answerTextRef.current[questionId] = fullText;
      setSaveStatus(prev => ({ ...prev, [questionId]: 'saved' }));

      console.log(`✅ Saved successfully: ${fullText.length} chars`);

      setTimeout(() => {
        setSaveStatus(prev => {
          const newState = { ...prev };
          if (newState[questionId] === 'saved') {
            delete newState[questionId];
          }
          return newState;
        });
      }, 2000);

    } catch (error: any) {
      console.error('❌ Save error:', error);
      console.error('❌ Error details:', JSON.stringify(error, null, 2));
      setSaveStatus(prev => ({ ...prev, [questionId]: 'error' }));
    } finally {
      isSavingRef.current[questionId] = false;
    }
  }, [assignment?.id, examSubmitted]);

  // ============================================
  // HANDLE ANSWER CHANGE
  // ============================================

  const handleAnswerChange = (questionId: string, value: string) => {
    const rawText = value || '';
    
    console.log(`✍️ Textarea onChange: ${rawText.length} chars`);
    
    // Store in ref
    answerTextRef.current[questionId] = rawText;
    
    // Update state for UI
    setAnswers(prev => ({ ...prev, [questionId]: rawText }));

    // Clear existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Save after 2 seconds
    saveTimeoutRef.current = setTimeout(() => {
      const latestText = answerTextRef.current[questionId] || rawText;
      console.log(`⏰ Auto-saving after pause: ${latestText.length} chars`);
      saveAnswerDirect(questionId, latestText);
      saveTimeoutRef.current = null;
    }, 2000);
  };

  // ============================================
  // FORCE SAVE ALL
  // ============================================

  const forceSaveAll = useCallback(async () => {
    const keys = Object.keys(answerTextRef.current);
    console.log(`📝 Force saving ${keys.length} answers...`);
    for (const qId of keys) {
      const text = answerTextRef.current[qId];
      if (text && text.length > 0) {
        await saveAnswerDirect(qId, text);
      }
    }
  }, [saveAnswerDirect]);

  // Save before leaving
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const hasUnsaved = Object.keys(answerTextRef.current).some(
        qId => answerTextRef.current[qId] && answerTextRef.current[qId].length > 0
      );
      if (hasUnsaved) {
        e.preventDefault();
        e.returnValue = 'You have unsaved answers.';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      forceSaveAll();
    };
  }, [forceSaveAll]);

  // ============================================
  // SUBMIT EXAM
  // ============================================

  const handleSubmitExam = async () => {
    if (isSubmittingRef.current) return;
    
    const confirmSubmit = window.confirm('Submit your theory exam?');
    if (!confirmSubmit) return;

    isSubmittingRef.current = true;
    setLoading(true);

    try {
      await forceSaveAll();

      await supabase
        .from('exam_assignments')
        .update({
          status: 'submitted',
          completed_at: new Date().toISOString(),
          time_spent_seconds: Math.floor((Date.now() - new Date(assignment?.started_at || Date.now()).getTime()) / 1000),
        })
        .eq('id', assignment?.id);

      setExamSubmitted(true);
      setSubmissionResult({
        message: '✅ Theory exam submitted!',
        total_questions: questions.length,
        answered: Object.keys(answerTextRef.current).filter(k => answerTextRef.current[k] && answerTextRef.current[k].length > 0).length,
      });

      setTimeout(() => navigate('/exam/dashboard'), 5000);

    } catch (error) {
      console.error('Submit error:', error);
      alert('Failed to submit exam. Please try again.');
    } finally {
      setLoading(false);
      isSubmittingRef.current = false;
    }
  };

  // ============================================
  // RENDER
  // ============================================

  if (loading) {
    return (
      <div className="theory-exam-loading">
        <div className="spinner"></div>
        <p>Loading theory exam...</p>
      </div>
    );
  }

  if (examSubmitted) {
    return (
      <div className="theory-exam-submitted">
        <div className="submitted-content">
          <div className="success-icon">✅</div>
          <h2>Theory Exam Submitted!</h2>
          <p>{submissionResult?.message}</p>
          <div className="submitted-stats">
            <span>Answered: {submissionResult?.answered}/{submissionResult?.total_questions}</span>
          </div>
          <button onClick={() => navigate('/exam/dashboard')} className="btn-primary">
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  const currentAnswer = answers[currentQuestion?.question_id] || '';

  return (
    <div className="theory-exam-container">
      {/* Header */}
      <div className="theory-exam-header">
        <div className="exam-info">
          <h1>{exam?.title || 'Theory Exam'}</h1>
          <span className="exam-status">In Progress</span>
        </div>
        <div className="exam-controls">
          <div className="timer">
            ⏱️ {Math.floor(timeRemaining)}:{String(Math.floor((timeRemaining % 1) * 60)).padStart(2, '0')}
          </div>
          <button className="btn-submit" onClick={handleSubmitExam}>
            Submit Exam
          </button>
        </div>
      </div>

      {/* Progress */}
      <div className="theory-exam-progress">
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }} />
        </div>
        <div className="progress-stats">
          <span>Question {currentIndex + 1} of {questions.length}</span>
          <span>
            Answered: {Object.keys(answers).filter(k => answers[k] && answers[k].length > 0).length}/{questions.length}
          </span>
        </div>
      </div>

      {/* Question Navigation */}
      <div className="question-navigation">
        {questions.map((q, idx) => (
          <button
            key={q.id}
            className={`nav-btn ${idx === currentIndex ? 'active' : ''} ${
              answers[q.question_id] && answers[q.question_id].length > 0 ? 'answered' : ''
            }`}
            onClick={() => {
              const currentText = answerTextRef.current[currentQuestion?.question_id];
              if (currentText && currentText.length > 0) {
                saveAnswerDirect(currentQuestion?.question_id, currentText);
              }
              setCurrentIndex(idx);
            }}
          >
            {idx + 1}
          </button>
        ))}
      </div>

      {/* Question Content */}
      <div className="theory-question-container">
        <div className="question-header">
          <div className="question-meta">
            <span className="question-number">Question {currentIndex + 1}</span>
            <span className="question-marks">{currentQuestion?.marks} marks</span>
            {saveStatus[currentQuestion?.question_id] === 'saving' && (
              <span className="saving-status">💾 Saving...</span>
            )}
            {saveStatus[currentQuestion?.question_id] === 'saved' && (
              <span className="saved-status">✅ Saved</span>
            )}
            {saveStatus[currentQuestion?.question_id] === 'error' && (
              <span className="error-status">❌ Error</span>
            )}
          </div>
          <div className="answer-stats">
            <span style={{ fontWeight: 'bold', color: '#0284c7' }}>
              Characters: {currentAnswer.length}
            </span>
            <span>Words: {currentAnswer.split(/\s+/).filter(Boolean).length || 0}</span>
            <span>Lines: {currentAnswer.split('\n').length || 0}</span>
          </div>
        </div>

        <div className="question-text">
          <MarkdownRenderer content={currentQuestion?.question_text || ''} />
        </div>

        {/* Answer Area */}
        <div className="answer-area">
          <textarea
            ref={textareaRef}
            className="theory-answer-input"
            value={currentAnswer}
            onChange={(e) => {
              const value = e.target.value;
              handleAnswerChange(currentQuestion?.question_id, value);
            }}
            placeholder="Type your answer here..."
            rows={15}
            style={{ 
              whiteSpace: 'pre-wrap',
              wordWrap: 'break-word',
              fontFamily: 'inherit',
              lineHeight: '1.8',
              minHeight: '300px',
            }}
          />
          
          {/* Debug Info */}
          <div style={{ 
            marginTop: '8px', 
            padding: '8px', 
            background: '#f0f9ff', 
            borderRadius: '8px',
            fontSize: '12px',
            fontFamily: 'monospace',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px'
          }}>
            <span>📝 Text length: <strong>{currentAnswer.length}</strong> chars</span>
            <span>📊 Words: <strong>{currentAnswer.split(/\s+/).filter(Boolean).length || 0}</strong></span>
            <span>📏 Lines: <strong>{currentAnswer.split('\n').length || 0}</strong></span>
          </div>
        </div>

        {/* Navigation Controls */}
        <div className="navigation-controls">
          <button
            className="nav-btn prev"
            onClick={() => {
              const currentText = answerTextRef.current[currentQuestion?.question_id];
              if (currentText && currentText.length > 0) {
                saveAnswerDirect(currentQuestion?.question_id, currentText);
              }
              setCurrentIndex(prev => Math.max(0, prev - 1));
            }}
            disabled={currentIndex === 0}
          >
            ← Previous
          </button>
          <button
            className="nav-btn next"
            onClick={() => {
              const currentText = answerTextRef.current[currentQuestion?.question_id];
              if (currentText && currentText.length > 0) {
                saveAnswerDirect(currentQuestion?.question_id, currentText);
              }
              setCurrentIndex(prev => Math.min(questions.length - 1, prev + 1));
            }}
            disabled={currentIndex === questions.length - 1}
          >
            Next →
          </button>
        </div>
      </div>

      {/* Model Answer Reference */}
      {currentQuestion?.model_answer && (
        <div className="model-answer-reference">
          <details>
            <summary>📖 View Model Answer</summary>
            <div className="model-answer-content">
              <MarkdownRenderer content={currentQuestion.model_answer} />
            </div>
          </details>
        </div>
      )}
    </div>
  );
};