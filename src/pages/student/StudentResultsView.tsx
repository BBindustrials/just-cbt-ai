/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import { MarkdownRenderer } from '../../components/common/MarkdownRenderer';
import './StudentResultsView.css';

export const StudentResultsView = () => {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (examId) {
      loadResult();
    }
  }, [examId]);

  const loadResult = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setError('Please log in to view results');
        return;
      }

      // Get the approved assignment
      const { data: assignment, error: assignError } = await supabase
        .from('exam_assignments')
        .select(`
          *,
          exams:exam_id (*)
        `)
        .eq('exam_id', examId)
        .eq('student_id', user.id)
        .eq('grading_status', 'approved')
        .single();

      if (assignError) {
        if (assignError.code === 'PGRST116') {
          setError('Your results are not yet available. Please wait for teacher approval.');
        } else {
          throw assignError;
        }
        return;
      }

      // Get responses with feedback
      const { data: responses, error: respError } = await supabase
        .from('responses')
        .select('*')
        .eq('exam_assignment_id', assignment.id);

      if (respError) throw respError;

      // Get question details
      const questionIds = responses?.map((r: any) => r.question_id) || [];
      const { data: mcqQuestions } = await supabase
        .from('mcq_questions')
        .select('id, question_text, option_a, option_b, option_c, option_d, correct_answer, explanation')
        .in('id', questionIds.filter((_, i) => responses?.[i]?.question_type === 'MCQ'));

      const { data: theoryQuestions } = await supabase
        .from('theory_questions')
        .select('id, question_text, model_answer')
        .in('id', questionIds.filter((_, i) => responses?.[i]?.question_type === 'THEORY'));

      // Combine data
      const detailedResponses = responses?.map((response: any) => {
        let questionData;
        if (response.question_type === 'MCQ') {
          questionData = mcqQuestions?.find(q => q.id === response.question_id);
        } else {
          questionData = theoryQuestions?.find(q => q.id === response.question_id);
        }
        return {
          ...response,
          question_text: questionData?.question_text || 'Question not found',
          ...questionData,
        };
      });

      setResult({
        ...assignment,
        responses: detailedResponses,
      });

    } catch (error) {
      console.error('Error loading result:', error);
      setError('Failed to load results. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const getGrade = (score: number) => {
    if (score >= 70) return { letter: 'A', label: 'Excellent', color: '#166534' };
    if (score >= 60) return { letter: 'B', label: 'Good', color: '#1a7a3a' };
    if (score >= 50) return { letter: 'C', label: 'Average', color: '#92400e' };
    if (score >= 40) return { letter: 'D', label: 'Below Average', color: '#991b1b' };
    return { letter: 'F', label: 'Fail', color: '#991b1b' };
  };

  if (loading) {
    return (
      <div className="results-loading">
        <div className="spinner"></div>
        <p>Loading your results...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="results-error">
        <div className="error-icon">⏳</div>
        <h2>Results Not Available</h2>
        <p>{error}</p>
        <button onClick={() => navigate('/exam/dashboard')} className="btn-primary">
          Return to Dashboard
        </button>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="results-error">
        <div className="error-icon">📭</div>
        <h2>No Results Found</h2>
        <p>You haven't completed any exams with approved results yet.</p>
        <button onClick={() => navigate('/exam/dashboard')} className="btn-primary">
          Return to Dashboard
        </button>
      </div>
    );
  }

  const grade = getGrade(result.final_score || 0);

  return (
    <div className="results-container">
      <div className="results-header">
        <button className="back-btn" onClick={() => navigate('/exam/dashboard')}>
          ← Back to Dashboard
        </button>
        <h1>📊 Exam Results</h1>
      </div>

      {/* Summary Card */}
      <div className="result-summary">
        <div className="score-display">
          <div className="score-circle" style={{ borderColor: grade.color }}>
            <span className="score-number">{result.final_score}%</span>
            <span className="score-grade" style={{ color: grade.color }}>{grade.letter}</span>
          </div>
          <div className="score-details">
            <h2>{result.exams?.title}</h2>
            <p className="score-label">{grade.label}</p>
            <p className="score-meta">
              Completed: {new Date(result.completed_at).toLocaleString()}
            </p>
            <p className="score-meta">
              Time Spent: {Math.floor(result.time_spent_seconds / 60)} minutes
            </p>
          </div>
        </div>

        <div className="score-breakdown">
          <div className="breakdown-item">
            <span className="breakdown-label">MCQ Score</span>
            <span className="breakdown-value">{result.mcq_score || 0}/{result.total_mcq_marks || 0}</span>
          </div>
          <div className="breakdown-item">
            <span className="breakdown-label">Theory Score</span>
            <span className="breakdown-value">{result.theory_score || 0}/{result.total_theory_marks || 0}</span>
          </div>
          <div className="breakdown-item">
            <span className="breakdown-label">Total Score</span>
            <span className="breakdown-value">{result.final_score}%</span>
          </div>
        </div>
      </div>

      {/* Teacher Remarks */}
      {result.teacher_remarks && (
        <div className="teacher-remarks">
          <h3>👨‍🏫 Teacher's Remarks</h3>
          <p>{result.teacher_remarks}</p>
        </div>
      )}

      {/* Overall Improvement Suggestions */}
      {result.improvement_suggestions && (
        <div className="overall-suggestions">
          <h3>💡 Overall Suggestions for Improvement</h3>
          <p>{result.improvement_suggestions}</p>
        </div>
      )}

      {/* Question Review */}
      <div className="questions-review">
        <h2>📝 Question Review</h2>
        {result.responses?.map((response: any, idx: number) => (
          <div key={idx} className="question-review-item">
            <div className="question-header">
              <h3>Question {idx + 1}</h3>
              <span className={`question-type ${response.question_type.toLowerCase()}`}>
                {response.question_type}
              </span>
              <span className={`marks ${response.marks_awarded >= response.max_marks * 0.7 ? 'good' : 'needs-improvement'}`}>
                {response.marks_awarded !== null ? `${response.marks_awarded}/${response.max_marks}` : 'Pending Review'}
              </span>
            </div>

            <div className="question-text">
              <MarkdownRenderer content={response.question_text} />
            </div>

            {/* MCQ Options */}
            {response.question_type === 'MCQ' && (
              <div className="mcq-options">
                {['A', 'B', 'C', 'D'].map((letter) => {
                  const optionKey = `option_${letter.toLowerCase()}`;
                  const optionText = response[optionKey];
                  if (!optionText) return null;
                  const isSelected = response.answer === letter;
                  const isCorrect = response.correct_answer === letter;
                  return (
                    <div 
                      key={letter}
                      className={`mcq-option ${isSelected ? 'selected' : ''} ${isCorrect ? 'correct' : ''} ${isSelected && !isCorrect ? 'wrong' : ''}`}
                    >
                      <span className="option-letter">{letter}.</span>
                      <span className="option-text">{optionText}</span>
                      {isSelected && <span className="option-badge">Your Answer</span>}
                      {isCorrect && <span className="option-badge correct-badge">✓ Correct</span>}
                      {isSelected && !isCorrect && <span className="option-badge wrong-badge">✗ Wrong</span>}
                    </div>
                  );
                })}
                {response.explanation && (
                  <div className="explanation">
                    <strong>Explanation:</strong>
                    <p>{response.explanation}</p>
                  </div>
                )}
              </div>
            )}

            {/* Theory Answer */}
            {response.question_type === 'THEORY' && (
              <div className="theory-answer-review">
                <div className="answer-comparison">
                  <div className="student-answer">
                    <h4>Your Answer:</h4>
                    <div className="answer-content">
                      <MarkdownRenderer content={response.answer || 'No answer provided'} />
                    </div>
                  </div>
                  
                  <div className="model-answer">
                    <h4>📖 Model Answer:</h4>
                    <div className="answer-content">
                      <MarkdownRenderer content={response.model_answer || 'Not available'} />
                    </div>
                  </div>
                </div>

                <div className="feedback-section">
                  {response.grading_feedback && (
                    <div className="ai-feedback">
                      <h4>🤖 AI Feedback:</h4>
                      <p>{response.grading_feedback}</p>
                    </div>
                  )}
                  
                  {response.ai_suggestions && (
                    <div className="improvement-suggestions">
                      <h4>💡 Suggestions for Improvement:</h4>
                      <p>{response.ai_suggestions}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};