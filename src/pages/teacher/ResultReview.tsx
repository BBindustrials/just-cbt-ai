/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import './ResultReview.css';

interface Exam {
  id: string;
  title: string;
  exam_type: 'mcq' | 'theory' | 'mixed';
  total_questions: number;
  mcq_count: number;
  theory_count: number;
  status: string;
  published_at: string;
  created_at: string;
}

interface StudentResult {
  student_id: string;
  student_name: string;
  student_id_number: string;
  score: number;
  status: 'not_started' | 'in_progress' | 'submitted' | 'graded' | 'approved';
  submitted_at: string | null;
  assignment_id: string;
  exam_id: string;
  grading_status: string;
  assignment_status: string;
}

interface ExamResult {
  id: string;
  title: string;
  exam_type: 'mcq' | 'theory' | 'mixed';
  class_name: string;
  total_students: number;
  submitted_count: number;
  approved_count: number;
  average_score: number;
  students: StudentResult[];
  created_at: string;
  published_at: string;
}

export const ResultReview = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExam, setSelectedExam] = useState<ExamResult | null>(null);
  const [showExamModal, setShowExamModal] = useState(false);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);
  const [approving, setApproving] = useState(false);
  const [selectedStudents, setSelectedStudents] = useState<Set<string>>(new Set());
  const [selectAll, setSelectAll] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [institutionId, setInstitutionId] = useState<string | null>(null);

  useEffect(() => {
    getInstitution();
  }, []);

  useEffect(() => {
    if (institutionId) {
      loadExams();
    }
  }, [institutionId]);

  const getInstitution = async () => {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('institution_id')
        .eq('id', user?.id)
        .single();

      if (profile?.institution_id) {
        setInstitutionId(profile.institution_id);
      } else {
        setLoading(false);
      }
    } catch (error) {
      console.error('Error loading institution:', error);
      setLoading(false);
    }
  };

  const loadExams = async () => {
    if (!institutionId) return;

    try {
      setLoading(true);

      const { data: examsData, error: examsError } = await supabase
        .from('exams')
        .select('*')
        .eq('institution_id', institutionId)
        .eq('created_by', user?.id)
        .eq('status', 'published')
        .gt('mcq_count', 0)
        .order('created_at', { ascending: false });

      if (examsError) throw examsError;

      setExams(examsData || []);
      setLoading(false);
    } catch (error: any) {
      console.error('Error loading exams:', error);
      setMessage({ type: 'error', text: `Failed to load exams: ${error.message}` });
      setLoading(false);
    }
  };

  const loadExamResults = async (examId: string) => {
    try {
      setLoading(true);
      console.log('📊 Loading results for exam:', examId);

      // Get exam details
      const { data: exam, error: examError } = await supabase
        .from('exams')
        .select('*')
        .eq('id', examId)
        .single();

      if (examError) throw examError;
      console.log('✅ Exam loaded:', exam.title);

      // Get class assignments for this exam
      const { data: classAssignments, error: classError } = await supabase
        .from('exam_class_assignments')
        .select('class_id, class:class_id(name)')
        .eq('exam_id', examId);

      if (classError) {
        console.error('❌ Class assignments error:', classError);
        throw classError;
      }

      const className = classAssignments?.[0]?.class?.name || 'N/A';
      const classIds = classAssignments?.map(ca => ca.class_id) || [];
      
      console.log('📚 Class IDs:', classIds);

      // Get all students in the assigned classes
      let students: any[] = [];
      if (classIds.length > 0) {
        const { data: studentData, error: studentError } = await supabase
          .from('students')
          .select('*')
          .in('class_id', classIds)
          .eq('institution_id', institutionId)
          .eq('is_active', true);

        if (studentError) {
          console.error('❌ Student query error:', studentError);
          throw studentError;
        }
        students = studentData || [];
        console.log(`👨‍🎓 Found ${students.length} students in class ${className}`);
        console.log('👨‍🎓 Student IDs:', students.map(s => ({ id: s.id, profile_id: s.profile_id, name: `${s.first_name} ${s.last_name}` })));
      }

      // Get exam assignments for all students - DIRECT QUERY
      console.log('📋 Fetching assignments for exam:', examId);
      const { data: assignments, error: assignError } = await supabase
        .from('exam_assignments')
        .select('*')
        .eq('exam_id', examId);

      if (assignError) {
        console.error('❌ Assignments error:', assignError);
        throw assignError;
      }
      
      console.log(`📋 Found ${assignments?.length || 0} assignments`);
      
      // Log assignments with student mapping
      if (assignments && assignments.length > 0) {
        console.log('📋 Assignments:', assignments.map(a => ({ 
          id: a.id, 
          student_id: a.student_id, 
          final_score: a.final_score,
          status: a.status,
          grading_status: a.grading_status
        })));
      }

      // Create a map of student_id (profile_id) -> assignment
      const assignmentMap = new Map();
      assignments?.forEach((a: any) => {
        // The student_id in exam_assignments is the profile_id from the auth system
        // We need to match it with the profile_id in the students table
        assignmentMap.set(a.student_id, a);
      });

      console.log('📋 Assignment map keys:', Array.from(assignmentMap.keys()));

      // Calculate scores for each student
      const studentResults: StudentResult[] = students.map((student: any) => {
        // Look up by profile_id (which is the student_id in exam_assignments)
        const assignment = assignmentMap.get(student.profile_id);
        
        console.log(`🔍 Student ${student.first_name} ${student.last_name} (profile_id: ${student.profile_id}) -> assignment: ${assignment ? 'FOUND' : 'NOT FOUND'}`);

        // Get score from final_score - parse as number
        let score = 0;
        let gradingStatus = 'pending';
        let assignmentStatus = 'not_started';
        let submittedAt = null;

        if (assignment) {
          // Parse final_score - it might be a string like "100.00" or "0.00"
          const rawScore = assignment.final_score;
          if (rawScore !== null && rawScore !== undefined) {
            score = typeof rawScore === 'string' ? parseFloat(rawScore) : Number(rawScore);
            if (isNaN(score)) score = 0;
          }
          
          gradingStatus = assignment.grading_status || 'pending';
          assignmentStatus = assignment.status || 'not_started';
          submittedAt = assignment.completed_at || assignment.created_at || null;
          
          console.log(`📊 Student ${student.first_name} ${student.last_name}: ${score}% (raw: ${rawScore})`);
        }

        // Determine status
        let status: 'not_started' | 'in_progress' | 'submitted' | 'graded' | 'approved' = 'not_started';
        if (assignment?.grading_status === 'approved') {
          status = 'approved';
        } else if (assignment?.status === 'graded' || assignment?.status === 'submitted') {
          status = 'submitted';
        } else if (assignment?.status === 'in_progress') {
          status = 'in_progress';
        }

        // If status is 'not_started' but we have an assignment, it should be 'in_progress' or 'submitted'
        if (status === 'not_started' && assignment) {
          status = assignment.status === 'assigned' ? 'not_started' : 'in_progress';
        }

        return {
          student_id: student.id,
          student_name: `${student.first_name} ${student.last_name}`.trim() || student.email || 'Unknown Student',
          student_id_number: student.student_id || '',
          score: score,
          status: status,
          submitted_at: submittedAt,
          assignment_id: assignment?.id || '',
          exam_id: examId,
          grading_status: gradingStatus,
          assignment_status: assignmentStatus,
        };
      });

      // Sort by score (highest first)
      studentResults.sort((a, b) => b.score - a.score);

      // Count submitted and approved
      const submitted = studentResults.filter(s => s.status === 'submitted' || s.status === 'graded');
      const approved = studentResults.filter(s => s.status === 'approved');
      
      // Calculate average score for submitted students
      const submittedScores = submitted.map(s => s.score);
      const avgScore = submittedScores.length > 0 
        ? Math.round(submittedScores.reduce((sum, s) => sum + s, 0) / submittedScores.length) 
        : 0;

      console.log(`📊 Stats: ${submitted.length} submitted, ${approved.length} approved, avg: ${avgScore}%`);
      console.log(`📊 Student results:`, studentResults.map(s => `${s.student_name}: ${s.score}% (${s.status})`));

      const examResult: ExamResult = {
        id: exam.id,
        title: exam.title,
        exam_type: exam.exam_type || 'mcq',
        class_name: className,
        total_students: studentResults.length,
        submitted_count: submitted.length,
        approved_count: approved.length,
        average_score: avgScore,
        students: studentResults,
        created_at: exam.created_at,
        published_at: exam.published_at || exam.created_at,
      };

      console.log(`✅ Loaded results for ${studentResults.length} students`);
      setSelectedExam(examResult);
      setSelectedStudents(new Set());
      setSelectAll(false);
      setShowExamModal(true);
    } catch (error: any) {
      console.error('❌ Error loading exam results:', error);
      setMessage({ type: 'error', text: `Failed to load results: ${error.message}` });
    } finally {
      setLoading(false);
    }
  };

  // Rest of the component remains the same...
  const handleApproveSelected = async () => {
    if (!selectedExam || selectedStudents.size === 0) {
      setMessage({ type: 'error', text: 'Please select at least one student to approve' });
      return;
    }

    if (!confirm(`Approve results for ${selectedStudents.size} student(s)? This will make their results visible on their dashboard.`)) {
      return;
    }

    setApproving(true);
    try {
      const studentsToApprove = selectedExam.students.filter(s => selectedStudents.has(s.student_id));
      const assignmentIds = studentsToApprove
        .filter(s => s.assignment_id)
        .map(s => s.assignment_id);

      if (assignmentIds.length === 0) {
        setMessage({ type: 'error', text: 'No assignments found for selected students' });
        setApproving(false);
        return;
      }

      const { error } = await supabase
        .from('exam_assignments')
        .update({
          grading_status: 'approved',
          teacher_approved_at: new Date().toISOString(),
          status: 'graded',
        })
        .in('id', assignmentIds);

      if (error) throw error;

      const updatedStudents = selectedExam.students.map(s => {
        if (selectedStudents.has(s.student_id)) {
          return { ...s, status: 'approved' };
        }
        return s;
      });

      const updatedExam = { ...selectedExam, students: updatedStudents };
      updatedExam.submitted_count = updatedExam.students.filter(s => s.status === 'submitted' || s.status === 'graded').length;
      updatedExam.approved_count = updatedExam.students.filter(s => s.status === 'approved').length;

      setSelectedExam(updatedExam);
      setSelectedStudents(new Set());
      setSelectAll(false);

      setMessage({ type: 'success', text: `✅ Approved results for ${studentsToApprove.length} student(s)!` });
      
      await loadExams();
    } catch (error: any) {
      console.error('Error approving results:', error);
      setMessage({ type: 'error', text: `Failed to approve results: ${error.message}` });
    } finally {
      setApproving(false);
    }
  };

  const handleApproveAll = async () => {
    if (!selectedExam) return;

    const unapproved = selectedExam.students.filter(
      s => s.status !== 'approved' && (s.status === 'submitted' || s.status === 'graded')
    );

    if (unapproved.length === 0) {
      setMessage({ type: 'info', text: 'All students already have approved results' });
      return;
    }

    const studentIds = new Set(unapproved.map(s => s.student_id));
    setSelectedStudents(studentIds);
    await handleApproveSelected();
  };

  const toggleStudentSelection = (studentId: string) => {
    setSelectedStudents(prev => {
      const newSet = new Set(prev);
      if (newSet.has(studentId)) {
        newSet.delete(studentId);
      } else {
        newSet.add(studentId);
      }
      return newSet;
    });
  };

  const toggleSelectAll = () => {
    if (!selectedExam) return;
    if (selectAll) {
      setSelectedStudents(new Set());
    } else {
      const unapproved = selectedExam.students
        .filter(s => s.status !== 'approved')
        .map(s => s.student_id);
      setSelectedStudents(new Set(unapproved));
    }
    setSelectAll(!selectAll);
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, { class: string; label: string }> = {
      not_started: { class: 'badge-secondary', label: '⭕ Not Started' },
      in_progress: { class: 'badge-info', label: '⏳ In Progress' },
      submitted: { class: 'badge-warning', label: '📤 Submitted' },
      graded: { class: 'badge-info', label: '📊 Graded' },
      approved: { class: 'badge-success', label: '✅ Approved' },
    };
    return styles[status] || styles.not_started;
  };

  if (loading) {
    return (
      <div className="review-loading">
        <div className="spinner"></div>
        <p>Loading results...</p>
      </div>
    );
  }

  return (
    <div className="review-container">
      <div className="review-header">
        <h1>📊 Result Review</h1>
        <p>Review and approve student results before they are visible to students</p>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button 
            className="btn-theory-review"
            onClick={() => navigate('/teacher/theory-review')}
            style={{
              padding: '8px 20px',
              background: 'linear-gradient(135deg, #7c3aed, #8b5cf6)',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              fontWeight: '600',
              cursor: 'pointer',
              fontFamily: '"Times New Roman", Times, serif',
              transition: 'all 0.25s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.boxShadow = '0 8px 24px rgba(124, 58, 237, 0.25)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            📝 Theory Review
          </button>
          <button 
            className="btn-refresh"
            onClick={loadExams}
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
        </div>
      </div>

      {message && (
        <div className={`alert alert-${message.type}`}>
          {message.text}
          <button className="alert-close" onClick={() => setMessage(null)}>✕</button>
        </div>
      )}

      <div className="search-bar">
        <input
          type="text"
          placeholder="🔍 Search exams..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="search-input"
        />
        <span className="result-count">{exams.length} exams</span>
      </div>

      <div className="exams-grid">
        {exams.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📭</div>
            <p>No exams found</p>
            <p className="empty-sub">Create and publish an exam to see student results here</p>
          </div>
        ) : (
          exams
            .filter(exam => exam.title.toLowerCase().includes(searchTerm.toLowerCase()))
            .map((exam) => (
              <div key={exam.id} className="exam-card">
                <div className="exam-card-header">
                  <h3>{exam.title}</h3>
                  <span className={`exam-type ${exam.exam_type}`}>
                    {exam.exam_type?.toUpperCase() || 'MCQ'}
                  </span>
                </div>
                <div className="exam-card-body">
                  <div className="exam-details">
                    <span>📝 {exam.total_questions} questions</span>
                    <span>MCQ: {exam.mcq_count}</span>
                    {exam.theory_count > 0 && <span>Theory: {exam.theory_count}</span>}
                  </div>
                  <div className="exam-details">
                    <span>📅 {new Date(exam.published_at || exam.created_at).toLocaleDateString()}</span>
                    <span className={`status-badge ${exam.status}`}>
                      {exam.status === 'published' ? '📢 Published' : '📝 Draft'}
                    </span>
                  </div>
                </div>
                <button 
                  className="btn-view-results"
                  onClick={() => loadExamResults(exam.id)}
                >
                  👁️ View Results
                </button>
              </div>
            ))
        )}
      </div>

      {/* Results Modal */}
      {showExamModal && selectedExam && (
        <div className="modal-overlay" onClick={() => setShowExamModal(false)}>
          <div className="modal-content result-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>📊 {selectedExam.title} - Results</h2>
                <p className="exam-meta">
                  {selectedExam.class_name} • {selectedExam.total_students} students • 
                  {selectedExam.submitted_count} submitted • {selectedExam.approved_count} approved
                </p>
              </div>
              <button className="modal-close" onClick={() => setShowExamModal(false)}>✕</button>
            </div>

            <div className="modal-body">
              {/* Stats */}
              <div className="result-stats">
                <div className="stat-item">
                  <span className="stat-label">📊 Average Score</span>
                  <span className="stat-value">
                    {selectedExam.average_score}%
                  </span>
                </div>
                <div className="stat-item">
                  <span className="stat-label">📤 Submitted</span>
                  <span className="stat-value">{selectedExam.submitted_count}</span>
                </div>
                <div className="stat-item">
                  <span className="stat-label">✅ Approved</span>
                  <span className="stat-value">{selectedExam.approved_count}</span>
                </div>
                <div className="stat-item">
                  <span className="stat-label">⏳ Pending</span>
                  <span className="stat-value">
                    {selectedExam.students.filter(s => s.status !== 'approved' && (s.status === 'submitted' || s.status === 'graded')).length}
                  </span>
                </div>
              </div>

              {/* Bulk Actions */}
              <div className="bulk-actions">
                <button 
                  className="btn-approve-selected"
                  onClick={handleApproveSelected}
                  disabled={approving || selectedStudents.size === 0}
                >
                  {approving ? 'Approving...' : `✅ Approve Selected (${selectedStudents.size})`}
                </button>
                <button 
                  className="btn-approve-all"
                  onClick={handleApproveAll}
                  disabled={approving}
                >
                  ✅ Approve All Pending
                </button>
                <button 
                  className="btn-select-all"
                  onClick={toggleSelectAll}
                >
                  {selectAll ? '📌 Deselect All' : '📌 Select All Pending'}
                </button>
              </div>

              {/* Students Table */}
              <div className="students-table-container">
                <table className="students-table">
                  <thead>
                    <tr>
                      <th style={{ width: '40px' }}>
                        <input
                          type="checkbox"
                          checked={selectAll}
                          onChange={toggleSelectAll}
                          title="Select all pending students"
                        />
                      </th>
                      <th>#</th>
                      <th>Student Name</th>
                      <th>Student ID</th>
                      <th>Score</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedExam.students.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="no-data">
                          <span>No students enrolled in this exam</span>
                        </td>
                      </tr>
                    ) : (
                      selectedExam.students.map((student, idx) => {
                        const isSelected = selectedStudents.has(student.student_id);
                        const isPending = student.status !== 'approved' && (student.status === 'submitted' || student.status === 'graded');
                        const isApproved = student.status === 'approved';
                        const status = getStatusBadge(student.status);
                        
                        // Determine if this student actually has a score
                        const displayScore = student.score || 0;
                        
                        return (
                          <tr key={student.student_id} className={isApproved ? 'approved-row' : ''}>
                            <td>
                              {isPending && (
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleStudentSelection(student.student_id)}
                                />
                              )}
                              {isApproved && <span className="approved-check">✅</span>}
                              {student.status === 'not_started' && <span className="not-started-dot">•</span>}
                            </td>
                            <td>{idx + 1}</td>
                            <td className="student-name">{student.student_name}</td>
                            <td>{student.student_id_number}</td>
                            <td>
                              <span style={{ 
                                fontWeight: '700',
                                color: displayScore >= 70 ? '#166534' : 
                                       displayScore >= 50 ? '#92400e' : 
                                       displayScore > 0 ? '#991b1b' : '#94a3b8'
                              }}>
                                {displayScore}%
                              </span>
                              {isApproved && (
                                <span className="approved-badge" style={{ 
                                  marginLeft: '8px',
                                  padding: '2px 8px',
                                  background: '#dcfce7',
                                  color: '#166534',
                                  borderRadius: '12px',
                                  fontSize: '11px',
                                  fontWeight: '600'
                                }}>
                                  ✅ Approved
                                </span>
                              )}
                              {isPending && !isApproved && (
                                <span className="pending-badge" style={{ 
                                  marginLeft: '8px',
                                  padding: '2px 8px',
                                  background: '#fef3c7',
                                  color: '#92400e',
                                  borderRadius: '12px',
                                  fontSize: '11px',
                                  fontWeight: '600'
                                }}>
                                  ⏳ Pending
                                </span>
                              )}
                            </td>
                            <td>
                              <span className={`status-badge ${status.class}`}>
                                {status.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowExamModal(false)}>Close</button>
              <button 
                className="btn-export"
                onClick={() => {
                  alert('📥 CSV Export coming soon!');
                }}
              >
                📥 Export CSV
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};