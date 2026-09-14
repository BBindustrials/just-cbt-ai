/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import { useAntiCheat } from '../../hooks/useAntiCheat';
import { MarkdownRenderer } from '../../components/common/MarkdownRenderer';
import { MathToolkit } from '../../components/common/MathToolkit';
import { ScientificCalculator } from '../../components/common/ScientificCalculator';
import './StudentExamPortal.css';

// ============================================================
// PRODUCTION MODE — DevTools blocked, anti-cheat enforced.
// Auto-submit triggers at MAX_VIOLATIONS security violations.
// ============================================================
const MAX_VIOLATIONS = 3;

interface Exam {
  id: string;
  title: string;
  description: string;
  time_limit_minutes: number;
  total_questions: number;
  mcq_count: number;
  theory_count: number;
  grading_mode: 'auto' | 'manual' | 'hybrid';
  shuffle_questions: boolean;
  shuffle_options: boolean;
  exam_window_end: string;
}

interface Question {
  id: string;
  question_id: string;
  question_type: 'MCQ' | 'THEORY';
  marks: number;
  order_index: number;
  question_text: string;
  option_a?: string;
  option_b?: string;
  option_c?: string;
  option_d?: string;
  explanation?: string;
  model_answer?: string;
  difficulty?: string;
  topic?: string;
  correct_answer?: string;
}

interface ExamAssignment {
  id: string;
  exam_id: string;
  student_id: string;
  status: 'assigned' | 'in_progress' | 'submitted' | 'graded' | 'expired';
  started_at: string;
  completed_at: string;
  time_spent_seconds: number;
  cheat_attempts: number;
  cheat_log: any[];
  final_score: number;
}

interface StudentAnswer {
  question_id: string;
  question_type: 'MCQ' | 'THEORY';
  answer: string;
  synced?: boolean;
  updated_at?: string;
}

export const StudentExamPortal = () => {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();

  // ============ STATE ============
  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [assignment, setAssignment] = useState<ExamAssignment | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, StudentAnswer>>({});
  const [markedQuestions, setMarkedQuestions] = useState<Set<string>>(new Set());
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<any>(null);
  const [showMathToolkit, setShowMathToolkit] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [showFullscreenOverlay, setShowFullscreenOverlay] = useState(true);
  const [fullscreenExitBlocked, setFullscreenExitBlocked] = useState(false);
  const [examObscured, setExamObscured] = useState(false);
  const [fullscreenAttempted, setFullscreenAttempted] = useState(false);
  const [examLoadError, setExamLoadError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [saveStatus, setSaveStatus] = useState<
    Record<string, 'saving' | 'saved' | 'error'>
  >({});
  const [fullscreenWarning, setFullscreenWarning] = useState<string | null>(null);
  const [examStarted, setExamStarted] = useState(false);
  const [violationCount, setViolationCount] = useState(0);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [timeUpWarning, setTimeUpWarning] = useState(false);
  const [autoSubmitCountdown, setAutoSubmitCountdown] = useState(0);

  // Anti-Cheat Hook
  const { logCheatEvent, getCheatLog } = useAntiCheat({
    onLock: () => {
      console.log('⚠️ Violation detected');
    },
    autoSubmitOnViolation: false,
    severityThreshold: 'high',
    enableFullscreen: true,
  });

  const startTimeRef = useRef<number>(Date.now());
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dataLoadedRef = useRef(false);
  const isSubmittingRef = useRef(false);
  const timeUpTriggeredRef = useRef(false);
  const fullscreenReentryAttempted = useRef(false);
  const violationCountRef = useRef(0);
  const examSubmittedRef = useRef(false);
  const handleSubmitExamRef = useRef<
    ((forceAutoSubmit?: boolean, autoSubmitReason?: string) => Promise<void>) | null
  >(null);
  const lastFocusLossAtRef = useRef(0);

  // Debounce refs
  const saveTimeoutRef = useRef<Record<string, NodeJS.Timeout>>({});
  const pendingSavesRef = useRef<Record<string, string>>({});
  const retryCountRef = useRef<Record<string, number>>({});

  // ============================================
  // SHOW WARNING MESSAGE
  // ============================================

  const showWarning = useCallback((message: string) => {
    setWarningMessage(message);
    setTimeout(() => {
      setWarningMessage((prev) => (prev === message ? null : prev));
    }, 4000);
  }, []);

  // ============================================
  // SECURITY VIOLATION HANDLER
  // ============================================

  const recordViolation = useCallback(
    (type: string, message: string, metadata: Record<string, any> = {}) => {
      if (!examStarted || examSubmittedRef.current || isSubmittingRef.current) return;

      const nextCount = violationCountRef.current + 1;
      violationCountRef.current = nextCount;
      setViolationCount(nextCount);

      try {
        logCheatEvent(type, {
          timestamp: new Date().toISOString(),
          violation_number: nextCount,
          ...metadata,
        });
      } catch (err) {
        console.error('❌ logCheatEvent failed:', err);
      }

      console.warn(`🚨 Security violation ${nextCount}/${MAX_VIOLATIONS}: ${type}`);

      if (nextCount >= MAX_VIOLATIONS) {
        showWarning(
          `🚨 ${MAX_VIOLATIONS} security violations reached. Submitting your exam...`
        );
        setFullscreenWarning(
          `🚨 ${MAX_VIOLATIONS} security violations detected. Your exam is being submitted.`
        );

        const fn = handleSubmitExamRef.current;
        if (fn) {
          fn(
            true,
            `${MAX_VIOLATIONS} security violations reached (${nextCount}/${MAX_VIOLATIONS})`
          ).catch((err) => {
            console.error('❌ Auto-submit threw:', err);
          });
        } else {
          console.error('❌ handleSubmitExamRef.current is null — cannot auto-submit');
        }
        return;
      }

      // Show how many violations remain
      const remaining = MAX_VIOLATIONS - nextCount;
      showWarning(
        `${message} (${remaining} violation${remaining === 1 ? '' : 's'} remaining)`
      );
    },
    [examStarted, logCheatEvent, showWarning]
  );

  // ============================================
  // AUTO-SUBMIT FUNCTION
  // ============================================

  const autoSubmitExam = useCallback(async (reason: string) => {
    if (isSubmittingRef.current || examSubmittedRef.current) return;
    await handleSubmitExamRef.current?.(true, reason);
  }, []);

  // ============================================
  // ONLINE / OFFLINE HANDLING
  // ============================================

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      console.log('🌐 Online');
    };
    const handleOffline = () => {
      setIsOnline(false);
      console.log('📴 Offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // ============================================
  // FULLSCREEN SECURITY
  // ============================================

  const enterFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        setShowFullscreenOverlay(false);
        setFullscreenExitBlocked(false);
        setExamObscured(false);
        setFullscreenWarning(null);
        setFullscreenAttempted(true);
        return true;
      }

      const element = document.documentElement;
      if (!element.requestFullscreen) {
        console.warn('Fullscreen API is not supported by this browser.');
        return false;
      }

      await element.requestFullscreen();

      if (screen.orientation) {
        await screen.orientation.lock('portrait').catch(() => {});
      }

      setShowFullscreenOverlay(false);
      setFullscreenExitBlocked(false);
      setExamObscured(false);
      setFullscreenAttempted(true);
      setFullscreenWarning(null);
      fullscreenReentryAttempted.current = false;

      console.log('✅ Fullscreen activated');
      return true;
    } catch (error) {
      console.warn('Fullscreen request failed:', error);
      setExamObscured(true);
      return false;
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!document.fullscreenElement;

      if (isCurrentlyFullscreen) {
        fullscreenReentryAttempted.current = false;
        setFullscreenExitBlocked(false);
        setExamObscured(false);
        setFullscreenWarning(null);
        return;
      }

      if (examStarted && !examSubmittedRef.current && !isSubmittingRef.current) {
        setExamObscured(true);
        setFullscreenExitBlocked(true);

        if (!fullscreenReentryAttempted.current) {
          fullscreenReentryAttempted.current = true;
          recordViolation(
            'fullscreen_exit',
            '⚠️ Fullscreen exited.'
          );
        }
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [examStarted, recordViolation]);

  // ============================================
  // KEYBOARD SHORTCUT PREVENTION (Production)
  // ============================================

  useEffect(() => {
    const preventShortcuts = (e: KeyboardEvent) => {
      if (!examStarted || examSubmittedRef.current || isSubmittingRef.current) return true;

      const key = e.key.toLowerCase();

      // DevTools — BLOCKED
      if (e.key === 'F12') {
        e.preventDefault();
        e.stopPropagation();
        recordViolation('devtools_attempt', '🔧 DevTools access blocked!');
        return false;
      }

      if (e.ctrlKey && e.shiftKey && (key === 'i' || key === 'j' || key === 'c')) {
        e.preventDefault();
        e.stopPropagation();
        recordViolation('devtools_attempt', '🔧 DevTools access blocked!');
        return false;
      }

      if (e.ctrlKey && key === 'u') {
        e.preventDefault();
        e.stopPropagation();
        recordViolation('devtools_attempt', '🚫 View Source disabled!');
        return false;
      }

      // Screenshot shortcut
      if (e.shiftKey && e.metaKey && key === 's') {
        e.preventDefault();
        e.stopPropagation();
        recordViolation('screenshot_attempt', '📸 Screenshot shortcut detected!');
        return false;
      }

      if (e.key === 'PrintScreen') {
        e.preventDefault();
        e.stopPropagation();
        recordViolation('screenshot_attempt', '📸 Screenshot attempt detected!');
        return false;
      }

      // ESC while in fullscreen
      if (e.key === 'Escape' && document.fullscreenElement) {
        e.preventDefault();
        e.stopPropagation();
        showWarning('⛔ ESC key disabled during exam!');
        return false;
      }

      // Copy
      if (e.ctrlKey && key === 'c') {
        e.preventDefault();
        e.stopPropagation();
        recordViolation('copy_attempt', '🚫 Copy disabled during exam!');
        return false;
      }

      // Paste
      if (e.ctrlKey && key === 'v') {
        e.preventDefault();
        e.stopPropagation();
        recordViolation('paste_attempt', '🚫 Paste disabled during exam!');
        return false;
      }

      // Alt+Tab
      if (e.altKey && e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        recordViolation('tab_switch_attempt', '🔄 Tab switching is not allowed!');
        return false;
      }

      // Ctrl+Tab
      if (e.ctrlKey && e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        recordViolation('tab_switch_attempt', '🔄 Tab switching is not allowed!');
        return false;
      }

      // Meta / Windows
      if (e.key === 'Meta' || e.key === 'Windows') {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Alt+F4
      if (e.altKey && e.key === 'F4') {
        e.preventDefault();
        e.stopPropagation();
        recordViolation('window_close_attempt', '🚪 Cannot close the exam window!');
        return false;
      }

      return true;
    };

    const preventContextMenu = (e: MouseEvent) => {
      if (!examStarted || examSubmittedRef.current || isSubmittingRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      recordViolation('context_menu', '🚫 Right-click disabled during exam!');
    };

    document.addEventListener('keydown', preventShortcuts, true);
    document.addEventListener('contextmenu', preventContextMenu, true);

    return () => {
      document.removeEventListener('keydown', preventShortcuts, true);
      document.removeEventListener('contextmenu', preventContextMenu, true);
    };
  }, [examStarted, recordViolation, showWarning]);

  // ============================================
  // VISIBILITY CHANGE
  // ============================================

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!examStarted || examSubmittedRef.current || isSubmittingRef.current) return;

      if (document.hidden) {
        setExamObscured(true);

        const now = Date.now();
        if (now - lastFocusLossAtRef.current < 1000) return;
        lastFocusLossAtRef.current = now;

        recordViolation(
          'tab_switch',
          '⚠️ Exam window became hidden.'
        );
      } else if (document.fullscreenElement && !fullscreenExitBlocked) {
        setExamObscured(false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [examStarted, fullscreenExitBlocked, recordViolation]);

  // ============================================
  // BLUR / FOCUS
  // ============================================

  useEffect(() => {
    const handleBlur = () => {
      if (!examStarted || examSubmittedRef.current || isSubmittingRef.current) return;

      setExamObscured(true);

      const now = Date.now();
      if (now - lastFocusLossAtRef.current < 1000) return;
      lastFocusLossAtRef.current = now;

      recordViolation('window_blur', '⚠️ Window focus lost.');
    };

    const handleFocus = () => {
      if (!examStarted || examSubmittedRef.current || isSubmittingRef.current) return;

      if (!document.fullscreenElement) {
        setExamObscured(true);
        setFullscreenExitBlocked(true);
        setFullscreenWarning(
          '🔒 Fullscreen is required to continue. Click the button below to return to fullscreen.'
        );
      } else if (!fullscreenExitBlocked) {
        setExamObscured(false);
      }
    };

    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
    };
  }, [examStarted, fullscreenExitBlocked, recordViolation]);

  // ============================================
  // AI GRADING
  // ============================================

  const gradeTheoryQuestionAI = useCallback(
    async (question: Question, studentAnswer: string): Promise<any> => {
      try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${import.meta.env.VITE_OPENROUTER_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'google/gemini-2.5-flash',
            messages: [
              {
                role: 'system',
                content: `You are an expert examiner for Nigerian university exams. 
                       Grade the student's answer against the model answer.
                       Be fair, consistent, and provide constructive feedback.
                       
                       Always return valid JSON with this exact structure:
                       {
                         "totalScore": number,
                         "overallFeedback": "string",
                         "breakdown": [
                           {"criteria": "string", "score": number, "maxScore": number}
                         ],
                         "confidence": number,
                         "suggestions": "string"
                       }
                       
                       Keep the totalScore within the max marks (${question.marks || 5}).
                       Confidence should be between 0 and 1.`,
              },
              {
                role: 'user',
                content: `
                Question: ${question.question_text}
                Model Answer: ${question.model_answer || 'Not provided'}
                Student Answer: ${studentAnswer}
                Maximum Marks: ${question.marks || 5}
                
                Grade the answer and return JSON.
              `,
              },
            ],
            temperature: 0.3,
            max_tokens: 1500,
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error('❌ OpenRouter API error:', response.status, errorText);
          throw new Error(`API error: ${response.status}`);
        }

        const result = await response.json();
        const content = result.choices?.[0]?.message?.content;
        if (!content) {
          throw new Error('No content in AI response');
        }

        let parsedContent;
        try {
          let cleanedContent = content;
          if (content.includes('```json')) {
            cleanedContent = content
              .replace(/```json/g, '')
              .replace(/```/g, '')
              .trim();
          }
          const jsonMatch = cleanedContent.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            parsedContent = JSON.parse(jsonMatch[0]);
          } else {
            parsedContent = JSON.parse(cleanedContent);
          }
        } catch (parseError) {
          console.error('❌ Failed to parse AI response:', content);
          return {
            totalScore: Math.floor((question.marks || 5) * 0.5),
            overallFeedback:
              'Unable to parse AI response. Please contact your teacher for review.',
            breakdown: [
              {
                criteria: 'General',
                score: Math.floor((question.marks || 5) * 0.5),
                maxScore: question.marks || 5,
              },
            ],
            confidence: 0.3,
            suggestions: 'Please review your answer with your teacher.',
          };
        }

        parsedContent.totalScore = Math.min(
          Math.max(parsedContent.totalScore || 0, 0),
          question.marks || 5
        );
        parsedContent.confidence = Math.min(
          Math.max(parsedContent.confidence || 0.7, 0),
          1
        );

        return parsedContent;
      } catch (error) {
        console.error('❌ AI grading error:', error);
        return {
          totalScore: Math.floor((question.marks || 5) * 0.5),
          overallFeedback:
            'AI grading encountered an error. Your teacher will review this answer.',
          breakdown: [
            {
              criteria: 'General',
              score: Math.floor((question.marks || 5) * 0.5),
              maxScore: question.marks || 5,
            },
          ],
          confidence: 0.3,
          suggestions: 'Please review your answer with your teacher.',
        };
      }
    },
    []
  );

  // ============================================
  // SAVE RESPONSE WITH GRADE
  // ============================================

  const saveResponseWithGrade = async (
    assignmentId: string,
    questionId: string,
    answer: string,
    grade: any
  ) => {
    try {
      const { data: existing, error: checkError } = await supabase
        .from('responses')
        .select('id')
        .eq('exam_assignment_id', assignmentId)
        .eq('question_id', questionId)
        .maybeSingle();

      if (checkError && checkError.code !== 'PGRST116') {
        throw checkError;
      }

      if (existing) {
        const { error } = await supabase
          .from('responses')
          .update({
            answer: answer,
            marks_awarded: grade.totalScore,
            grading_feedback: grade.overallFeedback,
            ai_confidence: grade.confidence,
            ai_feedback: grade.overallFeedback,
            ai_suggestions: grade.suggestions || '',
            grading_details: grade,
            graded_at: new Date().toISOString(),
            grading_status: 'ai_graded',
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id);

        if (error) throw error;
      } else {
        const { error } = await supabase.from('responses').insert({
          exam_assignment_id: assignmentId,
          question_id: questionId,
          question_type: 'THEORY',
          answer: answer,
          marks_awarded: grade.totalScore,
          grading_feedback: grade.overallFeedback,
          ai_confidence: grade.confidence,
          ai_feedback: grade.overallFeedback,
          ai_suggestions: grade.suggestions || '',
          grading_details: grade,
          graded_at: new Date().toISOString(),
          grading_status: 'ai_graded',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });

        if (error) throw error;
      }
    } catch (error) {
      console.error('Error saving graded response:', error);
      throw error;
    }
  };

  // ============================================
  // EXAM SUBMISSION
  // ============================================

  const handleSubmitExam = useCallback(
    async (forceAutoSubmit = false, autoSubmitReason = '') => {
      if (isSubmittingRef.current) return;
      if (!assignment?.id || examSubmittedRef.current) return;

      const currentViolationCount = violationCountRef.current;
      const isAutoSubmit =
        forceAutoSubmit ||
        timeUpTriggeredRef.current ||
        currentViolationCount >= MAX_VIOLATIONS;

      if (!isAutoSubmit) {
        const confirmSubmit = window.confirm(
          'Are you sure you want to submit the exam? You cannot change your answers after submission.'
        );
        if (!confirmSubmit) return;
      }

      isSubmittingRef.current = true;
      setLoading(true);

      try {
        const timeSpent = Math.floor((Date.now() - startTimeRef.current) / 1000);
        const cheatLog = getCheatLog();

        // Grade MCQ Questions
        let mcqScore = 0;
        let totalMcqMarks = 0;
        const mcqQuestions = questions.filter((q) => q.question_type === 'MCQ');

        for (const q of mcqQuestions) {
          const studentAnswer = answers[q.question_id]?.answer;
          if (studentAnswer) {
            totalMcqMarks += q.marks || 1;
            const correctAnswer = (q as any).correct_answer;
            if (correctAnswer && studentAnswer === correctAnswer) {
              mcqScore += q.marks || 1;
            }
          }
        }

        // Grade Theory Questions with AI
        const theoryQuestions = questions.filter((q) => q.question_type === 'THEORY');
        let totalTheoryMarks = 0;
        let theoryGradingResults: any[] = [];

        for (const q of theoryQuestions) {
          const studentAnswer = answers[q.question_id]?.answer || '';
          totalTheoryMarks += q.marks || 5;

          if (studentAnswer && studentAnswer.trim().length > 0) {
            try {
              const result = await gradeTheoryQuestionAI(q, studentAnswer);
              theoryGradingResults.push({
                question_id: q.question_id,
                marks_awarded: result.totalScore,
                grading_feedback: result.overallFeedback,
                confidence: result.confidence,
                student_answer: studentAnswer,
                question_text: q.question_text,
                model_answer: q.model_answer,
                max_marks: q.marks || 5,
                suggestions: result.suggestions || '',
                breakdown: result.breakdown || [],
              });

              await saveResponseWithGrade(
                assignment.id,
                q.question_id,
                studentAnswer,
                result
              );
            } catch (error) {
              console.error('AI grading failed for question:', q.question_id, error);
              theoryGradingResults.push({
                question_id: q.question_id,
                marks_awarded: null,
                grading_feedback:
                  'Pending teacher review - AI grading encountered an error',
                confidence: 0,
                student_answer: studentAnswer,
                question_text: q.question_text,
                model_answer: q.model_answer,
                max_marks: q.marks || 5,
                needs_review: true,
              });
            }
          } else {
            theoryGradingResults.push({
              question_id: q.question_id,
              marks_awarded: 0,
              grading_feedback: 'No answer submitted',
              confidence: 0,
              student_answer: '',
              question_text: q.question_text,
              max_marks: q.marks || 5,
              needs_review: true,
            });
          }
        }

        const aiTheoryScore = theoryGradingResults.reduce(
          (sum, r) => sum + (r.marks_awarded || 0),
          0
        );
        const totalScore = mcqScore + aiTheoryScore;
        const totalPossible = totalMcqMarks + totalTheoryMarks;
        const finalScore = totalScore;

        const percentage =
          totalPossible > 0 ? Math.round((totalScore / totalPossible) * 100) : 0;

        const allSuggestions = theoryGradingResults
          .filter((r) => r.suggestions)
          .map((r) => r.suggestions)
          .filter((s) => s && s.length > 0);

        const updateData: any = {
          status: 'submitted',
          completed_at: new Date().toISOString(),
          time_spent_seconds: timeSpent,
          cheat_attempts: currentViolationCount,
          cheat_log: cheatLog,
          final_score: percentage,
          grading_status: 'ai_graded',
          question_feedback: theoryGradingResults,
          improvement_suggestions: allSuggestions.join('\n\n'),
        };

        const { error: updateError } = await supabase
          .from('exam_assignments')
          .update(updateData)
          .eq('id', assignment.id);

        if (updateError) {
          console.error('❌ Update error:', updateError);
          throw new Error('Failed to update assignment: ' + updateError.message);
        }

        examSubmittedRef.current = true;
        setExamSubmitted(true);
        setSubmissionResult({
          message: '✅ Your exam has been submitted and graded!',
          secondaryMessage: `📝 You scored ${finalScore}/${totalPossible} (${percentage}%)`,
          cta: 'Continue preparing for your next exam with BB EDTECH AI.',
          ctaLink: 'https://bbedtech.vercel.app/',
          questions_answered: Object.keys(answers).length,
          total_questions: questions.length,
          mcq_score: mcqScore,
          total_mcq_marks: totalMcqMarks,
          theory_score: aiTheoryScore,
          total_theory_marks: totalTheoryMarks,
          score: finalScore,
          total_possible: totalPossible,
          percentage: percentage,
          needs_teacher_review: theoryQuestions.some(
            (q) => !answers[q.question_id]?.answer
          ),
          theory_grading_results: theoryGradingResults,
          violation_count: currentViolationCount,
          grading_status: 'ai_graded',
          pending_approval: true,
          auto_submitted: isAutoSubmit,
          auto_submit_reason: timeUpTriggeredRef.current
            ? 'Time expired'
            : autoSubmitReason ||
              `${currentViolationCount} violations detected`,
        });

        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }

        setTimeout(() => {
          navigate('/exam/dashboard');
        }, 10000);
      } catch (error: any) {
        console.error('❌ Error submitting exam:', error);
        alert('Failed to submit exam. Please try again.\n\n' + error.message);
      } finally {
        setLoading(false);
        isSubmittingRef.current = false;
      }
    },
    [
      assignment?.id,
      examSubmitted,
      questions,
      answers,
      navigate,
      getCheatLog,
      gradeTheoryQuestionAI,
    ]
  );

  useEffect(() => {
    handleSubmitExamRef.current = handleSubmitExam;
  }, [handleSubmitExam]);

  // ============================================
  // LOAD SAVED ANSWERS
  // ============================================

  const loadSavedAnswers = async (assignmentId: string) => {
    try {
      const { data: responseData, error } = await supabase
        .from('responses')
        .select('question_id, question_type, answer')
        .eq('exam_assignment_id', assignmentId);

      if (error) {
        console.error('❌ Error loading responses:', error);
        return;
      }

      const answerMap: Record<string, StudentAnswer> = {};

      if (responseData) {
        responseData.forEach((r: any) => {
          const answerText = r.answer || '';
          answerMap[r.question_id] = {
            question_id: r.question_id,
            question_type: r.question_type,
            answer: answerText,
            synced: true,
          };
        });
      }

      setAnswers(answerMap);
    } catch (error) {
      console.error('Error loading answers:', error);
    }
  };

  // ============================================
  // LOAD QUESTIONS
  // ============================================

  const loadQuestions = useCallback(
    async (examIdParam: string): Promise<Question[]> => {
      try {
        try {
          const { data: rpcData, error: rpcError } = await supabase.rpc(
            'get_exam_questions_with_details',
            {
              exam_id_param: examIdParam,
            }
          );

          if (!rpcError && rpcData && rpcData.length > 0) {
            return rpcData;
          }
        } catch (rpcErr) {
          console.warn('⚠️ RPC failed, using fallback:', rpcErr);
        }

        const { data: examQuestions, error: eqError } = await supabase
          .from('exam_questions')
          .select('*')
          .eq('exam_id', examIdParam)
          .order('order_index', { ascending: true });

        if (eqError) {
          console.warn('⚠️ Exam questions query failed:', eqError.message);
          return [];
        }

        if (!examQuestions || examQuestions.length === 0) {
          return [];
        }

        const mcqIds = examQuestions
          .filter((q) => q.question_type === 'MCQ')
          .map((q) => q.question_id);
        const theoryIds = examQuestions
          .filter((q) => q.question_type === 'THEORY')
          .map((q) => q.question_id);

        let mcqQuestions: any[] = [];
        let theoryQuestions: any[] = [];

        if (mcqIds.length > 0) {
          const { data: mcqData } = await supabase
            .from('mcq_questions')
            .select('*')
            .in('id', mcqIds);
          if (mcqData) mcqQuestions = mcqData;
        }

        if (theoryIds.length > 0) {
          const { data: theoryData } = await supabase
            .from('theory_questions')
            .select('*')
            .in('id', theoryIds);
          if (theoryData) theoryQuestions = theoryData;
        }

        const questionMap = new Map();
        mcqQuestions.forEach((q) =>
          questionMap.set(q.id, { ...q, question_type: 'MCQ' })
        );
        theoryQuestions.forEach((q) =>
          questionMap.set(q.id, { ...q, question_type: 'THEORY' })
        );

        const mappedQuestions = examQuestions
          .map((eq) => {
            const q = questionMap.get(eq.question_id);
            if (q) {
              return {
                ...q,
                marks: eq.marks || (eq.question_type === 'THEORY' ? 5 : 1),
                order_index: eq.order_index || 0,
                question_id: eq.question_id,
                id: eq.id,
                question_type: eq.question_type,
              };
            }
            return null;
          })
          .filter(Boolean) as Question[];

        return mappedQuestions;
      } catch (error) {
        console.error('❌ Error loading questions:', error);
        return [];
      }
    },
    []
  );

  // ============================================
  // HELPERS
  // ============================================

  const shuffleArray = (array: any[]) => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  };

  const formatTime = (minutes: number) => {
    const totalSeconds = Math.floor(minutes * 60);
    const hours = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    if (hours > 0) {
      return `${hours}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(
        2,
        '0'
      )}s`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const getQuestionStatus = (questionId: string) => {
    if (answers[questionId]?.answer) return 'answered';
    if (markedQuestions.has(questionId)) return 'marked';
    return 'unanswered';
  };

  // ============================================
  // ANSWER HANDLING
  // ============================================

  const performSave = useCallback(
    async (questionId: string, questionType: string, answer: string) => {
      const fullAnswer = answer || '';

      if (!assignment?.id) return;

      setSaveStatus((prev) => ({ ...prev, [questionId]: 'saving' }));

      const updateLocalAnswer = (synced: boolean) => {
        setAnswers((prev) => ({
          ...prev,
          [questionId]: {
            ...prev[questionId],
            answer: fullAnswer,
            synced,
            updated_at: new Date().toISOString(),
          },
        }));
      };

      if (
        questionType === 'THEORY' &&
        isOnline &&
        !assignment.id.startsWith('temp-')
      ) {
        let saved = false;
        try {
          const { error } = await supabase.rpc('save_theory_answer_full', {
            p_assignment_id: assignment.id,
            p_question_id: questionId,
            p_answer: fullAnswer,
          });

          if (!error) {
            saved = true;
          } else {
            console.error('❌ RPC error:', error);
          }
        } catch (rpcErr) {
          console.error('❌ RPC threw:', rpcErr);
        }

        if (!saved) {
          try {
            const { data: existing, error: checkError } = await supabase
              .from('responses')
              .select('id')
              .eq('exam_assignment_id', assignment.id)
              .eq('question_id', questionId)
              .maybeSingle();

            if (checkError && checkError.code !== 'PGRST116') {
              throw checkError;
            }

            const saveData = {
              answer: fullAnswer,
              question_type: 'THEORY',
              updated_at: new Date().toISOString(),
            };

            if (existing) {
              const { error: updErr } = await supabase
                .from('responses')
                .update(saveData)
                .eq('id', existing.id);
              if (updErr) throw updErr;
            } else {
              const { error: insErr } = await supabase.from('responses').insert({
                ...saveData,
                exam_assignment_id: assignment.id,
                question_id: questionId,
                created_at: new Date().toISOString(),
              });
              if (insErr) throw insErr;
            }
            saved = true;
          } catch (fallbackErr) {
            console.error('❌ Direct upsert also failed:', fallbackErr);
          }
        }

        if (saved) {
          setSaveStatus((prev) => ({ ...prev, [questionId]: 'saved' }));
          updateLocalAnswer(true);
          retryCountRef.current[questionId] = 0;
        } else {
          setSaveStatus((prev) => ({ ...prev, [questionId]: 'error' }));
          updateLocalAnswer(false);
        }
      } else if (isOnline && !assignment.id.startsWith('temp-')) {
        try {
          const { data: existing, error: checkError } = await supabase
            .from('responses')
            .select('id')
            .eq('exam_assignment_id', assignment.id)
            .eq('question_id', questionId)
            .maybeSingle();

          if (checkError && checkError.code !== 'PGRST116') {
            throw checkError;
          }

          const saveData = {
            answer: fullAnswer,
            question_type: questionType,
            updated_at: new Date().toISOString(),
          };

          if (existing) {
            const { error } = await supabase
              .from('responses')
              .update(saveData)
              .eq('id', existing.id);
            if (error) throw error;
          } else {
            const { error } = await supabase.from('responses').insert({
              ...saveData,
              exam_assignment_id: assignment.id,
              question_id: questionId,
              created_at: new Date().toISOString(),
            });
            if (error) throw error;
          }

          setSaveStatus((prev) => ({ ...prev, [questionId]: 'saved' }));
          updateLocalAnswer(true);
          retryCountRef.current[questionId] = 0;
        } catch (error: any) {
          console.error('❌ Save error:', error);
          setSaveStatus((prev) => ({ ...prev, [questionId]: 'error' }));
        }
      } else {
        setSaveStatus((prev) => ({ ...prev, [questionId]: 'saved' }));
        updateLocalAnswer(false);
      }
    },
    [assignment?.id, isOnline]
  );

  const debouncedSave = useCallback(
    (questionId: string, questionType: 'MCQ' | 'THEORY', answer: string) => {
      const fullAnswer = answer || '';

      if (saveTimeoutRef.current[questionId]) {
        clearTimeout(saveTimeoutRef.current[questionId]);
      }

      pendingSavesRef.current[questionId] = fullAnswer;

      setAnswers((prev) => ({
        ...prev,
        [questionId]: {
          question_id: questionId,
          question_type: questionType,
          answer: fullAnswer,
          synced: false,
          updated_at: new Date().toISOString(),
        },
      }));

      saveTimeoutRef.current[questionId] = setTimeout(() => {
        const latestAnswer = pendingSavesRef.current[questionId] ?? fullAnswer;
        performSave(questionId, questionType, latestAnswer);
        delete pendingSavesRef.current[questionId];
      }, 1500);
    },
    [performSave]
  );

  const handleMCQAnswer = (questionId: string, answer: string) => {
    debouncedSave(questionId, 'MCQ', answer);
  };

  const handleTheoryAnswer = (questionId: string, answer: string) => {
    debouncedSave(questionId, 'THEORY', answer);
  };

  const toggleMarkQuestion = (questionId: string) => {
    setMarkedQuestions((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(questionId)) {
        newSet.delete(questionId);
      } else {
        newSet.add(questionId);
      }
      return newSet;
    });
  };

  // ============================================
  // EXAM DATA LOADING
  // ============================================

  const loadExamData = useCallback(async () => {
    if (!examId || dataLoadedRef.current) return;

    // Claim the load immediately so concurrent StrictMode mounts bail out.
    dataLoadedRef.current = true;

    setLoading(true);
    setExamLoadError(null);

    try {
      const { data: examData, error: examError } = await supabase
        .from('exams')
        .select('*')
        .eq('id', examId)
        .single();

      if (examError) {
        throw new Error('Exam not found or you do not have access.');
      }

      setExam(examData);

      let questionsData = await loadQuestions(examId);

      if (!questionsData || questionsData.length === 0) {
        questionsData = [
          {
            id: 'placeholder-1',
            question_id: 'placeholder-1',
            question_type: 'THEORY' as const,
            marks: 1,
            order_index: 0,
            question_text:
              'No questions were found for this exam. Please contact your teacher.',
            model_answer: 'N/A',
          },
        ];
        setExamLoadError('⚠️ No questions found. Please contact your teacher.');
      }

      let shuffledQuestions = questionsData;
      if (examData.shuffle_questions && shuffledQuestions.length > 1) {
        shuffledQuestions = shuffleArray(questionsData);
      }

      setQuestions(shuffledQuestions);

      const { data: userData } = await supabase.auth.getUser();
      const userId = userData?.user?.id;

      if (!userId) {
        throw new Error('User not authenticated');
      }

      const { data: assignmentData } = await supabase
        .from('exam_assignments')
        .select('*')
        .eq('exam_id', examId)
        .eq('student_id', userId)
        .maybeSingle();

      if (assignmentData) {
        if (
          assignmentData.status === 'submitted' ||
          assignmentData.status === 'graded'
        ) {
          setExamSubmitted(true);
          setLoading(false);
          return;
        }
        setAssignment(assignmentData);
      } else {
        const { data: newAssignment, error: createError } = await supabase
          .from('exam_assignments')
          .insert({
            exam_id: examId,
            student_id: userId,
            status: 'in_progress',
            started_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (createError) {
          console.warn('⚠️ Could not create assignment:', createError);
          setAssignment({
            id: 'temp-' + Date.now(),
            exam_id: examId,
            student_id: userId,
            status: 'in_progress',
            started_at: new Date().toISOString(),
            completed_at: '',
            time_spent_seconds: 0,
            cheat_attempts: 0,
            cheat_log: [],
            final_score: 0,
          });
        } else {
          setAssignment(newAssignment);
        }
      }

      setExamStarted(true);
      startTimeRef.current = Date.now();

      const startTime = new Date(assignmentData?.started_at || new Date()).getTime();
      const elapsed = (Date.now() - startTime) / 1000 / 60;
      const remaining = (examData.time_limit_minutes || 60) - elapsed;
      setTimeRemaining(Math.max(0, remaining));

      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = setInterval(() => {
        setTimeRemaining((prev) => {
          const newTime = prev - 0.0167;

          if (newTime <= 0 && !timeUpTriggeredRef.current && !examSubmitted) {
            timeUpTriggeredRef.current = true;
            setTimeUpWarning(true);
            setFullscreenWarning('⏰ Time is up! Auto-submitting in 5 seconds...');
            showWarning('⏰ Time is up! Auto-submitting...');

            let countdown = 5;
            setAutoSubmitCountdown(countdown);

            const countdownInterval = setInterval(() => {
              countdown--;
              setAutoSubmitCountdown(countdown);
              setFullscreenWarning(
                `⏰ Time is up! Auto-submitting in ${countdown} seconds...`
              );

              if (countdown <= 0) {
                clearInterval(countdownInterval);
                autoSubmitExam('Time expired');
              }
            }, 1000);

            return 0;
          }
          return Math.max(0, newTime);
        });
      }, 1000);

      if (assignmentData?.id) {
        await loadSavedAnswers(assignmentData.id);
      }

      logCheatEvent('exam_started', {
        exam_id: examId,
        exam_title: examData.title,
        total_questions: shuffledQuestions.length,
      });
    } catch (error: any) {
      console.error('❌ Error loading exam:', error);
      setExamLoadError(error.message || 'Failed to load exam. Please try again.');
      // Allow retry on failure
      dataLoadedRef.current = false;
    } finally {
      setLoading(false);
    }
  }, [examId, navigate, logCheatEvent, loadQuestions, autoSubmitExam, showWarning]);

  // ============================================
  // HANDLE START EXAM
  // ============================================

  const handleStartExam = useCallback(async () => {
    const success = await enterFullscreen();
    if (success) {
      await loadExamData();
    } else {
      setShowFullscreenOverlay(true);
    }
  }, [enterFullscreen, loadExamData]);

  // ============================================
  // EFFECTS
  // ============================================

  useEffect(() => {
    setShowFullscreenOverlay(true);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      Object.values(saveTimeoutRef.current).forEach((timeout) =>
        clearTimeout(timeout)
      );
    };
  }, []);

  useEffect(() => {
    if (fullscreenAttempted && !dataLoadedRef.current) {
      loadExamData();
    }
  }, [fullscreenAttempted, loadExamData]);

  // ============================================
  // RENDER
  // ============================================

  if (showFullscreenOverlay && !examStarted && !examSubmitted) {
    return (
      <div className="fullscreen-overlay strict">
        <div className="fullscreen-content">
          <div className="fullscreen-icon">🖥️</div>
          <h3>Fullscreen Required</h3>
          <p>Please enter fullscreen mode to continue with your exam.</p>
          <p className="fullscreen-note">
            ⚠️ This is required to prevent cheating and ensure a secure exam
            environment.
          </p>
          <p className="fullscreen-note warning">
            ⚠️ {violationCount}/{MAX_VIOLATIONS} violations - Auto-submit at{' '}
            {MAX_VIOLATIONS} violations
          </p>
          {!isOnline && (
            <p className="fullscreen-note offline">
              📴 You are currently offline. Your answers will be saved locally and
              synced when you reconnect.
            </p>
          )}
          {fullscreenWarning && (
            <p className="fullscreen-warning-text">{fullscreenWarning}</p>
          )}
          {warningMessage && <p className="warning-text">{warningMessage}</p>}
          <button className="btn-fullscreen" onClick={handleStartExam}>
            🚀 Enter Fullscreen & Start Exam
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="exam-loading">
        <div className="spinner"></div>
        <p>Loading exam...</p>
      </div>
    );
  }

  if (examLoadError && questions.length === 0) {
    return (
      <div className="exam-error">
        <h2>❌ Error Loading Exam</h2>
        <p>{examLoadError}</p>
        <button onClick={() => navigate('/exam/dashboard')} className="btn-primary">
          Return to Dashboard
        </button>
      </div>
    );
  }

  if (examSubmitted) {
    return (
      <div className="exam-submitted">
        <div className="submitted-content">
          <div className="success-icon">✅</div>
          <h2>Exam Submitted!</h2>
          <p>{submissionResult?.message}</p>
          {submissionResult?.auto_submitted && (
            <div className="auto-submit-banner">
              <span className="auto-icon">🤖</span>
              <p>Auto-submitted: {submissionResult?.auto_submit_reason}</p>
            </div>
          )}
          <p className="submitted-secondary">
            📝 You scored{' '}
            <strong>
              {submissionResult?.score}/{submissionResult?.total_possible}
            </strong>{' '}
            ({submissionResult?.percentage}%)
          </p>
          {submissionResult?.pending_approval && (
            <div className="pending-approval-banner">
              <span className="clock-icon">⏳</span>
              <p>
                Your results are pending teacher approval. You'll be notified when
                they're available.
              </p>
            </div>
          )}
          <div className="submitted-stats">
            <span>
              Answered: {submissionResult?.questions_answered}/
              {submissionResult?.total_questions}
            </span>
            {submissionResult?.mcq_score !== undefined && (
              <span>
                MCQ: {submissionResult.mcq_score}/
                {submissionResult.total_mcq_marks}
              </span>
            )}
            {submissionResult?.theory_score !== undefined && (
              <span>
                Theory: {submissionResult.theory_score}/
                {submissionResult.total_theory_marks}
              </span>
            )}
            {submissionResult?.violation_count !== undefined && (
              <span className="violation-badge">
                ⚠️ Violations: {submissionResult.violation_count}
              </span>
            )}
          </div>
          {submissionResult?.theory_grading_results && (
            <div className="theory-grading-summary">
              <h4>📝 Theory Question Breakdown</h4>
              {submissionResult.theory_grading_results.map(
                (result: any, idx: number) => (
                  <div key={idx} className="theory-grade-item">
                    <span>
                      Q{idx + 1}:{' '}
                      {result.marks_awarded !== null
                        ? `${result.marks_awarded}/${result.max_marks}`
                        : 'Pending Review'}
                    </span>
                    <span className="theory-feedback-preview">
                      {result.grading_feedback?.substring(0, 60)}...
                    </span>
                  </div>
                )
              )}
            </div>
          )}
          <div className="submitted-cta">
            <p>{submissionResult?.cta}</p>
            <a
              href={submissionResult?.ctaLink}
              target="_blank"
              rel="noopener noreferrer"
              className="cta-link"
            >
              🧠 Visit BB EDTECH AI →
            </a>
          </div>
          <p className="redirect-message">
            You will be redirected to the dashboard...
          </p>
        </div>
      </div>
    );
  }

  if (!exam || questions.length === 0) {
    return (
      <div className="exam-error">
        <h2>❌ Exam Not Found</h2>
        <p>The exam you're looking for doesn't exist or has been closed.</p>
        <button onClick={() => navigate('/exam/dashboard')} className="btn-primary">
          Return to Dashboard
        </button>
      </div>
    );
  }

  const currentQuestion = questions[currentQuestionIndex];
  const progress = ((currentQuestionIndex + 1) / questions.length) * 100;
  const answeredCount = Object.keys(answers).filter(
    (key) => answers[key]?.answer
  ).length;
  const markedCount = markedQuestions.size;

  return (
    <div className="exam-container prevent-copy" ref={containerRef}>
      {/* SECURITY OVERLAY */}
      {(fullscreenExitBlocked || examObscured) && !examSubmitted && (
        <div
          className="exam-security-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999999,
            background: '#111827',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            textAlign: 'center',
          }}
        >
          <div style={{ maxWidth: '560px', width: '100%' }}>
            <div style={{ fontSize: '56px', marginBottom: '16px' }}>🔒</div>
            <h2 style={{ marginBottom: '12px' }}>Exam Temporarily Blocked</h2>
            <p style={{ marginBottom: '12px', lineHeight: 1.6 }}>
              Your exam is protected and cannot be viewed while the browser window is
              outside fullscreen or has lost focus.
            </p>
            <p style={{ marginBottom: '20px', fontWeight: 700 }}>
              Security violations: {violationCount}/{MAX_VIOLATIONS}
            </p>
            {fullscreenExitBlocked ? (
              <>
                <p style={{ marginBottom: '20px', lineHeight: 1.6 }}>
                  Return to fullscreen to continue your exam. This action requires your
                  confirmation.
                </p>
                <button
                  type="button"
                  className="btn-fullscreen"
                  onClick={async () => {
                    const success = await enterFullscreen();
                    if (!success) {
                      setFullscreenWarning(
                        '⚠️ Fullscreen could not be activated. Please click the button again and allow fullscreen access.'
                      );
                    }
                  }}
                >
                  🖥️ Return to Fullscreen
                </button>
              </>
            ) : (
              <p style={{ lineHeight: 1.6 }}>
                Return to the exam window to continue. Your exam content is currently
                hidden.
              </p>
            )}
            {fullscreenWarning && (
              <p style={{ marginTop: '18px', color: '#fbbf24' }}>
                {fullscreenWarning}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Warning Banner */}
      {warningMessage && <div className="warning-banner">{warningMessage}</div>}

      {/* Violation Warning */}
      {violationCount > 0 && !examSubmitted && (
        <div className="violation-warning-banner">
          ⚠️ Warning: {Math.max(0, MAX_VIOLATIONS - violationCount)} more
          violation(s) will auto-submit your exam!
        </div>
      )}

      {/* Time Up Countdown */}
      {timeUpWarning && autoSubmitCountdown > 0 && (
        <div className="time-up-banner">
          ⏰ Time is up! Auto-submitting in {autoSubmitCountdown} seconds...
        </div>
      )}

      {/* Network Status */}
      <div className="network-status">
        <span className={`status-dot ${isOnline ? 'online' : 'offline'}`}></span>
        <span>{isOnline ? '🟢 Online' : '🔴 Offline'}</span>
      </div>

      {/* Anti-Cheat Status */}
      <div className="anti-cheat-status">
        <span
          className={`status-dot ${violationCount > 0 ? 'warning' : 'active'}`}
        ></span>
        <span>Secure Mode</span>
        {violationCount > 0 && (
          <span className="violation-badge-small">
            ⚠️ {violationCount}/{MAX_VIOLATIONS}
          </span>
        )}
      </div>

      {/* Fullscreen Warning */}
      {fullscreenWarning && (
        <div className="fullscreen-warning">{fullscreenWarning}</div>
      )}

      {/* EXAM HEADER */}
      <div className="exam-header">
        <div className="exam-header-left">
          <h1>{exam.title}</h1>
          <span className="exam-status">In Progress</span>
          {violationCount > 0 && (
            <span className="violation-badge-header">
              ⚠️ {violationCount}/{MAX_VIOLATIONS} violations
            </span>
          )}
        </div>
        <div className="exam-header-right">
          <div className="exam-timer">
            <span className="timer-icon">⏱️</span>
            <span
              className={`timer-text ${timeRemaining < 5 ? 'timer-warning' : ''}`}
            >
              {formatTime(timeRemaining)}
            </span>
          </div>
          <button
            className="btn-submit"
            onClick={() => handleSubmitExam(false, '')}
            disabled={isSubmittingRef.current}
          >
            {isSubmittingRef.current ? 'Submitting...' : 'Submit Exam'}
          </button>
        </div>
      </div>

      {/* EXAM PROGRESS */}
      <div className="exam-progress">
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${progress}%` }}></div>
        </div>
        <div className="progress-stats">
          <span>
            Question {currentQuestionIndex + 1} of {questions.length}
          </span>
          <span className="progress-badges">
            <span className="badge answered">{answeredCount} Answered</span>
            <span className="badge marked">{markedCount} Marked</span>
          </span>
        </div>
      </div>

      {/* MATH TOOLBAR */}
      <div className="math-toolbar">
        <button
          className="math-toolbar-btn"
          onClick={() => setShowMathToolkit(!showMathToolkit)}
          title="Math Symbols"
        >
          ∑
        </button>
        <button
          className="math-toolbar-btn"
          onClick={() => setShowCalculator(!showCalculator)}
          title="Calculator"
        >
          🧮
        </button>
      </div>

      {/* EXAM BODY */}
      <div className="exam-body">
        {/* Question Palette */}
        <div className="question-palette">
          <h4>Question Palette</h4>
          <div className="palette-grid">
            {questions.map((q, idx) => {
              const status = getQuestionStatus(q.question_id);
              return (
                <button
                  key={q.id || q.question_id}
                  className={`palette-btn ${status} ${
                    idx === currentQuestionIndex ? 'active' : ''
                  }`}
                  onClick={() => setCurrentQuestionIndex(idx)}
                  title={`Question ${idx + 1}: ${status}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <div className="palette-legend">
            <span>
              <span className="legend-dot answered"></span> Answered
            </span>
            <span>
              <span className="legend-dot marked"></span> Marked
            </span>
            <span>
              <span className="legend-dot unanswered"></span> Unanswered
            </span>
          </div>
        </div>

        {/* Question Display */}
        <div className="question-container">
          <div className="question-header">
            <div className="question-meta">
              <span className="question-number">
                Question {currentQuestionIndex + 1}
              </span>
              <span className="question-type">{currentQuestion.question_type}</span>
              <span className="question-marks">{currentQuestion.marks} marks</span>
              {currentQuestion.difficulty && (
                <span
                  className={`question-difficulty ${currentQuestion.difficulty.toLowerCase()}`}
                >
                  {currentQuestion.difficulty}
                </span>
              )}
            </div>
            <button
              className={`btn-mark ${
                markedQuestions.has(currentQuestion.question_id) ? 'marked' : ''
              }`}
              onClick={() => toggleMarkQuestion(currentQuestion.question_id)}
            >
              {markedQuestions.has(currentQuestion.question_id)
                ? '⭐ Marked'
                : '☆ Mark for Review'}
            </button>
          </div>

          <div className="question-text">
            <MarkdownRenderer content={currentQuestion.question_text} />
          </div>

          {/* MCQ Options */}
          {currentQuestion.question_type === 'MCQ' && (
            <div className="options-container">
              {['A', 'B', 'C', 'D'].map((letter) => {
                const optionKey = `option_${letter.toLowerCase()}` as keyof Question;
                const optionText = currentQuestion[optionKey];
                if (!optionText) return null;
                const isSelected =
                  answers[currentQuestion.question_id]?.answer === letter;
                return (
                  <div
                    key={letter}
                    className={`option ${isSelected ? 'selected' : ''}`}
                    onClick={() =>
                      handleMCQAnswer(currentQuestion.question_id, letter)
                    }
                  >
                    <span className="option-letter">{letter}.</span>
                    <span className="option-text">
                      <MarkdownRenderer content={String(optionText)} />
                    </span>
                    {isSelected && <span className="option-check">✓</span>}
                  </div>
                );
              })}
            </div>
          )}

          {/* Theory Answer */}
          {currentQuestion.question_type === 'THEORY' && (
            <div className="theory-container">
              <textarea
                className="theory-input"
                value={answers[currentQuestion.question_id]?.answer ?? ''}
                onChange={(e) => {
                  const value = e.target.value;
                  handleTheoryAnswer(currentQuestion.question_id, value);
                }}
                placeholder="Type your answer here..."
                rows={12}
              />
              <div className="theory-hint">
                <span>
                  Characters:{' '}
                  {answers[currentQuestion.question_id]?.answer?.length || 0}
                </span>
                <span>
                  Words:{' '}
                  {answers[currentQuestion.question_id]?.answer
                    ?.split(/\s+/)
                    .filter(Boolean).length || 0}
                </span>
                <span>
                  Lines:{' '}
                  {answers[currentQuestion.question_id]?.answer?.split('\n')
                    .length || 0}
                </span>
                <span>Use Markdown for formatting (**bold**, __italic__, LaTeX)</span>
                {saveStatus[currentQuestion.question_id] === 'saving' && (
                  <span className="sync-status saving">⏳ Saving...</span>
                )}
                {saveStatus[currentQuestion.question_id] === 'saved' && (
                  <span className="sync-status saved">✅ Saved</span>
                )}
                {saveStatus[currentQuestion.question_id] === 'error' && (
                  <span className="sync-status error">❌ Error</span>
                )}
                {!isOnline && (
                  <span className="sync-status offline">📴 Offline</span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* EXAM NAVIGATION */}
      <div className="exam-navigation">
        <button
          className="btn-nav"
          onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
          disabled={currentQuestionIndex === 0}
        >
          ← Previous
        </button>
        <button
          className="btn-nav"
          onClick={() =>
            setCurrentQuestionIndex((prev) =>
              Math.min(questions.length - 1, prev + 1)
            )
          }
          disabled={currentQuestionIndex === questions.length - 1}
        >
          Next →
        </button>
      </div>

      {/* MATH TOOLKIT MODAL */}
      {showMathToolkit && (
        <div
          className="math-toolkit-modal"
          onClick={() => setShowMathToolkit(false)}
        >
          <div
            className="math-toolkit-content"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="math-toolkit-header">
              <h4>📐 Math Symbols</h4>
              <button
                className="close-btn"
                onClick={() => setShowMathToolkit(false)}
              >
                ✕
              </button>
            </div>
            <MathToolkit
              onInsertSymbol={(symbol) => {
                const currentQ = questions[currentQuestionIndex];
                if (currentQ?.question_type === 'THEORY') {
                  const currentAnswer = answers[currentQ.question_id]?.answer || '';
                  handleTheoryAnswer(currentQ.question_id, currentAnswer + symbol);
                }
              }}
              onInsertLatex={(latex) => {
                const currentQ = questions[currentQuestionIndex];
                if (currentQ?.question_type === 'THEORY') {
                  const currentAnswer = answers[currentQ.question_id]?.answer || '';
                  handleTheoryAnswer(currentQ.question_id, currentAnswer + latex);
                }
              }}
            />
          </div>
        </div>
      )}

      {/* CALCULATOR MODAL */}
      {showCalculator && (
        <div className="calculator-modal" onClick={() => setShowCalculator(false)}>
          <div
            className="calculator-content"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="calculator-header">
              <h4>🧮 Scientific Calculator</h4>
              <button
                className="close-btn"
                onClick={() => setShowCalculator(false)}
              >
                ✕
              </button>
            </div>
            <ScientificCalculator />
          </div>
        </div>
      )}
    </div>
  );
};