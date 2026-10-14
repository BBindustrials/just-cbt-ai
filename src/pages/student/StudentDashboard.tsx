/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, withTimeout } from '../../services/supabase/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import './StudentDashboard.css';

interface Student {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  class_name?: string;
  student_type: 'secondary' | 'university';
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

type Tab = 'overview' | 'exams' | 'completed' | 'pending';

export const StudentDashboard = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading, authReady } = useAuth();

  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [student, setStudent] = useState<Student | null>(null);
  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);
  const loadingAttempted = useRef(false);

  // ============================================
  // REDIRECT IF NOT LOGGED IN
  // ============================================
  useEffect(() => {
    if (!authLoading && authReady && !user) {
      navigate('/student/login', { replace: true });
    }
  }, [authLoading, authReady, user, navigate]);

  // ============================================
  // LOAD DATA (uses context user — no fresh auth calls)
  // ============================================
  useEffect(() => {
    if (loadingAttempted.current) return;
    if (authLoading || !authReady) return; // wait for auth to settle
    if (!user?.id) return; // no user, redirect handled above

    loadingAttempted.current = true;
    loadStudentData(user.id);
  }, [authLoading, authReady, user?.id]);

  // ============================================
  // LOAD SCHOOL SETTINGS WHEN STUDENT IS READY
  // ============================================
  useEffect(() => {
    if (student?.institution_id) {
      loadSchoolSettings(student.institution_id);
    }
  }, [student?.institution_id]);

  // ============================================
  // LOAD EXAMS WHEN STUDENT CLASS IS READY
  // ============================================
  useEffect(() => {
    if (student?.class_id && user?.id) {
      loadExams(user.id);
    } else if (student && !student.class_id) {
      // Student has no class — nothing to load
      setExams([]);
      setLoading(false);
    }
  }, [student?.class_id, user?.id]);

  // ============================================
  // LOAD STUDENT DATA - WITH AUTO-CREATION
  // ============================================
  const loadStudentData = async (userId: string) => {
    try {
      console.log('🔍 Loading student data for user:', userId);

      const { data: profile, error: profileError } = await withTimeout(
        supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
        20000,
        'Load student profile'
      );

      if (profileError) {
        console.error('❌ Profile error:', profileError);
        throw new Error('Could not load your profile. Please contact support.');
      }

      if (!profile) {
        throw new Error('Your account is not fully set up. Please contact your teacher.');
      }

      console.log('✅ Profile loaded:', profile);

      // Try to find student by profile_id
      let { data: studentData } = await withTimeout(
        supabase.from('students').select('*').eq('profile_id', userId).maybeSingle(),
        20000,
        'Load student record'
      );

      // Fallback: try by email
      if (!studentData && profile.email) {
        const { data: emailStudent } = await withTimeout(
          supabase.from('students').select('*').eq('email', profile.email).maybeSingle(),
          20000,
          'Find student by email'
        );

        if (emailStudent) {
          const { error: updateError } = await withTimeout(
            supabase
              .from('students')
              .update({ profile_id: userId })
              .eq('id', emailStudent.id),
            20000,
            'Link student to profile'
          );

          if (!updateError) {
            studentData = { ...emailStudent, profile_id: userId };
          }
        }
      }

      // Still no student — create one
      if (!studentData) {
        const schoolCode = 'SCH';
        const randomNum = Math.floor(1000 + Math.random() * 9000);
        const studentId = `${schoolCode}-${randomNum}`;

        const { data: createdStudent, error: createError } = await withTimeout(
          supabase
            .from('students')
            .insert({
              profile_id: userId,
              student_id: studentId,
              first_name: profile.first_name || 'Student',
              last_name: profile.last_name || '',
              email: profile.email || '',
              institution_id: profile.institution_id || null,
              student_type: 'secondary',
              is_active: true,
              created_at: new Date().toISOString(),
            })
            .select()
            .maybeSingle(),
          20000,
          'Create student record'
        );

        if (createError || !createdStudent) {
          throw new Error(
            'Could not create your student profile. Please contact your teacher.'
          );
        }

        studentData = createdStudent;

        setMessage({
          type: 'info',
          text: 'Your student profile has been set up. You can now access your exams.',
        });
      }

      // Fetch class name
      let className = '';
      if (studentData.class_id) {
        const { data: classData } = await withTimeout(
          supabase.from('classes').select('name').eq('id', studentData.class_id).maybeSingle(),
          20000,
          'Load class name'
        );
        if (classData) className = classData.name;
      }

      setStudent({
        ...studentData,
        class_name: className || studentData.class_name || undefined,
        institution_id: studentData.institution_id || profile.institution_id,
        email: studentData.email || profile.email,
        profile_id: studentData.profile_id || userId,
      });
    } catch (error: any) {
      console.error('❌ Error loading student data:', error);
      setMessage({
        type: 'error',
        text: error.message || 'Failed to load student data. Please try again.',
      });
      setLoading(false);
    }
  };

  // ============================================
  // LOAD SCHOOL SETTINGS
  // ============================================
  const loadSchoolSettings = async (institutionId: string) => {
    try {
      const { data, error } = await withTimeout(
        supabase.from('school_settings').select('*').eq('institution_id', institutionId).maybeSingle(),
        20000,
        'Load school settings'
      );

      if (error) {
        console.error('❌ Error loading school settings:', error);
        return;
      }

      if (data) {
        setSchoolSettings(data);
      } else {
        const { data: instData } = await withTimeout(
          supabase.from('institutions').select('name').eq('id', institutionId).maybeSingle(),
          20000,
          'Load institution name'
        );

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
    if (!student?.class_id) return;

    try {
      console.log('📚 Loading exams for class:', student.class_id);

      // Step 1: Get exams assigned to this class
      const { data: classAssignments, error: classAssignError } = await withTimeout(
        supabase
          .from('exam_class_assignments')
          .select('exam_id')
          .eq('class_id', student.class_id),
        20000,
        'Load class exam assignments'
      );

      if (classAssignError) {
        console.error('❌ Error loading class assignments:', classAssignError);
        setExams([]);
        setLoading(false);
        return;
      }

      if (!classAssignments || classAssignments.length === 0) {
        console.log('📚 No exams assigned to this class');
        setExams([]);
        setLoading(false);
        return;
      }

      const examIds = [...new Set(classAssignments.map((a) => a.exam_id))];

      // Step 2: Fetch exam details (exclude drafts)
      const { data: examsData, error: examsError } = await withTimeout(
        supabase
          .from('exams')
          .select(
            'id, title, description, exam_type, total_questions, time_limit_minutes, exam_window_end, status'
          )
          .in('id', examIds)
          .neq('status', 'draft'),
        20000,
        'Load exam details'
      );

      if (examsError) {
        console.error('❌ Error loading exam details:', examsError);
        setExams([]);
        setLoading(false);
        return;
      }

      if (!examsData || examsData.length === 0) {
        setExams([]);
        setLoading(false);
        return;
      }

      // Step 3: Fetch this student's assignments for those exams
      const { data: studentAssignments } = await withTimeout(
        supabase
          .from('exam_assignments')
          .select(
            'id, exam_id, status, started_at, completed_at, final_score, final_grade, grading_status, teacher_remarks, improvement_suggestions'
          )
          .eq('student_id', userId)
          .in('exam_id', examIds),
        20000,
        'Load student exam assignments'
      );

      const assignmentMap = new Map<string, any>();
      (studentAssignments || []).forEach((a: any) => {
        assignmentMap.set(a.exam_id, a);
      });

      const mapped: Exam[] = examsData.map((exam: any) => {
        const assignment = assignmentMap.get(exam.id);
        return {
          ...exam,
          status: assignment?.status || 'assigned',
          final_score: assignment?.final_score ?? undefined,
          final_grade: assignment?.final_grade ?? undefined,
          assignment_id: assignment?.id,
          grading_status: assignment?.grading_status ?? undefined,
          teacher_remarks: assignment?.teacher_remarks ?? undefined,
          improvement_suggestions: assignment?.improvement_suggestions ?? undefined,
        };
      });

      setExams(mapped);
      setLoading(false);
    } catch (error) {
      console.error('❌ Error loading exams:', error);
      setExams([]);
      setLoading(false);
    }
  };

  // ============================================
  // HANDLERS
  // ============================================
  const handleStartExam = (examId: string) => {
    const exam = exams.find((e) => e.id === examId);
    if (exam?.exam_window_end && new Date(exam.exam_window_end) < new Date()) {
      setMessage({
        type: 'error',
        text: 'This exam has expired. Please contact your teacher.',
      });
      return;
    }
    navigate(`/exam/take/${examId}`);
  };

  const handleViewResults = (examId: string) => {
    navigate(`/exam/results/${examId}`);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'assigned':
        return 'badge-warning';
      case 'in_progress':
        return 'badge-info';
      case 'submitted':
        return 'badge-secondary';
      case 'graded':
        return 'badge-success';
      case 'expired':
        return 'badge-danger';
      default:
        return 'badge-secondary';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'assigned':
        return '📋 Not Started';
      case 'in_progress':
        return '⏳ In Progress';
      case 'submitted':
        return '📤 Submitted';
      case 'graded':
        return '✅ Graded';
      case 'expired':
        return '⏰ Expired';
      default:
        return status;
    }
  };

  const handleLogout = async () => {
    try {
      await withTimeout(supabase.auth.signOut(), 8000, 'Sign out');
    } catch (err) {
      console.warn('Sign out timed out:', err);
    } finally {
      navigate('/student/login');
    }
  };

  const showMessage = (type: string, text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  // ============================================
  // COMPUTED
  // ============================================
  const activeExams = exams.filter(
    (e) => e.status === 'assigned' || e.status === 'in_progress'
  );
  const completedExams = exams.filter(
    (e) =>
      (e.status === 'submitted' || e.status === 'graded') &&
      e.grading_status === 'approved'
  );
  const pendingExams = exams.filter(
    (e) =>
      (e.status === 'submitted' || e.status === 'graded') &&
      e.grading_status !== 'approved'
  );

  const averageScore =
    completedExams.length > 0
      ? Math.round(
          completedExams.reduce((sum, e) => sum + (e.final_score || 0), 0) /
            completedExams.length
        )
      : null;

  // ============================================
  // RENDER: LOADING
  // ============================================
  if (authLoading || !authReady || loading) {
    return (
      <div className="student-dashboard-loading">
        <div className="spinner"></div>
        <p>Loading your dashboard...</p>
      </div>
    );
  }

  // ============================================
  // RENDER: NO STUDENT
  // ============================================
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

  // ============================================
  // SIDEBAR TABS
  // ============================================
  type SidebarTab = { id: Tab; label: string; icon: string; badge?: number };
  type SidebarGroup = { label: string; tabs: SidebarTab[] };

  const sidebarGroups: SidebarGroup[] = [
    {
      label: 'Main',
      tabs: [{ id: 'overview', label: 'Overview', icon: '📊' }],
    },
    {
      label: 'Exams',
      tabs: [
        {
          id: 'exams',
          label: 'Available Exams',
          icon: '📝',
          badge: activeExams.length,
        },
        {
          id: 'completed',
          label: 'Completed Exams',
          icon: '✅',
          badge: completedExams.length,
        },
        {
          id: 'pending',
          label: 'Pending Approval',
          icon: '⏳',
          badge: pendingExams.length,
        },
      ],
    },
  ];

  const isOverview = activeTab === 'overview';
  const activeTabMeta = sidebarGroups
    .flatMap((g) => g.tabs)
    .find((t) => t.id === activeTab);

  // ============================================
  // RENDER HELPERS
  // ============================================
  const renderExamCard = (exam: Exam, isCompleted = false) => {
    const isExpired =
      exam.exam_window_end && new Date(exam.exam_window_end) < new Date();

    return (
      <div
        key={exam.id}
        className={`exam-card ${isExpired && !isCompleted ? 'expired' : ''} ${
          isCompleted ? 'completed' : ''
        }`}
      >
        <div className="exam-card-header">
          <h3>{exam.title}</h3>
          <span className={`badge ${getStatusBadge(exam.status)}`}>
            {getStatusLabel(exam.status)}
          </span>
          {isCompleted && exam.grading_status === 'approved' && (
            <span className="badge badge-success">✅ Approved</span>
          )}
        </div>
        <p className="exam-description">{exam.description || 'No description'}</p>

        {isCompleted && (
          <div className="exam-result">
            <span className="score">{exam.final_score || 0}%</span>
            <span className="grade">{exam.final_grade || 'N/A'}</span>
          </div>
        )}

        <div className="exam-details">
          <span>📚 {exam.total_questions} questions</span>
          <span>⏱️ {exam.time_limit_minutes} min</span>
          {!isCompleted && <span>📊 {exam.exam_type}</span>}
        </div>

        {!isCompleted && exam.exam_window_end && (
          <div className={`exam-deadline ${isExpired ? 'expired' : ''}`}>
            {isExpired
              ? '⏰ Expired'
              : `⏰ Due: ${new Date(exam.exam_window_end).toLocaleDateString()}`}
          </div>
        )}

        {isCompleted && exam.teacher_remarks && (
          <div className="teacher-remarks-preview">
            <span className="remarks-label">👨‍🏫 Teacher:</span>
            <span className="remarks-text">
              {exam.teacher_remarks.substring(0, 60)}...
            </span>
          </div>
        )}

        {isCompleted ? (
          <button
            className="btn-secondary btn-view"
            onClick={() => handleViewResults(exam.id)}
          >
            📋 View Results
          </button>
        ) : (
          <button
            className={`btn-start ${isExpired ? 'disabled' : ''}`}
            onClick={() => handleStartExam(exam.id)}
            disabled={isExpired}
          >
            {isExpired
              ? '⏰ Expired'
              : exam.status === 'in_progress'
              ? '▶️ Continue Exam'
              : '🚀 Start Exam'}
          </button>
        )}
      </div>
    );
  };

  const renderEmptyState = (icon: string, text: string, sub?: string) => (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <p>{text}</p>
      {sub && <p className="empty-sub">{sub}</p>}
    </div>
  );

  // ============================================
  // RENDER
  // ============================================
  return (
    <div className="student-dashboard">
      {/* ================= HEADER ================= */}
      <header className="dashboard-header">
        <div className="dashboard-header-left">
          <button
            className="icon-btn"
            onClick={() => setSidebarOpen((o) => !o)}
            aria-label="Toggle sidebar"
          >
            ☰
          </button>

          {schoolSettings?.logo_url ? (
            <img
              src={schoolSettings.logo_url}
              alt="School Logo"
              className="school-logo-header"
            />
          ) : (
            <div className="school-logo-placeholder">🏫</div>
          )}

          <div className="header-text">
            <h1>{schoolSettings?.school_name || 'Student Portal'}</h1>
            {schoolSettings?.motto && (
              <p className="school-motto">✨ {schoolSettings.motto}</p>
            )}
            <p className="dashboard-subtitle">
              Welcome, {student.first_name} {student.last_name}
              <span className="student-id-badge">{student.student_id}</span>
              {student.class_name && (
                <span className="class-badge">📚 {student.class_name}</span>
              )}
            </p>
          </div>
        </div>

        <div className="dashboard-header-right">
          <div className="user-info">
            <span className="user-name">
              👤 {student.first_name} {student.last_name}
            </span>
            <span className="role-badge">Student</span>
            <button onClick={handleLogout} className="logout-btn">
              🚪 Logout
            </button>
          </div>
        </div>
      </header>

      {/* ================= SHELL ================= */}
      <div className="dashboard-shell">
        {/* --------- SIDEBAR --------- */}
        <aside className={`dashboard-sidebar ${sidebarOpen ? 'open' : ''}`}>
          {sidebarGroups.map((group) => (
            <div key={group.label} className="sidebar-group">
              <div className="sidebar-group-label">{group.label}</div>
              {group.tabs.map((tab) => (
                <button
                  key={tab.id}
                  className={`sidebar-tab ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSidebarOpen(false);
                  }}
                >
                  <span className="sidebar-icon">{tab.icon}</span>
                  <span>{tab.label}</span>
                  {tab.badge != null && tab.badge > 0 && (
                    <span className="tab-badge">{tab.badge}</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </aside>

        {/* --------- MAIN --------- */}
        <main className="dashboard-main">
          {/* MESSAGE */}
          {message && (
            <div className={`alert alert-${message.type}`}>
              {message.text}
              <button className="alert-close" onClick={() => setMessage(null)}>
                ✕
              </button>
            </div>
          )}

          {/* ================= OVERVIEW ================= */}
          {isOverview && (
            <>
              {/* BB EDTECH AI Promo */}
              <div className="bbedtech-promo">
                <div className="promo-content">
                  <div className="promo-icon">🧠</div>
                  <div className="promo-text">
                    <h3>Prepare for your forthcoming exams with BB EDTECH AI</h3>
                    <p>AI-powered learning assistant to help you master any subject.</p>
                  </div>
                  <a
                    href="https://bbedtech.vercel.app/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="promo-link"
                  >
                    Visit BB EDTECH AI →
                  </a>
                </div>
              </div>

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
                    {averageScore !== null ? `${averageScore}%` : '-'}
                  </span>
                  <span className="stat-label">📊 Average Score</span>
                </div>
                <div className="stat-card">
                  <span className="stat-value">{pendingExams.length}</span>
                  <span className="stat-label">⏳ Pending Approval</span>
                </div>
              </div>

              {/* Preview: next 3 active exams */}
              <div className="dashboard-section">
                <h2>📝 Your Next Exams</h2>
                {activeExams.length === 0 ? (
                  renderEmptyState(
                    '🎉',
                    'No pending exams. Check back later!',
                    'Meanwhile, prepare with BB EDTECH AI'
                  )
                ) : (
                  <div className="exams-grid">
                    {activeExams.slice(0, 3).map((exam) => renderExamCard(exam))}
                  </div>
                )}
                {activeExams.length > 3 && (
                  <button
                    className="btn-secondary"
                    style={{ marginTop: 16 }}
                    onClick={() => setActiveTab('exams')}
                  >
                    View all {activeExams.length} exams →
                  </button>
                )}
              </div>
            </>
          )}

          {/* ================= DEDICATED PAGES ================= */}
          {!isOverview && (
            <>
              <div className="subpage-header">
                <button
                  className="subpage-back"
                  onClick={() => setActiveTab('overview')}
                >
                  ← Back
                </button>
                <h2 className="subpage-title">
                  {activeTabMeta?.icon} {activeTabMeta?.label}
                </h2>
              </div>

              {/* ---------- AVAILABLE EXAMS ---------- */}
              {activeTab === 'exams' && (
                <div className="dashboard-section">
                  <h2>📝 Available Exams</h2>
                  {activeExams.length === 0 ? (
                    renderEmptyState(
                      '🎉',
                      'No pending exams. Check back later!',
                      'Meanwhile, prepare with BB EDTECH AI'
                    )
                  ) : (
                    <div className="exams-grid">
                      {activeExams.map((exam) => renderExamCard(exam))}
                    </div>
                  )}
                </div>
              )}

              {/* ---------- COMPLETED EXAMS ---------- */}
              {activeTab === 'completed' && (
                <div className="dashboard-section">
                  <h2>✅ Completed Exams</h2>
                  {completedExams.length === 0 ? (
                    renderEmptyState(
                      '📝',
                      pendingExams.length > 0
                        ? 'Your results are pending teacher approval. Please check back later.'
                        : 'No completed exams yet.',
                      pendingExams.length > 0
                        ? 'Teachers are reviewing your submissions. You will be notified when results are available.'
                        : undefined
                    )
                  ) : (
                    <div className="exams-grid">
                      {completedExams.map((exam) => renderExamCard(exam, true))}
                    </div>
                  )}
                </div>
              )}

              {/* ---------- PENDING APPROVAL ---------- */}
              {activeTab === 'pending' && (
                <div className="dashboard-section pending-approval">
                  <h2>⏳ Pending Approval</h2>
                  {pendingExams.length === 0 ? (
                    renderEmptyState(
                      '✅',
                      'You have no exams pending approval.',
                      'Results will appear here once your teacher approves them.'
                    )
                  ) : (
                    <div className="pending-info">
                      <p>
                        Your following exams have been submitted and are waiting for
                        teacher approval:
                      </p>
                      <ul className="pending-exams-list">
                        {pendingExams.map((e) => (
                          <li key={e.id}>
                            <span className="exam-title">{e.title}</span>
                            <span className="exam-status-pending">
                              ⏳ Pending Review
                            </span>
                            {e.grading_status === 'ai_graded' && (
                              <span className="exam-badge-ai">🤖 AI Graded</span>
                            )}
                          </li>
                        ))}
                      </ul>
                      <p className="pending-note">
                        Results will appear here once your teacher approves them.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* ================= FOOTER PROMO ================= */}
          <div className="footer-promo">
            <p>
              💡 Prepare for your next exam with{' '}
              <a
                href="https://bbedtech.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
              >
                BB EDTECH AI
              </a>{' '}
              - Your AI-powered learning companion.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
};