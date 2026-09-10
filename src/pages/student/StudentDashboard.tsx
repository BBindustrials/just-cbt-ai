/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import './StudentDashboard.css';

interface Student {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  class_name?: string;
  student_type: 'secondary' | 'university';
  parent_access_code?: string;
  class_id?: string;
  institution_id?: string;
  profile_id?: string;
  email?: string;
  is_active?: boolean;
}

interface SchoolSettings {
  id: string;
  institution_id: string;
  logo_url: string | null;
  school_name: string;
  motto: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  currency: string;
}

interface Exam {
  id: string;
  title: string;
  description: string;
  exam_type: 'quiz' | 'midterm' | 'final' | 'practice';
  total_questions: number;
  time_limit_minutes: number;
  status: 'assigned' | 'in_progress' | 'submitted' | 'graded' | 'expired';
  exam_window_end: string;
  final_score?: number;
  final_grade?: string;
  assignment_id?: string;
  grading_status?: 'pending' | 'ai_graded' | 'reviewed' | 'approved';
  teacher_remarks?: string;
  improvement_suggestions?: string;
}

export const StudentDashboard = () => {
  const navigate = useNavigate();
  const [student, setStudent] = useState<Student | null>(null);
  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);
  const [showParentCode, setShowParentCode] = useState(false);
  const loadingAttempted = useRef(false);

  // Get current user from Supabase Auth
  const getCurrentUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate('/student/login');
      return null;
    }
    return user;
  };

  useEffect(() => {
    const loadData = async () => {
      if (loadingAttempted.current) return;
      loadingAttempted.current = true;
      
      const user = await getCurrentUser();
      if (user) {
        await loadStudentData(user.id);
      }
    };
    loadData();
  }, []);

  // Load school settings after student data is loaded
  useEffect(() => {
    if (student && student.institution_id) {
      console.log('🏫 Loading school settings for institution:', student.institution_id);
      loadSchoolSettings(student.institution_id);
    }
  }, [student]);

  // Load exams after student data is loaded
  useEffect(() => {
    if (student && student.class_id) {
      console.log('✅ Student data loaded, loading exams...');
      const load = async () => {
        const user = await getCurrentUser();
        if (user) {
          await loadExams(user.id);
        }
      };
      load();
    }
  }, [student]);

  // ============================================
  // LOAD STUDENT DATA - WITH AUTO-CREATION
  // ============================================
  const loadStudentData = async (userId: string) => {
    try {
      console.log('🔍 Loading student data for user:', userId);

      // Step 1: Get the user profile first
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (profileError) {
        console.error('❌ Profile error:', profileError);
        throw new Error('Could not load your profile. Please contact support.');
      }

      if (!profile) {
        console.error('❌ No profile found for user:', userId);
        throw new Error('Your account is not fully set up. Please contact your teacher.');
      }

      console.log('✅ Profile loaded:', profile);

      // Step 2: Try to find the student by profile_id
      let { data: studentData, error: studentError } = await supabase
        .from('students')
        .select('*')
        .eq('profile_id', userId)
        .maybeSingle();

      if (studentError) {
        console.error('❌ Student query error:', studentError);
      }

      // Step 3: If student not found, try to create one
      if (!studentData) {
        console.log('📝 Student record not found, attempting to create one...');

        // Check if there's a student record with the same email
        if (profile.email) {
          const { data: emailStudent, error: emailError } = await supabase
            .from('students')
            .select('*')
            .eq('email', profile.email)
            .maybeSingle();

          if (!emailError && emailStudent) {
            console.log('✅ Student found by email, linking to profile...');
            // Link the existing student to this profile
            const { error: updateError } = await supabase
              .from('students')
              .update({ profile_id: userId })
              .eq('id', emailStudent.id);

            if (!updateError) {
              studentData = { ...emailStudent, profile_id: userId };
              console.log('✅ Student linked to profile successfully');
            } else {
              console.error('❌ Failed to link student to profile:', updateError);
            }
          }
        }

        // If still no student, create a new one
        if (!studentData) {
          console.log('🆕 Creating new student record...');
          
          // Generate a student ID
          const schoolCode = 'SCH';
          const randomNum = Math.floor(1000 + Math.random() * 9000);
          const studentId = `${schoolCode}-${randomNum}`;

          const newStudentData = {
            profile_id: userId,
            student_id: studentId,
            first_name: profile.first_name || 'Student',
            last_name: profile.last_name || '',
            email: profile.email || '',
            institution_id: profile.institution_id || null,
            student_type: 'secondary' as const,
            is_active: true,
            created_at: new Date().toISOString(),
          };

          const { data: createdStudent, error: createError } = await supabase
            .from('students')
            .insert(newStudentData)
            .select()
            .maybeSingle();

          if (createError) {
            console.error('❌ Failed to create student record:', createError);
            throw new Error('Could not create your student profile. Please contact your teacher.');
          }

          if (createdStudent) {
            studentData = createdStudent;
            console.log('✅ New student record created:', studentData);
            
            // Show a message that the student was auto-created
            setMessage({ 
              type: 'info', 
              text: 'Your student profile has been set up. You can now access your exams.' 
            });
          }
        }
      }

      // Step 4: If still no student, show error
      if (!studentData) {
        setMessage({ 
          type: 'error', 
          text: 'Student profile not found. Please contact your teacher to set up your account.' 
        });
        setLoading(false);
        return;
      }

      console.log('✅ Final student data:', studentData);

      // Get class name if class_id exists
      let className = '';
      if (studentData.class_id) {
        const { data: classData, error: classError } = await supabase
          .from('classes')
          .select('name')
          .eq('id', studentData.class_id)
          .maybeSingle();

        if (classError) {
          console.warn('⚠️ Could not fetch class name:', classError);
        } else if (classData) {
          className = classData.name;
          console.log('✅ Class name loaded:', className);
        }
      }

      setStudent({
        ...studentData,
        class_name: className || studentData.class_name || undefined,
        institution_id: studentData.institution_id || profile.institution_id,
        email: studentData.email || profile.email,
        profile_id: studentData.profile_id || userId,
      });
      
      setLoading(false);
    } catch (error: any) {
      console.error('❌ Error loading student data:', error);
      setMessage({ 
        type: 'error', 
        text: error.message || 'Failed to load student data. Please try again.' 
      });
      setLoading(false);
    }
  };

  // ============================================
  // LOAD SCHOOL SETTINGS
  // ============================================
  const loadSchoolSettings = async (institutionId: string) => {
    if (!institutionId) {
      console.log('⚠️ No institution ID, cannot load school settings');
      return;
    }

    try {
      console.log('🏫 Loading school settings for institution:', institutionId);

      const { data, error } = await supabase
        .from('school_settings')
        .select('*')
        .eq('institution_id', institutionId)
        .maybeSingle();

      if (error) {
        console.error('❌ Error loading school settings:', error);
        return;
      }

      if (data) {
        console.log('✅ School settings loaded:', data);
        setSchoolSettings(data);
      } else {
        console.log('ℹ️ No school settings found, using defaults');
        const { data: instData } = await supabase
          .from('institutions')
          .select('name')
          .eq('id', institutionId)
          .maybeSingle();

        setSchoolSettings({
          id: '',
          institution_id: institutionId,
          logo_url: null,
          school_name: instData?.name || 'School',
          motto: '',
          address: '',
          phone: '',
          email: '',
          website: '',
          currency: '₦',
        });
      }
    } catch (error) {
      console.error('❌ Error loading school settings:', error);
    }
  };

  // ============================================
  // LOAD EXAMS
  // ============================================
  const loadExams = async (userId: string) => {
    if (!student?.class_id) {
      console.log('⚠️ No class ID found for student, skipping exam load');
      setLoading(false);
      return;
    }

    try {
      console.log('📚 Loading exams for student:', userId);
      console.log('📚 Class ID:', student.class_id);

      // Get all exam_class_assignments for this class
      const { data: classAssignments, error: classAssignError } = await supabase
        .from('exam_class_assignments')
        .select(`
          exam_id,
          assigned_at,
          class_id
        `)
        .eq('class_id', student.class_id);

      if (classAssignError) {
        console.error('❌ Error loading class assignments:', classAssignError);
        setLoading(false);
        return;
      }

      if (!classAssignments || classAssignments.length === 0) {
        console.log('📚 No exams assigned to this class');
        setExams([]);
        setLoading(false);
        return;
      }

      // Get unique exam IDs
      const examIds = [...new Set(classAssignments.map(item => item.exam_id))];

      // Fetch exam details
      const { data: examsData, error: examsError } = await supabase
        .from('exams')
        .select(`
          id,
          title,
          description,
          exam_type,
          total_questions,
          time_limit_minutes,
          exam_window_end,
          status
        `)
        .in('id', examIds)
        .neq('status', 'draft');

      if (examsError) {
        console.error('❌ Error loading exam details:', examsError);
        setLoading(false);
        return;
      }

      if (!examsData || examsData.length === 0) {
        console.log('📚 No exam details found');
        setExams([]);
        setLoading(false);
        return;
      }

      await processExams(examsData, userId);
      
    } catch (error) {
      console.error('❌ Error loading exams:', error);
      setLoading(false);
    }
  };

  // Process exams and get student assignments
  const processExams = async (examsData: any[], userId: string) => {
    try {
      const examIds = examsData.map(e => e.id);
      
      const { data: studentAssignments, error: studentAssignError } = await supabase
        .from('exam_assignments')
        .select(`
          id,
          exam_id,
          status,
          started_at,
          completed_at,
          time_spent_seconds,
          final_score,
          final_grade,
          grading_status,
          teacher_remarks,
          improvement_suggestions
        `)
        .eq('student_id', userId)
        .in('exam_id', examIds);

      if (studentAssignError) {
        console.error('❌ Error loading student assignments:', studentAssignError);
      }

      const assignmentMap = new Map();
      (studentAssignments || []).forEach((item: any) => {
        assignmentMap.set(item.exam_id, item);
      });

      const mappedExams = examsData.map((exam: any) => {
        const assignment = assignmentMap.get(exam.id);
        
        let status = 'assigned';
        if (assignment) {
          status = assignment.status;
        } else {
          createStudentAssignment(exam.id, userId);
        }

        return {
          ...exam,
          status: status,
          started_at: assignment?.started_at || null,
          completed_at: assignment?.completed_at || null,
          final_score: assignment?.final_score || null,
          final_grade: assignment?.final_grade || null,
          assignment_id: assignment?.id || null,
          grading_status: assignment?.grading_status || null,
          teacher_remarks: assignment?.teacher_remarks || null,
          improvement_suggestions: assignment?.improvement_suggestions || null,
        };
      });

      setExams(mappedExams);
      setLoading(false);
    } catch (error) {
      console.error('❌ Error processing exams:', error);
      setLoading(false);
    }
  };

  // Helper function to create exam assignment
  const createStudentAssignment = async (examId: string, studentId: string) => {
    try {
      const { data: existing, error: checkError } = await supabase
        .from('exam_assignments')
        .select('id')
        .eq('exam_id', examId)
        .eq('student_id', studentId)
        .maybeSingle();

      if (checkError) {
        console.error('❌ Error checking existing assignment:', checkError);
        return null;
      }

      if (existing) {
        return existing.id;
      }

      const { data: newAssignment, error: insertError } = await supabase
        .from('exam_assignments')
        .insert({
          exam_id: examId,
          student_id: studentId,
          status: 'assigned',
          assigned_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (insertError) {
        console.error('❌ Error creating student assignment:', insertError);
        return null;
      }

      return newAssignment?.id || null;
    } catch (error) {
      console.error('❌ Error creating student assignment:', error);
      return null;
    }
  };

  // ============================================
  // HANDLERS
  // ============================================

  const handleStartExam = (examId: string) => {
    const exam = exams.find(e => e.id === examId);
    if (exam?.exam_window_end && new Date(exam.exam_window_end) < new Date()) {
      setMessage({ type: 'error', text: 'This exam has expired. Please contact your teacher.' });
      return;
    }
    navigate(`/exam/take/${examId}`);
  };

  const handleViewResults = (examId: string) => {
    navigate(`/exam/results/${examId}`);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'assigned': return 'badge-warning';
      case 'in_progress': return 'badge-info';
      case 'submitted': return 'badge-secondary';
      case 'graded': return 'badge-success';
      case 'expired': return 'badge-danger';
      default: return 'badge-secondary';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'assigned': return '📋 Not Started';
      case 'in_progress': return '⏳ In Progress';
      case 'submitted': return '📤 Submitted';
      case 'graded': return '✅ Graded';
      case 'expired': return '⏰ Expired';
      default: return status;
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/student/login');
  };

  const handleGenerateParentCode = async () => {
    if (!student) return;
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    try {
      const { error } = await supabase
        .from('students')
        .update({ parent_access_code: code })
        .eq('id', student.id);

      if (error) throw error;
      setStudent({ ...student, parent_access_code: code });
      showMessage('success', `✅ Parent Access Code generated: ${code}`);
    } catch (error: any) {
      showMessage('error', `Failed to generate code: ${error.message}`);
    }
  };

  const showMessage = (type: string, text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  // ============================================
  // RENDER
  // ============================================

  if (loading) {
    return (
      <div className="student-dashboard-loading">
        <div className="spinner"></div>
        <p>Loading your dashboard...</p>
      </div>
    );
  }

  const activeExams = exams.filter(e => e.status === 'assigned' || e.status === 'in_progress');
  const completedExams = exams.filter(e => 
    (e.status === 'submitted' || e.status === 'graded') && 
    e.grading_status === 'approved'
  );

  if (!student) {
    return (
      <div className="student-dashboard-error">
        <div className="error-container">
          <div className="error-icon">❌</div>
          <h2>Student Profile Not Found</h2>
          <p>We couldn't find your student profile. This could be because:</p>
          <ul>
            <li>Your account hasn't been linked to a student record yet</li>
            <li>Your teacher hasn't completed your registration</li>
            <li>There was an issue with your account setup</li>
          </ul>
          <p>Please contact your teacher or school administrator for assistance.</p>
          <button 
            className="btn-primary" 
            onClick={() => navigate('/student/login')}
            style={{ marginTop: '16px' }}
          >
            Go Back to Login
          </button>
          <button 
            className="btn-secondary" 
            onClick={() => {
              loadingAttempted.current = false;
              window.location.reload();
            }}
            style={{ marginTop: '8px', marginLeft: '8px' }}
          >
            🔄 Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="student-dashboard">
      <div className="dashboard-container">
        {/* Header */}
        <div className="dashboard-header">
          <div className="dashboard-header-left">
            {schoolSettings?.logo_url ? (
              <img
                src={schoolSettings.logo_url}
                alt="School Logo"
                className="school-logo-header"
                style={{
                  width: '50px',
                  height: '50px',
                  objectFit: 'contain',
                  borderRadius: '8px',
                }}
              />
            ) : (
              <div className="school-logo-placeholder" style={{ fontSize: '2rem' }}>
                🏫
              </div>
            )}
            
            <div className="header-text">
              <h1 style={{ margin: 0, fontSize: '1.4rem' }}>
                {schoolSettings?.school_name || 'Student Portal'}
              </h1>
              
              {schoolSettings?.motto && (
                <p className="school-motto" style={{
                  fontSize: '0.85rem',
                  color: '#6b7a8f',
                  fontStyle: 'italic',
                  margin: '2px 0 4px 0'
                }}>
                  ✨ {schoolSettings.motto}
                </p>
              )}
              
              <p className="dashboard-subtitle" style={{
                fontSize: '0.85rem',
                color: '#475569',
                margin: 0
              }}>
                Welcome, {student?.first_name} {student?.last_name}!
                <span className="student-id-badge" style={{
                  marginLeft: '8px',
                  padding: '2px 10px',
                  background: '#e0f2fe',
                  borderRadius: '999px',
                  fontSize: '0.7rem',
                  fontWeight: '600',
                  color: '#0369a1'
                }}>
                  {student?.student_id}
                </span>
                {student?.class_name && (
                  <span className="class-badge" style={{
                    marginLeft: '8px',
                    padding: '2px 10px',
                    background: '#fef3c7',
                    borderRadius: '999px',
                    fontSize: '0.7rem',
                    fontWeight: '600',
                    color: '#92400e'
                  }}>
                    📚 {student.class_name}
                  </span>
                )}
              </p>
            </div>
          </div>
          
          <div className="user-actions">
            <button 
              className="parent-code-btn" 
              onClick={() => setShowParentCode(!showParentCode)}
              title="Parent Access Code"
              style={{
                padding: '8px 12px',
                background: '#f3e8ff',
                border: 'none',
                borderRadius: '8px',
                fontSize: '1.2rem',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#e9d5ff'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#f3e8ff'; }}
            >
              👪
            </button>
            <button 
              onClick={handleLogout} 
              className="logout-btn"
              style={{
                padding: '8px 16px',
                background: '#fee2e2',
                color: '#dc2626',
                border: 'none',
                borderRadius: '8px',
                fontWeight: '600',
                cursor: 'pointer',
                fontFamily: '"Times New Roman", Times, serif',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#fecaca'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#fee2e2'; }}
            >
              🚪 Logout
            </button>
          </div>
        </div>

        {/* Parent Access Code */}
        {showParentCode && (
          <div className="parent-code-section">
            <div className="parent-code-card">
              <h4>👪 Parent Access Code</h4>
              <p>Share this code with your parents to view your results.</p>
              {student?.parent_access_code ? (
                <div className="code-display">
                  <code>{student.parent_access_code}</code>
                  <button 
                    className="btn-sm btn-secondary"
                    onClick={() => {
                      navigator.clipboard.writeText(student.parent_access_code || '');
                      showMessage('success', '✅ Code copied to clipboard!');
                    }}
                  >
                    📋 Copy
                  </button>
                </div>
              ) : (
                <button className="btn-primary btn-sm" onClick={handleGenerateParentCode}>
                  Generate Code
                </button>
              )}
            </div>
          </div>
        )}

        {/* Message */}
        {message && (
          <div className={`alert alert-${message.type}`}>
            {message.text}
            <button className="alert-close" onClick={() => setMessage(null)}>✕</button>
          </div>
        )}

        {/* Stats */}
        <div className="stats-grid">
          <div className="stat-card">
            <span className="stat-value">{activeExams.length}</span>
            <span className="stat-label">📝 Pending Exams</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{completedExams.length}</span>
            <span className="stat-label">✅ Completed Exams</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">
              {completedExams.length > 0
                ? Math.round(completedExams.reduce((sum, e) => sum + (e.final_score || 0), 0) / completedExams.length)
                : '-'}%
            </span>
            <span className="stat-label">📊 Average Score</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">
              {exams.filter(e => e.status === 'submitted' || e.status === 'graded').length - completedExams.length}
            </span>
            <span className="stat-label">⏳ Pending Approval</span>
          </div>
        </div>

        {/* BB EDTECH AI Promotion */}
        <div className="bbedtech-promo">
          <div className="promo-content">
            <div className="promo-icon">🧠</div>
            <div className="promo-text">
              <h3>Prepare for your forthcoming exams with BB EDTECH AI</h3>
              <p>AI-powered learning assistant to help you master any subject.</p>
              <a 
                href="https://https://bbedtech.vercel.app/" 
                target="_blank" 
                rel="noopener noreferrer"
                className="promo-link"
              >
                Visit BB EDTECH AI → 
              </a>
            </div>
          </div>
        </div>

        {/* Active Exams */}
        <div className="dashboard-section">
          <h2>📝 Available Exams</h2>
          {activeExams.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">🎉</div>
              <p>No pending exams. Check back later!</p>
              <p className="empty-sub">Meanwhile, prepare with <a href="https://https://bbedtech.vercel.app/" target="_blank" rel="noopener noreferrer">BB EDTECH AI</a></p>
            </div>
          ) : (
            <div className="exams-grid">
              {activeExams.map((exam) => {
                const isExpired = exam.exam_window_end && new Date(exam.exam_window_end) < new Date();
                return (
                  <div key={exam.id} className={`exam-card ${isExpired ? 'expired' : ''}`}>
                    <div className="exam-card-header">
                      <h3>{exam.title}</h3>
                      <span className={`badge ${getStatusBadge(exam.status)}`}>
                        {getStatusLabel(exam.status)}
                      </span>
                    </div>
                    <p className="exam-description">{exam.description || 'No description'}</p>
                    <div className="exam-details">
                      <span>📚 {exam.total_questions} questions</span>
                      <span>⏱️ {exam.time_limit_minutes} min</span>
                      <span>📊 {exam.exam_type}</span>
                    </div>
                    {exam.exam_window_end && (
                      <div className={`exam-deadline ${isExpired ? 'expired' : ''}`}>
                        {isExpired ? '⏰ Expired' : `⏰ Due: ${new Date(exam.exam_window_end).toLocaleDateString()}`}
                      </div>
                    )}
                    <button
                      className={`btn-start ${isExpired ? 'disabled' : ''}`}
                      onClick={() => handleStartExam(exam.id)}
                      disabled={isExpired}
                    >
                      {isExpired ? '⏰ Expired' : exam.status === 'in_progress' ? '▶️ Continue Exam' : '🚀 Start Exam'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Completed Exams */}
        <div className="dashboard-section">
          <h2>📊 Completed Exams</h2>
          {completedExams.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📝</div>
              <p>
                {exams.filter(e => e.status === 'submitted' || e.status === 'graded').length > 0 
                  ? '⏳ Your results are pending teacher approval. Please check back later.' 
                  : 'No completed exams yet.'}
              </p>
              {exams.filter(e => e.status === 'submitted' || e.status === 'graded').length > 0 && (
                <p className="empty-sub">Teachers are reviewing your submissions. You will be notified when results are available.</p>
              )}
            </div>
          ) : (
            <div className="exams-grid">
              {completedExams.map((exam) => (
                <div key={exam.id} className="exam-card completed">
                  <div className="exam-card-header">
                    <h3>{exam.title}</h3>
                    <span className={`badge ${getStatusBadge(exam.status)}`}>
                      {getStatusLabel(exam.status)}
                    </span>
                    {exam.grading_status === 'approved' && (
                      <span className="badge badge-success">✅ Approved</span>
                    )}
                  </div>
                  <div className="exam-result">
                    <span className="score">{exam.final_score || 0}%</span>
                    <span className="grade">{exam.final_grade || 'N/A'}</span>
                  </div>
                  <div className="exam-details">
                    <span>📚 {exam.total_questions} questions</span>
                    <span>⏱️ {exam.time_limit_minutes} min</span>
                  </div>
                  {exam.teacher_remarks && (
                    <div className="teacher-remarks-preview">
                      <span className="remarks-label">👨‍🏫 Teacher:</span>
                      <span className="remarks-text">{exam.teacher_remarks.substring(0, 60)}...</span>
                    </div>
                  )}
                  <button
                    className="btn-secondary btn-view"
                    onClick={() => handleViewResults(exam.id)}
                  >
                    📋 View Results
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pending Approval Section */}
        {exams.filter(e => (e.status === 'submitted' || e.status === 'graded') && e.grading_status !== 'approved').length > 0 && (
          <div className="dashboard-section pending-approval">
            <h2>⏳ Pending Approval</h2>
            <div className="pending-info">
              <p>Your following exams have been submitted and are waiting for teacher approval:</p>
              <ul className="pending-exams-list">
                {exams
                  .filter(e => (e.status === 'submitted' || e.status === 'graded') && e.grading_status !== 'approved')
                  .map(e => (
                    <li key={e.id}>
                      <span className="exam-title">{e.title}</span>
                      <span className="exam-status-pending">⏳ Pending Review</span>
                      {e.grading_status === 'ai_graded' && (
                        <span className="exam-badge-ai">🤖 AI Graded</span>
                      )}
                    </li>
                  ))}
              </ul>
              <p className="pending-note">Results will appear here once your teacher approves them.</p>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="footer-promo">
          <p>💡 Prepare for your next exam with <a href="https://https://bbedtech.vercel.app/" target="_blank" rel="noopener noreferrer">BB EDTECH AI</a> - Your AI-powered learning companion.</p>
        </div>
      </div>
    </div>
  );
};