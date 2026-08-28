/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState } from 'react';
import MarkdownRenderer from './MarkdownRenderer';
import './QuestionDisplay.css';

interface MCQQuestion {
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  explanation: string;
  difficulty: string;
  topic: string;
  marks: number;
  cognitive_level?: string;
  nigerian_context?: boolean;
}

interface TheoryQuestion {
  question_text: string;
  question_type: string;
  model_answer: string;
  marking_rubric: {
    criteria: string[];
    marks_allocation: number[];
    total_marks?: number;
  };
  difficulty: string;
  topic: string;
  cognitive_level?: string;
  nigerian_context?: boolean;
}

interface QuestionDisplayProps {
  questions: MCQQuestion[] | TheoryQuestion[];
  type: 'MCQ' | 'Theory';
  onSelect?: (question: any) => void;
  selectable?: boolean;
}

export const QuestionDisplay: React.FC<QuestionDisplayProps> = ({
  questions,
  type,
  onSelect,
  selectable = false,
}) => {
  const [expandedAnswers, setExpandedAnswers] = useState<Record<number, boolean>>({});
  const [selectedQuestions, setSelectedQuestions] = useState<Record<number, boolean>>({});

  if (!questions || questions.length === 0) {
    return (
      <div className="question-display-empty">
        <p>No questions to display</p>
      </div>
    );
  }

  const toggleAnswer = (index: number) => {
    setExpandedAnswers(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
  };

  const toggleSelect = (index: number) => {
    if (!selectable) return;
    setSelectedQuestions(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
    if (onSelect && questions[index]) {
      onSelect(questions[index]);
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    const colors: Record<string, string> = {
      'Easy': 'difficulty-easy',
      'Medium': 'difficulty-medium',
      'Hard': 'difficulty-hard',
      'Expert': 'difficulty-expert',
    };
    return colors[difficulty] || 'difficulty-medium';
  };

  const getDifficultyIcon = (difficulty: string) => {
    const icons: Record<string, string> = {
      'Easy': '🟢',
      'Medium': '🟡',
      'Hard': '🔴',
      'Expert': '🔴',
    };
    return icons[difficulty] || '🟡';
  };

  const getOptionLabel = (index: number) => {
    return String.fromCharCode(65 + index); // A, B, C, D
  };

  const getCognitiveLevelColor = (level: string) => {
    const colors: Record<string, string> = {
      'Remember': 'cognitive-remember',
      'Understanding': 'cognitive-understanding',
      'Apply': 'cognitive-apply',
      'Analysis': 'cognitive-analysis',
      'Evaluate': 'cognitive-evaluate',
      'Create': 'cognitive-create',
    };
    return colors[level] || 'cognitive-understanding';
  };

  const isAllSelected = () => {
    if (questions.length === 0) return false;
    return Object.values(selectedQuestions).every(v => v === true);
  };

  return (
    <div className="question-display">
      <div className="question-header">
        <div className="question-header-left">
          <h2>{type} Questions</h2>
          <span className="question-count">{questions.length} questions</span>
        </div>
        {selectable && (
          <div className="question-header-right">
            <button 
              className="btn-sm btn-secondary" 
              onClick={() => {
                const newState: Record<number, boolean> = {};
                const allSelected = isAllSelected();
                questions.forEach((_, i) => {
                  newState[i] = !allSelected;
                });
                setSelectedQuestions(newState);
                if (onSelect) {
                  questions.forEach((q, i) => {
                    if (!allSelected) onSelect(q);
                  });
                }
              }}
            >
              {isAllSelected() ? 'Deselect All' : 'Select All'}
            </button>
          </div>
        )}
      </div>

      <div className="questions-container">
        {questions.map((q, index) => {
          const isMCQ = 'option_a' in q;
          const isExpanded = expandedAnswers[index] || false;
          const isSelected = selectedQuestions[index] || false;

          return (
            <div 
              key={index} 
              className={`question-card ${isSelected ? 'selected' : ''} ${selectable ? 'selectable' : ''}`}
              onClick={() => selectable && toggleSelect(index)}
            >
              {/* Selection Checkbox */}
              {selectable && (
                <div className="question-select">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelect(index)}
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>
              )}

              {/* Question Number & Badges */}
              <div className="question-top-bar">
                <div className="question-number">
                  <span className="number">Q{index + 1}</span>
                  <span className={`question-type ${isMCQ ? 'type-mcq' : 'type-theory'}`}>
                    {isMCQ ? 'MCQ' : 'Theory'}
                  </span>
                </div>
                <div className="question-badges">
                  <span className={`question-difficulty ${getDifficultyColor(q.difficulty)}`}>
                    {getDifficultyIcon(q.difficulty)} {q.difficulty || 'Medium'}
                  </span>
                  {q.cognitive_level && (
                    <span className={`cognitive-level ${getCognitiveLevelColor(q.cognitive_level)}`}>
                      🧠 {q.cognitive_level}
                    </span>
                  )}
                  {q.nigerian_context && (
                    <span className="nigerian-context">
                      🇳🇬 Nigerian Context
                    </span>
                  )}
                  <span className="question-marks">
                    📝 {q.marks || q.marking_rubric?.total_marks || 1} marks
                  </span>
                  <span className="question-topic">
                    📂 {q.topic}
                  </span>
                </div>
              </div>

              {/* Question Text */}
              <div className="question-text">
                <MarkdownRenderer content={q.question_text} />
              </div>

              {/* MCQ Options */}
              {isMCQ && (
                <div className="mcq-options">
                  {['option_a', 'option_b', 'option_c', 'option_d'].map((key, optIndex) => {
                    const optionText = (q as any)[key];
                    const isCorrect = (q as any).correct_answer === getOptionLabel(optIndex);
                    return (
                      <div 
                        key={optIndex} 
                        className={`mcq-option ${isCorrect && isExpanded ? 'correct' : ''}`}
                      >
                        <span className="option-label">{getOptionLabel(optIndex)}</span>
                        <span className="option-text">
                          <MarkdownRenderer content={optionText} />
                        </span>
                        {isCorrect && isExpanded && (
                          <span className="option-correct-badge">✓ Correct</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Actions */}
              <div className="question-actions">
                <button 
                  className={`btn-toggle-answer ${isExpanded ? 'active' : ''}`}
                  onClick={(e) => { e.stopPropagation(); toggleAnswer(index); }}
                >
                  {isExpanded ? '🔽 Hide Answer' : '🔼 Show Answer'}
                </button>
                <button 
                  className="btn-copy"
                  onClick={(e) => {
                    e.stopPropagation();
                    const text = JSON.stringify(q, null, 2);
                    navigator.clipboard.writeText(text);
                    // Show toast or feedback
                  }}
                >
                  📋 Copy
                </button>
              </div>

              {/* Answer / Explanation Section */}
              {isExpanded && (
                <div className="question-answer-section">
                  {isMCQ ? (
                    <>
                      <div className="answer-correct">
                        <strong>✅ Correct Answer:</strong> {getOptionLabel((q as any).correct_answer)}
                      </div>
                      <div className="answer-explanation">
                        <strong>💡 Explanation:</strong>
                        <MarkdownRenderer content={(q as any).explanation} />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="answer-model">
                        <strong>📝 Model Answer:</strong>
                        <MarkdownRenderer content={(q as TheoryQuestion).model_answer} />
                      </div>
                      {(q as TheoryQuestion).marking_rubric && (
                        <div className="answer-rubric">
                          <strong>📊 Marking Rubric:</strong>
                          <div className="rubric-items">
                            {(q as TheoryQuestion).marking_rubric.criteria.map((criterion, idx) => (
                              <div key={idx} className="rubric-item">
                                <span className="rubric-criterion">{criterion}</span>
                                <span className="rubric-marks">
                                  {(q as TheoryQuestion).marking_rubric.marks_allocation[idx] || 0} marks
                                </span>
                              </div>
                            ))}
                            <div className="rubric-total">
                              <strong>Total: {(q as TheoryQuestion).marking_rubric.total_marks || 12.5} marks</strong>
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};