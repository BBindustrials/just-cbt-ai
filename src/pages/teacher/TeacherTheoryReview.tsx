/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import { MarkdownRenderer } from '../../components/common/MarkdownRenderer';
import './TeacherTheoryReview.css';

interface Submission {
  id: string;
  student_name: string;
  student_id: string;
  exam_title: string;
  exam_id: string;
  submitted_at: string;
  final_score: number;
  total_marks: number;
  grading_status: 'pending' | 'ai_graded' | 'reviewed' | 'approved';
  question_feedback: any[];
  improvement_suggestions: string;
  responses: any[];
  teacher_remarks: string;
  mcq_score: number;
  total_mcq_marks: number;
  theory_score: number;
  total_theory_marks: number;
  status: string;
  class_id: string;
  class_name: string;
  session_id: string;
  session_name: string;
  term: string;
}

export const TeacherTheoryReview = () => {
  const navigate = useNavigate();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [filteredSubmissions, setFilteredSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [teacherRemarks, setTeacherRemarks] = useState('');
  const [approving, setApproving] = useState(false);
  const [debugInfo, setDebugInfo] = useState<string>('');

  // Filter states
  const [filterExam, setFilterExam] = useState<string>('all');
  const [filterClass, setFilterClass] = useState<string>('all');
  const [filterSession, setFilterSession] = useState<string>('all');
  const [filterTerm, setFilterTerm] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'ai_graded' | 'approved'>('all');

  // Data for filters
  const [exams, setExams] = useState<{ id: string; title: string }[]>([]);
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [sessions, setSessions] = useState<{ id: string; name: string }[]>([]);
  const [terms, setTerms] = useState<string[]>([]);

  useEffect(() => {
    loadSubmissions();
  }, []);

  // Apply filters whenever filter criteria or submissions change
  useEffect(() => {
    applyFilters();
  }, [submissions, filterExam, filterClass, filterSession, filterTerm, filterStatus]);

  const loadSubmissions = async () => {
    try {
      setLoading(true);
      setDebugInfo('Loading...');
      
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.error('❌ No user found');
        setDebugInfo('❌ No user found. Please log in.');
        setLoading(false);
        return;
      }

      console.log('👤 Current teacher user ID:', user.id);
      setDebugInfo(`👤 Teacher ID: ${user.id}`);

      // Step 1: Get teacher's assigned classes
      const { data: teacherClasses, error: classError } = await supabase
        .from('teacher_subjects')
        .select('class_id, class:class_id(id, name)')
        .eq('teacher_id', user.id);

      if (classError) {
        console.error('❌ Class error:', classError);
        setDebugInfo(`❌ Class error: ${classError.message}`);
        setLoading(false);
        return;
      }

      const classIds = teacherClasses?.map(tc => tc.class_id).filter(Boolean) || [];
      const classMap = new Map();
      teacherClasses?.forEach((tc: any) => {
        if (tc.class_id && tc.class) {
          classMap.set(tc.class_id, tc.class.name);
        }
      });

      // Get unique classes
      const uniqueClasses = Array.from(classMap.entries()).map(([id, name]) => ({ id, name }));
      setClasses(uniqueClasses);
      console.log('📚 Classes assigned to teacher:', uniqueClasses);

      // Step 2: Get exams created by this teacher with theory questions
      const { data: examsData, error: examsError } = await supabase
        .from('exams')
        .select('id, title, exam_type, theory_count')
        .eq('created_by', user.id)
        .gt('theory_count', 0)
        .in('status', ['published', 'active', 'closed']);

      if (examsError) {
        console.error('❌ Exams error:', examsError);
        setDebugInfo(`❌ Exams error: ${examsError.message}`);
        setLoading(false);
        return;
      }

      console.log('📚 Theory exams created by teacher:', examsData?.length || 0);
      setDebugInfo(`📚 Found ${examsData?.length || 0} theory exams`);

      if (!examsData || examsData.length === 0) {
        setSubmissions([]);
        setFilteredSubmissions([]);
        setLoading(false);
        return;
      }

      setExams(examsData);

      const examIds = examsData.map(e => e.id);
      const examMap = new Map();
      examsData.forEach((e: any) => {
        examMap.set(e.id, e.title);
      });

      // Step 3: Get assignments for these exams
      const { data: assignments, error: assignError } = await supabase
        .from('exam_assignments')
        .select('*')
        .in('exam_id', examIds)
        .in('status', ['submitted', 'graded']);

      if (assignError) {
        console.error('❌ Assignments error:', assignError);
        setDebugInfo(`❌ Assignments error: ${assignError.message}`);
        setLoading(false);
        return;
      }

      console.log('📚 Submitted assignments found:', assignments?.length || 0);
      setDebugInfo(`📚 Found ${assignments?.length || 0} submitted assignments`);

      if (!assignments || assignments.length === 0) {
        setSubmissions([]);
        setFilteredSubmissions([]);
        setLoading(false);
        return;
      }

      // Step 4: Get student profiles
      const studentIds = assignments.map((a: any) => a.student_id);
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, email')
        .in('id', studentIds);

      if (profilesError) {
        console.error('❌ Profiles error:', profilesError);
        setDebugInfo(`❌ Profiles error: ${profilesError.message}`);
        setLoading(false);
        return;
      }

      const profileMap = new Map();
      profiles?.forEach((p: any) => {
        profileMap.set(p.id, p);
      });

      // Step 5: Get student class info
      const { data: studentData, error: studentError } = await supabase
        .from('students')
        .select('id, class_id, class:class_id(id, name)')
        .in('id', studentIds);

      if (studentError) {
        console.error('❌ Student data error:', studentError);
      }

      const studentClassMap = new Map();
      studentData?.forEach((s: any) => {
        if (s.class_id && s.class) {
          studentClassMap.set(s.id, { class_id: s.class_id, class_name: s.class.name });
        }
      });

      // Step 6: Get academic sessions
      const { data: sessionsData, error: sessionsError } = await supabase
        .from('academic_sessions')
        .select('id, name')
        .eq('institution_id', (await supabase.from('profiles').select('institution_id').eq('id', user.id).single()).data?.institution_id)
        .order('name', { ascending: false });

      if (!sessionsError && sessionsData) {
        setSessions(sessionsData);
        console.log('📚 Sessions loaded:', sessionsData.length);
      }

      // Step 7: Format submissions
      const formattedSubmissions = await Promise.all(
        assignments.map(async (a: any) => {
          const studentProfile = profileMap.get(a.student_id) || {};
          const studentName = `${studentProfile?.first_name || ''} ${studentProfile?.last_name || ''}`.trim() || 'Unknown Student';
          const studentClass = studentClassMap.get(a.student_id) || { class_id: '', class_name: 'Unknown Class' };

          // Get responses for this assignment
          const { data: responses } = await supabase
            .from('responses')
            .select('*')
            .eq('exam_assignment_id', a.id);

          // Get exam class assignment to get session info
          const { data: examClass } = await supabase
            .from('exam_class_assignments')
            .select('class_id, class:class_id(id, name), academic_session:academic_sessions(id, name)')
            .eq('exam_id', a.exam_id)
            .maybeSingle();

          const sessionName = examClass?.academic_session?.name || 'Unknown Session';
          const sessionId = examClass?.academic_session?.id || '';
          const className = examClass?.class?.name || studentClass.class_name;

          return {
            id: a.id,
            student_name: studentName,
            student_id: studentProfile?.email || '',
            exam_title: examMap.get(a.exam_id) || 'Unknown Exam',
            exam_id: a.exam_id,
            submitted_at: a.completed_at || a.updated_at || a.created_at,
            final_score: a.final_score || 0,
            total_marks: a.total_marks || 0,
            grading_status: a.grading_status || 'pending',
            question_feedback: a.question_feedback || [],
            improvement_suggestions: a.improvement_suggestions || '',
            responses: responses || [],
            teacher_remarks: a.teacher_remarks || '',
            mcq_score: a.mcq_score || 0,
            total_mcq_marks: a.total_mcq_marks || 0,
            theory_score: a.theory_score || 0,
            total_theory_marks: a.total_theory_marks || 0,
            status: a.status || 'submitted',
            class_id: studentClass.class_id || examClass?.class_id || '',
            class_name: className || studentClass.class_name || 'Unknown Class',
            session_id: sessionId,
            session_name: sessionName,
            term: a.term || 'Term 1',
          };
        })
      );

      // Extract unique terms from submissions
      const uniqueTerms = [...new Set(formattedSubmissions.map(s => s.term).filter(Boolean))];
      setTerms(uniqueTerms);

      console.log('✅ Formatted submissions:', formattedSubmissions.length);
      setDebugInfo(`✅ Loaded ${formattedSubmissions.length} submissions`);
      setSubmissions(formattedSubmissions);
      setFilteredSubmissions(formattedSubmissions);

    } catch (error: any) {
      console.error('❌ Error loading submissions:', error);
      setDebugInfo(`❌ Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...submissions];

    // Filter by exam
    if (filterExam !== 'all') {
      filtered = filtered.filter(s => s.exam_id === filterExam);
    }

    // Filter by class
    if (filterClass !== 'all') {
      filtered = filtered.filter(s => s.class_id === filterClass);
    }

    // Filter by session
    if (filterSession !== 'all') {
      filtered = filtered.filter(s => s.session_id === filterSession);
    }

    // Filter by term
    if (filterTerm !== 'all') {
      filtered = filtered.filter(s => s.term === filterTerm);
    }

    // Filter by status
    if (filterStatus !== 'all') {
      if (filterStatus === 'pending') {
        filtered = filtered.filter(s => s.grading_status === 'pending' || s.grading_status === 'ai_graded');
      } else {
        filtered = filtered.filter(s => s.grading_status === filterStatus);
      }
    }

    setFilteredSubmissions(filtered);
  };

  const openSubmissionDetails = (submission: Submission) => {
    setSelectedSubmission(submission);
    setTeacherRemarks(submission.teacher_remarks || '');
    setShowModal(true);
  };

  const approveSubmission = async () => {
    if (!selectedSubmission) return;
    
    setApproving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      const { error } = await supabase
        .from('exam_assignments')
        .update({
          grading_status: 'approved',
          teacher_remarks: teacherRemarks,
          reviewed_by: user?.id,
          teacher_approved_at: new Date().toISOString(),
        })
        .eq('id', selectedSubmission.id);

      if (error) throw error;

      setSubmissions(prev => prev.map(s => 
        s.id === selectedSubmission.id 
          ? { ...s, grading_status: 'approved', teacher_remarks: teacherRemarks }
          : s
      ));

      alert('✅ Submission approved! Student can now see their results.');
      setShowModal(false);
      loadSubmissions();
    } catch (error) {
      console.error('Error approving submission:', error);
      alert('Failed to approve submission. Please try again.');
    } finally {
      setApproving(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, { class: string; label: string }> = {
      pending: { class: 'status-pending', label: '⏳ Pending' },
      ai_graded: { class: 'status-ai-graded', label: '🤖 AI Graded' },
      reviewed: { class: 'status-reviewed', label: '👀 Reviewed' },
      approved: { class: 'status-approved', label: '✅ Approved' },
      submitted: { class: 'status-submitted', label: '📤 Submitted' },
    };
    return styles[status] || styles.pending;
  };

  const getStats = () => {
    const total = filteredSubmissions.length;
    const pending = filteredSubmissions.filter(s => s.grading_status === 'pending' || s.grading_status === 'ai_graded').length;
    const approved = filteredSubmissions.filter(s => s.grading_status === 'approved').length;
    const avgScore = total > 0 ? Math.round(filteredSubmissions.reduce((sum, s) => sum + s.final_score, 0) / total) : 0;
    return { total, pending, approved, avgScore };
  };

  const stats = getStats();

  if (loading) {
    return (
      <div className="review-loading">
        <div className="spinner"></div>
        <p>Loading submissions...</p>
        {debugInfo && <p className="debug-info">{debugInfo}</p>}
      </div>
    );
  }

  return (
    <div className="teacher-review-container">
      <div className="review-header">
        <h1>📝 Theory Exam Review</h1>
        <p>Review and approve student theory submissions before they see their results</p>
        <button 
          className="btn-refresh"
          onClick={loadSubmissions}
          style={{
            padding: '8px 20px',
            background: '#f1f5f9',
            color: '#475569',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            fontWeight: '600',
            cursor: 'pointer',
            fontFamily: '"Times New Roman", Times, serif',
            transition: 'all 0.25s ease'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = '#e2e8f0';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = '#f1f5f9';
          }}
        >
          🔄 Refresh
        </button>
        {debugInfo && <p className="debug-info">🔍 {debugInfo}</p>}
      </div>

      {/* Stats */}
      <div className="review-stats">
        <div className="stat-card">
          <span className="stat-number">{stats.total}</span>
          <span className="stat-label">Total Submissions</span>
        </div>
        <div className="stat-card">
          <span className="stat-number">{stats.pending}</span>
          <span className="stat-label">Pending Review</span>
        </div>
        <div className="stat-card">
          <span className="stat-number">{stats.approved}</span>
          <span className="stat-label">Approved</span>
        </div>
        <div className="stat-card">
          <span className="stat-number">{stats.avgScore}%</span>
          <span className="stat-label">Average Score</span>
        </div>
      </div>

      {/* Filters */}
      <div className="filter-bar">
        <div className="filter-group">
          <label>Exam</label>
          <select 
            value={filterExam} 
            onChange={(e) => setFilterExam(e.target.value)}
          >
            <option value="all">All Exams</option>
            {exams.map(e => (
              <option key={e.id} value={e.id}>{e.title}</option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label>Class</label>
          <select 
            value={filterClass} 
            onChange={(e) => setFilterClass(e.target.value)}
          >
            <option value="all">All Classes</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label>Session</label>
          <select 
            value={filterSession} 
            onChange={(e) => setFilterSession(e.target.value)}
          >
            <option value="all">All Sessions</option>
            {sessions.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label>Term</label>
          <select 
            value={filterTerm} 
            onChange={(e) => setFilterTerm(e.target.value)}
          >
            <option value="all">All Terms</option>
            {terms.map(t => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label>Status</label>
          <select 
            value={filterStatus} 
            onChange={(e) => setFilterStatus(e.target.value as any)}
          >
            <option value="all">All Status</option>
            <option value="pending">⏳ Pending</option>
            <option value="ai_graded">🤖 AI Graded</option>
            <option value="approved">✅ Approved</option>
          </select>
        </div>

        <button 
          className="btn-clear-filters"
          onClick={() => {
            setFilterExam('all');
            setFilterClass('all');
            setFilterSession('all');
            setFilterTerm('all');
            setFilterStatus('all');
          }}
          style={{
            padding: '6px 16px',
            background: '#fee2e2',
            color: '#991b1b',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            fontWeight: '600',
            fontSize: '0.85rem',
            fontFamily: '"Times New Roman", Times, serif',
            alignSelf: 'flex-end'
          }}
        >
          ✕ Clear Filters
        </button>
      </div>

      {/* Results count */}
      <div className="results-count" style={{
        padding: '8px 0',
        fontSize: '0.9rem',
        color: '#475569',
        marginBottom: '12px'
      }}>
        Showing {filteredSubmissions.length} of {submissions.length} submissions
      </div>

      {/* Submissions Table */}
      <div className="submissions-table">
        <table>
          <thead>
            <tr>
              <th>Student</th>
              <th>Exam</th>
              <th>Class</th>
              <th>Submitted</th>
              <th>Score</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredSubmissions.length === 0 ? (
              <tr>
                <td colSpan={7} className="no-data">
                  <div className="no-data-content">
                    <span className="no-data-icon">📭</span>
                    <p>No submissions found matching your filters</p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredSubmissions.map((sub) => {
                const status = getStatusBadge(sub.grading_status);
                return (
                  <tr key={sub.id}>
                    <td>
                      <div className="student-info">
                        <span className="student-name">{sub.student_name}</span>
                        <span className="student-email">{sub.student_id}</span>
                      </div>
                    </td>
                    <td>{sub.exam_title}</td>
                    <td>{sub.class_name}</td>
                    <td>{sub.submitted_at ? new Date(sub.submitted_at).toLocaleString() : 'N/A'}</td>
                    <td>
                      <span className={`score ${sub.final_score >= 70 ? 'pass' : sub.final_score >= 50 ? 'borderline' : 'fail'}`}>
                        {sub.final_score}%
                      </span>
                    </td>
                    <td>
                      <span className={`status-badge ${status.class}`}>
                        {status.label}
                      </span>
                    </td>
                    <td>
                      <button 
                        className="btn-review"
                        onClick={() => openSubmissionDetails(sub)}
                      >
                        {sub.grading_status === 'approved' ? '👁️ View' : '📋 Review'}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Review Modal - Same as before */}
      {showModal && selectedSubmission && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{selectedSubmission.grading_status === 'approved' ? '📊 Results' : '📋 Review Submission'}</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>

            <div className="modal-body">
              <div className="submission-info">
                <div className="info-row">
                  <span className="label">Student:</span>
                  <span className="value">{selectedSubmission.student_name}</span>
                </div>
                <div className="info-row">
                  <span className="label">Exam:</span>
                  <span className="value">{selectedSubmission.exam_title}</span>
                </div>
                <div className="info-row">
                  <span className="label">Class:</span>
                  <span className="value">{selectedSubmission.class_name}</span>
                </div>
                <div className="info-row">
                  <span className="label">Score:</span>
                  <span className={`value ${selectedSubmission.final_score >= 70 ? 'pass' : 'fail'}`}>
                    {selectedSubmission.final_score}% ({selectedSubmission.final_score}/{selectedSubmission.total_marks || 100})
                  </span>
                </div>
                <div className="info-row">
                  <span className="label">Status:</span>
                  <span className={`value status-badge ${getStatusBadge(selectedSubmission.grading_status).class}`}>
                    {getStatusBadge(selectedSubmission.grading_status).label}
                  </span>
                </div>
              </div>

              {/* Question Breakdown */}
              {selectedSubmission.question_feedback && selectedSubmission.question_feedback.length > 0 && (
                <div className="question-breakdown">
                  <h3>📊 Question Breakdown</h3>
                  {selectedSubmission.question_feedback.map((feedback, idx) => (
                    <div key={idx} className="feedback-item">
                      <div className="feedback-header">
                        <span className="question-label">Q{idx + 1}</span>
                        <span className={`marks ${feedback.marks_awarded >= feedback.max_marks * 0.7 ? 'good' : 'needs-improvement'}`}>
                          {feedback.marks_awarded !== null ? `${feedback.marks_awarded}/${feedback.max_marks}` : 'Pending Review'}
                        </span>
                      </div>
                      <div className="feedback-details">
                        <div className="feedback-text">
                          <strong>Student Answer:</strong>
                          <p>{feedback.student_answer || 'No answer provided'}</p>
                        </div>
                        <div className="feedback-text">
                          <strong>AI Feedback:</strong>
                          <p>{feedback.grading_feedback || 'No feedback'}</p>
                        </div>
                        {feedback.suggestions && (
                          <div className="feedback-suggestions">
                            <strong>💡 Suggestions for Improvement:</strong>
                            <p>{feedback.suggestions}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Improvement Suggestions Summary */}
              {selectedSubmission.improvement_suggestions && (
                <div className="improvement-summary">
                  <h3>💡 Overall Improvement Suggestions</h3>
                  <p>{selectedSubmission.improvement_suggestions}</p>
                </div>
              )}

              {/* Teacher Remarks */}
              <div className="teacher-remarks">
                <h3>✏️ Teacher Remarks</h3>
                {selectedSubmission.grading_status === 'approved' ? (
                  <div className="remarks-display">
                    {selectedSubmission.teacher_remarks || 'No teacher remarks.'}
                  </div>
                ) : (
                  <textarea
                    className="remarks-input"
                    value={teacherRemarks}
                    onChange={(e) => setTeacherRemarks(e.target.value)}
                    placeholder="Add your remarks for the student..."
                    rows={4}
                  />
                )}
              </div>
            </div>

            <div className="modal-footer">
              {selectedSubmission.grading_status !== 'approved' ? (
                <>
                  <button 
                    className="btn-reject"
                    onClick={() => setShowModal(false)}
                  >
                    Close
                  </button>
                  <button 
                    className="btn-approve"
                    onClick={approveSubmission}
                    disabled={approving}
                  >
                    {approving ? 'Approving...' : '✅ Approve & Release Results'}
                  </button>
                </>
              ) : (
                <button className="btn-close" onClick={() => setShowModal(false)}>
                  Close
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};