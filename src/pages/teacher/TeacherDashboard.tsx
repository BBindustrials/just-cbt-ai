/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { QuestionBank } from './QuestionBank';
import { LessonNoteManager, LessonNoteManagerRef } from './LessonNoteManager';
import { LessonPlanManager, LessonPlanManagerRef } from './LessonPlanManager';
import { MarkdownRenderer } from '../../components/common/MarkdownRenderer';
import { aiService } from '../../services/ai/aiService';
import { ExamManager } from './ExamManager';
import { TeacherTheoryReview } from './TeacherTheoryReview';
import { AttendanceScanner } from './AttendanceScanner';
import { TeacherAttendance } from './TeacherAttendance';
import './TeacherDashboard.css';

// ============================================
// INTERFACES
// ============================================

interface Institution {
  id: string;
  name: string;
  abbreviation: string;
  type: 'secondary' | 'university' | 'polytechnic' | 'college';
}

interface SchoolSettings {
  id: string;
  logo_url: string | null;
  school_name: string;
  motto: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  currency: string;
}

interface Assignment {
  id: string;
  teacher_id: string;
  class_id?: string;
  course_id?: string;
  subject_id?: string;
  academic_session_id: string;
  academic_session?: { name: string };
  class?: { id: string; name: string; level?: string; stream?: string };
  subject?: { id: string; name: string; code: string };
  course?: { id: string; code: string; title: string };
}

interface Student {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  email?: string;
  gender?: string;
  class_id?: string;
  class_name?: string;
  department_name?: string;
  level_name?: string;
  is_active: boolean;
}

interface Message {
  type: 'success' | 'error' | 'info' | 'warning';
  text: string;
}

interface LessonNoteInsert {
  institution_id: string;
  created_by: string;
  title: string;
  topic: string;
  content: string;
  duration_minutes: number | null;
  ai_generated: boolean;
  generation_config: any;
  is_published: boolean;
}

interface TodayStatus {
  id: string;
  check_in_at: string | null;
  check_out_at: string | null;
  status: string;
  minutes_late: number;
  minutes_early_leave: number;
}

// ============================================
// MAIN COMPONENT
// ============================================

export const TeacherDashboard = () => {
  const navigate = useNavigate();
  const { user, userRole, signOut } = useAuth();
  const isTeacher = userRole === 'teacher';
  const isLecturer = userRole === 'lecturer';
  const roleLabel = isTeacher ? 'Teacher' : 'Lecturer';

  // Refs for accessing child methods (credits + refresh)
  const lessonNoteManagerRef = useRef<LessonNoteManagerRef>(null);
  const lessonPlanManagerRef = useRef<LessonPlanManagerRef>(null);

  // ============ STATE ============
  type Tab =
    | 'overview'
    | 'class-students'
    | 'check-in'
    | 'my-attendance'
    | 'question-bank'
    | 'lesson-notes'
    | 'lesson-plans'
    | 'create-exam'
    | 'grade-exam';

  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(true);
  const [institution, setInstitution] = useState<Institution | null>(null);
  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [message, setMessage] = useState<Message | null>(null);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [classNames, setClassNames] = useState<string[]>([]);
  const [creditBalance, setCreditBalance] = useState<number>(0);
  const [loadingBalance, setLoadingBalance] = useState(false);

  // Attendance state
  const [todayStatus, setTodayStatus] = useState<TodayStatus | null>(null);

  // Generation states
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [generationType, setGenerationType] = useState<'lesson_note' | 'lesson_plan' | 'mcq' | 'theory'>('lesson_note');
  const [generating, setGenerating] = useState(false);
  const [generatedContent, setGeneratedContent] = useState<string | null>(null);
  const [showGeneratedPreview, setShowGeneratedPreview] = useState(false);
  const [genConfig, setGenConfig] = useState({
    topic: '',
    courseName: '',
    classLevel: '',
    duration: 45,
    numberOfQuestions: 5,
    difficulty: 'Medium' as 'Easy' | 'Medium' | 'Hard' | 'Expert',
    keywords: '',
    additionalInstructions: '',
    examStandard: 'WAEC' as 'WAEC' | 'NECO' | 'JAMB' | 'University' | 'Professional',
  });

  // ============================================
  // LOAD CREDIT BALANCE
  // ============================================
  const loadCreditBalance = useCallback(async () => {
    if (!institution?.id) return;
    setLoadingBalance(true);
    try {
      const { data, error } = await supabase
        .from('credits')
        .select('balance')
        .eq('institution_id', institution.id)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') throw error;
      setCreditBalance(data?.balance || 0);
    } catch (error) {
      console.error('Error loading credit balance:', error);
    } finally {
      setLoadingBalance(false);
    }
  }, [institution?.id]);

  // ============================================
  // LOAD SCHOOL SETTINGS
  // ============================================
  const loadSchoolSettings = useCallback(
    async (instId: string) => {
      if (!instId) return;
      try {
        const { data, error } = await supabase
          .from('school_settings')
          .select('*')
          .eq('institution_id', instId)
          .maybeSingle();

        if (error) {
          console.error('❌ Error loading school settings:', error);
          return;
        }

        if (data) {
          setSchoolSettings(data);
        } else {
          setSchoolSettings({
            id: '',
            logo_url: null,
            school_name: institution?.name || 'School',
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
    },
    [institution?.name]
  );

  // ============================================
  // LOAD INSTITUTION
  // ============================================
  const loadInstitution = useCallback(async () => {
    if (!user?.id) return;
    try {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('institution_id')
        .eq('id', user.id)
        .single();

      if (profileError) {
        console.error('❌ Error loading profile:', profileError);
        return;
      }

      if (profile?.institution_id) {
        const { data: inst, error: instError } = await supabase
          .from('institutions')
          .select('*')
          .eq('id', profile.institution_id)
          .single();

        if (instError) {
          console.error('❌ Error loading institution:', instError);
          return;
        }

        setInstitution(inst);
        await loadSchoolSettings(profile.institution_id);

        const { data: creditData } = await supabase
          .from('credits')
          .select('balance')
          .eq('institution_id', profile.institution_id)
          .maybeSingle();
        setCreditBalance(creditData?.balance || 0);
      }
    } catch (error) {
      console.error('❌ Error loading institution:', error);
    }
  }, [user?.id, loadSchoolSettings]);

  // ============================================
  // LOAD TODAY'S ATTENDANCE STATUS
  // ============================================
  const loadTodayStatus = useCallback(async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase.rpc('teacher_today_status');
      if (error) {
        // Function may not exist yet — silently ignore
        if (error.code !== '42883') console.warn('teacher_today_status:', error.message);
        setTodayStatus(null);
        return;
      }
      // RPC returns JSON — handle object or null
      if (data && typeof data === 'object' && 'id' in (data as any)) {
        setTodayStatus(data as unknown as TodayStatus);
      } else {
        setTodayStatus(null);
      }
    } catch (error) {
      console.error('Error loading today status:', error);
      setTodayStatus(null);
    }
  }, [user?.id]);

  // ============================================
  // LOAD ASSIGNMENTS
  // ============================================
  const loadAssignments = useCallback(async () => {
    if (!user?.id) return;
    try {
      let mappedData: Assignment[] = [];

      if (isTeacher) {
        const { data, error } = await supabase
          .from('teacher_subjects')
          .select(
            `
            id,
            teacher_id,
            subject_id,
            class_id,
            academic_session_id,
            academic_sessions:academic_session_id (name),
            subjects:subject_id (id, name, code),
            classes:class_id (id, name, level, stream)
          `
          )
          .eq('teacher_id', user.id);

        if (error) {
          console.error('Error loading teacher assignments:', error);
          return;
        }

        mappedData = (data || []).map((item: any) => ({
          id: item.id,
          teacher_id: item.teacher_id,
          subject_id: item.subject_id,
          class_id: item.class_id,
          academic_session_id: item.academic_session_id,
          academic_session: item.academic_sessions || null,
          subject: item.subjects || null,
          class: item.classes || null,
        }));

        const subjectSet = new Set<string>();
        const classSet = new Set<string>();

        mappedData.forEach((a: any) => {
          if (a.subject?.name) subjectSet.add(a.subject.name);
          if (a.class?.name) classSet.add(a.class.name);
        });

        setSubjects(Array.from(subjectSet));
        setClassNames(Array.from(classSet));
      } else if (isLecturer) {
        const { data, error } = await supabase
          .from('teacher_courses')
          .select(
            `
            id,
            teacher_id,
            course_id,
            academic_session_id,
            academic_sessions:academic_session_id (name),
            courses:course_id (id, code, title, department_id, level_id)
          `
          )
          .eq('teacher_id', user.id);

        if (error) {
          console.error('Error loading lecturer assignments:', error);
          return;
        }

        mappedData = (data || []).map((item: any) => ({
          id: item.id,
          teacher_id: item.teacher_id,
          course_id: item.course_id,
          academic_session_id: item.academic_session_id,
          academic_session: item.academic_sessions || null,
          course: item.courses || null,
        }));

        const subjectSet = new Set<string>();
        mappedData.forEach((a: any) => {
          if (a.course?.title) subjectSet.add(a.course.title);
          if (a.course?.code) subjectSet.add(a.course.code);
        });
        setSubjects(Array.from(subjectSet));
      }

      setAssignments(mappedData);
    } catch (error) {
      console.error('Error loading assignments:', error);
    }
  }, [user?.id, isTeacher, isLecturer]);

  // ============================================
  // LOAD STUDENTS
  // ============================================
  const loadStudents = useCallback(async () => {
    if (!user?.id || assignments.length === 0) {
      setStudents([]);
      setFilteredStudents([]);
      return;
    }

    if (!institution?.id) {
      setStudents([]);
      setFilteredStudents([]);
      return;
    }

    try {
      let studentData: any[] = [];

      if (isTeacher) {
        const classIds = assignments.map((a) => a.class_id).filter(Boolean) as string[];

        if (classIds.length === 0) {
          setStudents([]);
          setFilteredStudents([]);
          return;
        }

        const { data: classData } = await supabase
          .from('classes')
          .select('id, name')
          .in('id', classIds);

        const classMap = new Map<string, string>();
        (classData || []).forEach((cls: any) => {
          classMap.set(cls.id, cls.name);
        });

        const { data, error } = await supabase
          .from('students')
          .select(
            `
            id,
            student_id,
            first_name,
            last_name,
            email,
            gender,
            is_active,
            class_id
          `
          )
          .in('class_id', classIds)
          .eq('institution_id', institution.id)
          .eq('is_active', true);

        if (error) {
          console.error('Error loading students:', error);
          return;
        }

        studentData = (data || []).map((s: any) => ({
          ...s,
          class_name: classMap.get(s.class_id) || 'Unknown Class',
        }));
      } else if (isLecturer) {
        const courseIds = assignments.map((a) => a.course_id).filter(Boolean);
        if (courseIds.length === 0) {
          setStudents([]);
          setFilteredStudents([]);
          return;
        }

        const { data: courseData } = await supabase
          .from('courses')
          .select('department_id, level_id')
          .in('id', courseIds);

        if (courseData && courseData.length > 0) {
          const deptIds = courseData.map((c) => c.department_id).filter(Boolean);
          const levelIds = courseData.map((c) => c.level_id).filter(Boolean);

          const { data: deptData } = await supabase
            .from('departments')
            .select('id, name')
            .in('id', deptIds);

          const { data: levelData } = await supabase
            .from('levels')
            .select('id, name')
            .in('id', levelIds);

          const deptMap = new Map<string, string>();
          (deptData || []).forEach((d: any) => deptMap.set(d.id, d.name));

          const levelMap = new Map<string, string>();
          (levelData || []).forEach((l: any) => levelMap.set(l.id, l.name));

          const { data, error } = await supabase
            .from('students')
            .select(
              `
              id,
              student_id,
              first_name,
              last_name,
              email,
              gender,
              is_active,
              department_id,
              level_id
            `
            )
            .in('department_id', deptIds)
            .in('level_id', levelIds)
            .eq('institution_id', institution.id)
            .eq('is_active', true);

          if (error) throw error;
          studentData = (data || []).map((s: any) => ({
            ...s,
            department_name: deptMap.get(s.department_id) || 'Unknown Department',
            level_name: levelMap.get(s.level_id) || 'Unknown Level',
          }));
        }
      }

      setStudents(studentData);
      setFilteredStudents(studentData);
    } catch (error) {
      console.error('Error loading students:', error);
    }
  }, [user?.id, assignments, isTeacher, isLecturer, institution?.id]);

  // ============================================
  // LOAD ALL ON MOUNT
  // ============================================
  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      await loadInstitution();
      await loadAssignments();
      await loadTodayStatus();
      setLoading(false);
    };
    loadAll();
  }, []);

  // Reload students when assignments or institution changes
  useEffect(() => {
    if (assignments.length > 0 && institution?.id) {
      loadStudents();
    }
  }, [assignments, institution?.id]);

  // Refresh today's status when the window regains focus
  useEffect(() => {
    const onFocus = () => loadTodayStatus();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [loadTodayStatus]);

  // ============================================
  // FILTER STUDENTS
  // ============================================
  useEffect(() => {
    let filtered = students;
    if (selectedClass !== 'all') {
      filtered = filtered.filter((s) => s.class_name === selectedClass);
    }
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (s) =>
          s.first_name.toLowerCase().includes(term) ||
          s.last_name.toLowerCase().includes(term) ||
          s.student_id.toLowerCase().includes(term)
      );
    }
    setFilteredStudents(filtered);
  }, [students, selectedClass, searchTerm]);

  // ============================================
  // HELPERS
  // ============================================
  const showMessage = (type: Message['type'], text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  const getUniqueClasses = () => {
    const classNamesSet = new Set<string>();

    assignments.forEach((a) => {
      if (a.class?.name) classNamesSet.add(a.class.name);
    });

    students.forEach((s) => {
      if (s.class_name) classNamesSet.add(s.class_name);
    });

    if (classNamesSet.size === 0 && classNames.length > 0) {
      classNames.forEach((cn) => classNamesSet.add(cn));
    }

    return Array.from(classNamesSet);
  };

  // ============================================
  // AI GENERATION
  // ============================================
  const handleGenerate = async () => {
    if (!genConfig.topic) {
      showMessage('error', 'Please enter a topic');
      return;
    }
    if (!genConfig.classLevel) {
      showMessage('error', 'Please enter a class/level');
      return;
    }

    setGenerating(true);
    setGeneratedContent(null);
    setShowGeneratedPreview(false);

    try {
      const result = await aiService.generateWithFallback(
        generationType,
        {
          institutionType: institution?.type === 'secondary' ? 'Secondary' : 'University',
          topic: genConfig.topic,
          courseName: genConfig.courseName || genConfig.topic,
          classLevel: genConfig.classLevel,
          duration: genConfig.duration,
          numberOfQuestions: genConfig.numberOfQuestions,
          difficulty: genConfig.difficulty,
          keywords: genConfig.keywords,
          additionalInstructions: genConfig.additionalInstructions,
          examStandard: genConfig.examStandard,
        },
        user?.id
      );

      setGeneratedContent(result.content);
      setShowGeneratedPreview(true);
      showMessage('success', `${generationType.replace('_', ' ')} generated successfully!`);
    } catch (error: any) {
      showMessage('error', `Failed to generate: ${error.message}`);
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveGenerated = async () => {
    if (!generatedContent || !institution || !user?.id) return;

    try {
      const insertData: LessonNoteInsert = {
        institution_id: institution.id,
        created_by: user.id,
        title: `${
          generationType === 'lesson_note'
            ? 'Lesson Note'
            : generationType === 'lesson_plan'
            ? 'Lesson Plan'
            : generationType === 'mcq'
            ? 'MCQ Questions'
            : 'Theory Questions'
        }: ${genConfig.topic}`,
        topic: genConfig.topic,
        content: generatedContent,
        duration_minutes:
          generationType === 'lesson_note' || generationType === 'lesson_plan'
            ? genConfig.duration
            : null,
        ai_generated: true,
        generation_config: genConfig,
        is_published: false,
      };

      const { error } = await supabase.from('lesson_notes').insert(insertData);
      if (error) throw error;

      showMessage('success', '✅ Saved successfully!');

      // Auto-refresh the child list
      if (generationType === 'lesson_note') {
        await lessonNoteManagerRef.current?.refreshNotes();
      } else if (generationType === 'lesson_plan') {
        await lessonPlanManagerRef.current?.refreshPlans();
      }

      setShowGenerateModal(false);
      setShowGeneratedPreview(false);
      setGeneratedContent(null);
    } catch (error: any) {
      console.error('Save error:', error);
      showMessage('error', `Failed to save: ${error.message}`);
    }
  };

  // ============================================
  // NAVIGATION HELPERS
  // ============================================
  const navigateToForm = (type: string) => {
    navigate(`/teacher/forms/${type}`);
  };

  const navigateToQuestionBank = (type: string = 'mcq') => {
    navigate(`/teacher/question-bank-form/${type}`);
  };

  const handleResultEntry = () => navigate('/teacher/result-entry');
  const handleViewScores = () => navigate('/teacher/result-review');
  const handleTheoryReview = () => navigate('/teacher/theory-review');

  // ============================================
  // LOGOUT
  // ============================================
  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  // ============================================
  // RENDER
  // ============================================
  if (loading) {
    return (
      <div className="teacher-dashboard-loading">
        <div className="spinner"></div>
        <p>Loading dashboard...</p>
      </div>
    );
  }

  const uniqueClasses = getUniqueClasses();
  const hasCheckedInToday = !!todayStatus?.check_in_at;

  return (
    <div className="teacher-dashboard">
      <div className="dashboard-container">
        {/* HEADER */}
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
              <h1>
                {schoolSettings?.school_name || institution?.name || 'Teacher Dashboard'}
              </h1>
              {schoolSettings?.motto && (
                <p
                  className="school-motto"
                  style={{
                    fontSize: '0.85rem',
                    color: '#6b7a8f',
                    fontStyle: 'italic',
                    margin: '2px 0',
                  }}
                >
                  ✨ {schoolSettings.motto}
                </p>
              )}
              <p
                className="dashboard-subtitle"
                style={{ fontSize: '0.85rem', color: '#475569' }}
              >
                {institution?.name || ''} – {isTeacher ? 'Secondary School' : 'University'}
              </p>
            </div>
          </div>
          <div className="user-info">
            <span
              style={{
                padding: '6px 14px',
                background: 'linear-gradient(135deg, #fef3c7, #fde68a)',
                color: '#92400e',
                borderRadius: '999px',
                fontWeight: 800,
                fontSize: '0.85rem',
                boxShadow: '0 4px 10px rgba(245, 158, 11, 0.15)',
              }}
            >
              🪙 {loadingBalance ? '...' : creditBalance.toFixed(2)} Credits
            </span>
            <span className="user-name">
              👤 {user?.user_metadata?.first_name || user?.email}
            </span>
            <span className="role-badge">{roleLabel}</span>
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
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = '#fecaca')}
              onMouseLeave={(e) => (e.currentTarget.style.background = '#fee2e2')}
            >
              🚪 Logout
            </button>
          </div>
        </div>

        {/* MESSAGE */}
        {message && (
          <div className={`alert alert-${message.type}`}>
            {message.text}
            <button className="alert-close" onClick={() => setMessage(null)}>
              ✕
            </button>
          </div>
        )}

        {/* QUICK STATS */}
        <div
          className="quick-stats"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '12px',
            marginBottom: '20px',
          }}
        >
          <div
            className="stat-card"
            style={{ background: '#f0f9ff', padding: '12px 16px', borderRadius: '10px' }}
          >
            <span style={{ fontSize: '1.5rem', fontWeight: '700', color: '#0369a1' }}>
              {assignments.length}
            </span>
            <span style={{ display: 'block', fontSize: '0.75rem', color: '#475569' }}>
              📋 Teaching load
            </span>
          </div>
          <div
            className="stat-card"
            style={{ background: '#f0fdf4', padding: '12px 16px', borderRadius: '10px' }}
          >
            <span style={{ fontSize: '1.5rem', fontWeight: '700', color: '#166534' }}>
              {students.length}
            </span>
            <span style={{ display: 'block', fontSize: '0.75rem', color: '#475569' }}>
              Students
            </span>
          </div>
          <div
            className="stat-card"
            style={{ background: '#fef3c7', padding: '12px 16px', borderRadius: '10px' }}
          >
            <span style={{ fontSize: '1.5rem', fontWeight: '700', color: '#92400e' }}>
              {subjects.length}
            </span>
            <span style={{ display: 'block', fontSize: '0.75rem', color: '#475569' }}>
              Subjects
            </span>
          </div>
          <div
            className="stat-card"
            style={{ background: '#f3e8ff', padding: '12px 16px', borderRadius: '10px' }}
          >
            <span style={{ fontSize: '1.5rem', fontWeight: '700', color: '#6d28d9' }}>
              {uniqueClasses.length}
            </span>
            <span style={{ display: 'block', fontSize: '0.75rem', color: '#475569' }}>
              Classes
            </span>
          </div>
        </div>

        {/* ATTENDANCE STATUS BANNER */}
        {hasCheckedInToday && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '12px 18px',
              background: todayStatus?.minutes_late > 0 ? '#fef3c7' : '#dcfce7',
              border: `1px solid ${
                todayStatus?.minutes_late > 0 ? '#fcd34d' : '#86efac'
              }`,
              borderRadius: 12,
              marginBottom: 16,
              fontSize: '0.9rem',
            }}
          >
            <span style={{ fontSize: '1.5rem' }}>
              {todayStatus?.minutes_late > 0 ? '⏰' : '✅'}
            </span>
            <div style={{ flex: 1 }}>
              <strong
                style={{
                  color: todayStatus?.minutes_late > 0 ? '#92400e' : '#166534',
                  display: 'block',
                }}
              >
                Checked in at{' '}
                {todayStatus?.check_in_at
                  ? new Date(todayStatus.check_in_at).toLocaleTimeString('en-NG', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '—'}
                {todayStatus?.minutes_late > 0 &&
                  ` · ${todayStatus.minutes_late} min late`}
              </strong>
              <span
                style={{
                  color: todayStatus?.minutes_late > 0 ? '#92400e' : '#166534',
                  fontSize: '0.82rem',
                  opacity: 0.85,
                }}
              >
                {todayStatus?.check_out_at
                  ? `Checked out at ${new Date(
                      todayStatus.check_out_at
                    ).toLocaleTimeString('en-NG', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`
                  : 'Remember to check out when you leave'}
              </span>
            </div>
            <button
              className="btn-secondary"
              style={{
                padding: '6px 14px',
                fontSize: '0.8rem',
                borderRadius: 8,
                background: 'rgba(255,255,255,0.7)',
                border: '1px solid currentColor',
                color: 'inherit',
                cursor: 'pointer',
                fontWeight: 600,
                fontFamily: 'inherit',
              }}
              onClick={() => setActiveTab('my-attendance')}
            >
              View
            </button>
          </div>
        )}

        {/* TAB NAVIGATION */}
        <div className="tab-navigation">
          <button
            className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            📊 Overview
          </button>
          <button
            className={`tab-btn ${activeTab === 'class-students' ? 'active' : ''}`}
            onClick={() => setActiveTab('class-students')}
          >
            👨‍🎓 Classes & Students
          </button>
          <button
            className={`tab-btn ${activeTab === 'check-in' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('check-in');
              loadTodayStatus();
            }}
          >
            📲 Check-In
          </button>
          <button
            className={`tab-btn ${activeTab === 'my-attendance' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('my-attendance');
              loadTodayStatus();
            }}
          >
            📅 My Attendance
          </button>
          <button
            className={`tab-btn ${activeTab === 'question-bank' ? 'active' : ''}`}
            onClick={() => setActiveTab('question-bank')}
          >
            📚 Question Bank
          </button>
          <button
            className={`tab-btn ${activeTab === 'lesson-notes' ? 'active' : ''}`}
            onClick={() => setActiveTab('lesson-notes')}
          >
            📖 Lesson Notes
          </button>
          <button
            className={`tab-btn ${activeTab === 'lesson-plans' ? 'active' : ''}`}
            onClick={() => setActiveTab('lesson-plans')}
          >
            📋 Lesson Plans
          </button>
          <button
            className={`tab-btn ${activeTab === 'create-exam' ? 'active' : ''}`}
            onClick={() => setActiveTab('create-exam')}
          >
            📝 Create Exam
          </button>
          <button
            className={`tab-btn ${activeTab === 'grade-exam' ? 'active' : ''}`}
            onClick={() => setActiveTab('grade-exam')}
          >
            📊 Grade & Results
          </button>
        </div>

        {/* ============================================
            CHECK-IN TAB
            ============================================ */}
        {activeTab === 'check-in' && user?.id && institution?.id && (
          <div className="dashboard-section full-width">
            <AttendanceScanner
              currentUserId={user.id}
              institutionId={institution.id}
              alreadyCheckedIn={hasCheckedInToday}
              onCheckedIn={() => {
                loadTodayStatus();
                loadCreditBalance();
              }}
            />
          </div>
        )}

        {/* ============================================
            MY ATTENDANCE TAB
            ============================================ */}
        {activeTab === 'my-attendance' && user?.id && institution?.id && (
          <div className="dashboard-section full-width">
            <TeacherAttendance
              currentUserId={user.id}
              institutionId={institution.id}
            />
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="dashboard-section">
            <h2>📊 Overview</h2>

            <div
              style={{
                padding: '16px 20px',
                background: 'linear-gradient(135deg, #f0f9ff, #e0f2fe)',
                borderRadius: '12px',
                border: '1px solid #bae6fd',
                marginBottom: '20px',
              }}
            >
              <h3 style={{ margin: '0 0 8px', color: '#0369a1', fontSize: '1rem' }}>
                💡 AI Credit Rules
              </h3>
              <ul
                style={{
                  margin: 0,
                  paddingLeft: '20px',
                  color: '#0c4a6e',
                  fontSize: '0.9rem',
                }}
              >
                <li>
                  <strong>Question generations:</strong> 1 credit per generation ✅
                </li>
                <li>
                  <strong>MCQ Exams:</strong> Free to create and assign to students.
                </li>
                <li>
                  <strong>Theory Exams:</strong> costs <strong>1 credit per student</strong>{' '}
                  when assigned (AI grading).
                </li>
                <li>
                  <strong>Lesson Notes & Plans:</strong> 1 credit per AI generation.
                </li>
                <li>
                  <strong>AI Remarks (Compile Results):</strong> 0.1 credit per remark.
                </li>
              </ul>
            </div>

            <div className="quick-actions" style={{ marginBottom: '24px' }}>
              <h3>🚀 Quick Actions</h3>
              <div
                className="action-grid"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '10px',
                }}
              >
                <button
                  className="action-btn"
                  onClick={() => {
                    setGenerationType('lesson_note');
                    setShowGenerateModal(true);
                  }}
                >
                  📖 Lesson Note
                </button>
                <button
                  className="action-btn"
                  onClick={() => {
                    setGenerationType('lesson_plan');
                    setShowGenerateModal(true);
                  }}
                >
                  📋 Lesson Plan
                </button>
                <button
                  className="action-btn"
                  onClick={() => {
                    setGenerationType('mcq');
                    setShowGenerateModal(true);
                  }}
                >
                  ❓ MCQ
                </button>
                <button
                  className="action-btn"
                  onClick={() => {
                    setGenerationType('theory');
                    setShowGenerateModal(true);
                  }}
                >
                  📝 Theory
                </button>
                <button
                  className="action-btn"
                  onClick={handleViewScores}
                  style={{ background: '#fef3c7', color: '#92400e' }}
                >
                  📋 View Scores
                </button>
                <button
                  className="action-btn"
                  onClick={handleTheoryReview}
                  style={{ background: '#f3e8ff', color: '#6d28d9' }}
                >
                  📝 Theory Review
                </button>
                <button
                  className="action-btn"
                  onClick={handleResultEntry}
                  style={{ background: '#e0f2fe', color: '#0369a1' }}
                >
                  📝 Enter Results
                </button>
                <button
                  className="action-btn"
                  onClick={() => navigateToQuestionBank('mcq')}
                  style={{ background: '#e0f2fe', color: '#0369a1' }}
                >
                  📚 Question Bank
                </button>
              </div>
            </div>

            {assignments.length > 0 && (
              <div className="assignments-list" style={{ marginBottom: '16px' }}>
                <h3>Your {isTeacher ? 'Classes & Subjects' : 'Courses'}</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {assignments.map((a) => {
                    const displayName = isTeacher
                      ? `📚 ${a.subject?.name || 'Subject'} – 🏫 ${
                          a.class?.name || 'Class'
                        }`
                      : `📖 ${a.course?.code || 'Course'} – ${a.course?.title || 'Title'}`;
                    return (
                      <span
                        key={a.id}
                        style={{
                          background: '#f1f5f9',
                          padding: '4px 12px',
                          borderRadius: '20px',
                          fontSize: '0.85rem',
                          color: '#475569',
                        }}
                      >
                        {displayName}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {subjects.length > 0 && (
              <div className="subjects-list" style={{ marginBottom: '16px' }}>
                <h3>📚 Your Subjects</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {subjects.map((subject, index) => (
                    <span
                      key={index}
                      style={{
                        background: '#e0f2fe',
                        padding: '4px 12px',
                        borderRadius: '20px',
                        fontSize: '0.85rem',
                        color: '#0369a1',
                      }}
                    >
                      {subject}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {uniqueClasses.length > 0 && (
              <div className="classes-list">
                <h3>🏫 Your Classes</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {uniqueClasses.map((cls, index) => (
                    <span
                      key={index}
                      style={{
                        background: '#fef3c7',
                        padding: '4px 12px',
                        borderRadius: '20px',
                        fontSize: '0.85rem',
                        color: '#92400e',
                      }}
                    >
                      {cls}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* CLASSES & STUDENTS TAB */}
        {activeTab === 'class-students' && (
          <div className="dashboard-section">
            <h2>👨‍🎓 Classes & Students</h2>

            <div
              className="filter-bar"
              style={{
                display: 'flex',
                gap: '12px',
                flexWrap: 'wrap',
                marginBottom: '16px',
              }}
            >
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="filter-select"
                style={{
                  padding: '8px 12px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '8px',
                  flex: '1',
                  minWidth: '150px',
                }}
              >
                <option value="all">All Classes</option>
                {uniqueClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="🔍 Search students..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
                style={{
                  padding: '8px 12px',
                  border: '2px solid #e5e7eb',
                  borderRadius: '8px',
                  flex: '2',
                  minWidth: '200px',
                }}
              />
              <span
                className="student-count"
                style={{ padding: '8px 12px', color: '#475569', fontWeight: '600' }}
              >
                {filteredStudents.length} students
              </span>
            </div>

            {filteredStudents.length === 0 ? (
              <div
                className="empty-state"
                style={{ textAlign: 'center', padding: '40px' }}
              >
                <div className="empty-icon" style={{ fontSize: '3rem' }}>
                  👨‍🎓
                </div>
                <p style={{ color: '#6b7a8f' }}>
                  No students found in your {isTeacher ? 'classes' : 'courses'}.
                </p>
              </div>
            ) : (
              <div className="table-container" style={{ overflowX: 'auto' }}>
                <table
                  className="data-table"
                  style={{ width: '100%', borderCollapse: 'collapse' }}
                >
                  <thead>
                    <tr style={{ background: '#f1f5f9' }}>
                      <th style={{ padding: '10px 12px', textAlign: 'left' }}>
                        Student ID
                      </th>
                      <th style={{ padding: '10px 12px', textAlign: 'left' }}>Name</th>
                      <th style={{ padding: '10px 12px', textAlign: 'left' }}>Class</th>
                      <th style={{ padding: '10px 12px', textAlign: 'left' }}>Gender</th>
                      <th style={{ padding: '10px 12px', textAlign: 'left' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((student) => (
                      <tr
                        key={student.id}
                        style={{ borderBottom: '1px solid #f1f5f9' }}
                      >
                        <td style={{ padding: '8px 12px' }}>
                          <strong>{student.student_id}</strong>
                        </td>
                        <td style={{ padding: '8px 12px' }}>
                          {student.first_name} {student.last_name}
                        </td>
                        <td style={{ padding: '8px 12px' }}>
                          {student.class_name ||
                            student.department_name ||
                            student.level_name ||
                            'N/A'}
                        </td>
                        <td style={{ padding: '8px 12px' }}>{student.gender || 'N/A'}</td>
                        <td style={{ padding: '8px 12px' }}>
                          <span
                            className={`badge ${
                              student.is_active ? 'badge-success' : 'badge-danger'
                            }`}
                            style={{
                              padding: '2px 10px',
                              borderRadius: '999px',
                              fontSize: '0.75rem',
                              fontWeight: '700',
                            }}
                          >
                            {student.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* QUESTION BANK TAB */}
        {activeTab === 'question-bank' && (
          <div className="dashboard-section full-width">
            <div
              className="section-header-actions"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '16px',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <h2 style={{ margin: 0 }}>📚 Question Bank</h2>
              <div
                className="header-actions-group"
                style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}
              >
                <button
                  className="btn-primary"
                  onClick={() => navigateToQuestionBank('mcq')}
                  style={{
                    padding: '10px 20px',
                    background: 'linear-gradient(135deg, #0284c7, #38bdf8)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '10px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    fontFamily: '"Times New Roman", Times, serif',
                  }}
                >
                  📝 Generate Questions with AI
                </button>
                <button
                  className="btn-secondary"
                  onClick={() => navigateToQuestionBank('theory')}
                  style={{
                    padding: '10px 20px',
                    background: '#f1f5f9',
                    color: '#475569',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    fontFamily: '"Times New Roman", Times, serif',
                  }}
                >
                  📖 Theory Questions
                </button>
              </div>
            </div>

            {institution && (
              <div
                className="embedded-question-bank"
                style={{
                  maxHeight: '400px',
                  overflow: 'auto',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  padding: '16px',
                  background: '#fafbfc',
                }}
              >
                <QuestionBank
                  institutionId={institution.id}
                  institutionType={institution.type}
                  selectable={false}
                  subjects={subjects}
                />
              </div>
            )}
          </div>
        )}

        {/* LESSON NOTES TAB */}
        {activeTab === 'lesson-notes' && (
          <div className="dashboard-section full-width">
            <div
              className="section-header-actions"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '16px',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <h2 style={{ margin: 0 }}>📖 Lesson Notes</h2>
              <div
                className="header-actions-group"
                style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}
              >
                <button
                  className="btn-ai"
                  onClick={() => {
                    setGenerationType('lesson_note');
                    setShowGenerateModal(true);
                  }}
                  style={{
                    padding: '10px 20px',
                    background: 'linear-gradient(135deg, #7c3aed, #8b5cf6)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '10px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    fontFamily: '"Times New Roman", Times, serif',
                  }}
                >
                  🤖 Generate Lesson Note (1 credit)
                </button>
                <button
                  className="btn-primary"
                  onClick={() => navigateToForm('lesson-note')}
                  style={{
                    padding: '10px 20px',
                    background: 'linear-gradient(135deg, #0284c7, #38bdf8)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '10px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    fontFamily: '"Times New Roman", Times, serif',
                  }}
                >
                  ✏️ Manual Lesson Note
                </button>
              </div>
            </div>
            {institution && (
              <LessonNoteManager
                ref={lessonNoteManagerRef}
                institutionId={institution.id}
                type="lesson_note"
              />
            )}
          </div>
        )}

        {/* LESSON PLANS TAB */}
        {activeTab === 'lesson-plans' && (
          <div className="dashboard-section full-width">
            <div
              className="section-header-actions"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '16px',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <h2 style={{ margin: 0 }}>📋 Lesson Plans</h2>
              <div
                className="header-actions-group"
                style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}
              >
                <button
                  className="btn-ai"
                  onClick={() => {
                    setGenerationType('lesson_plan');
                    setShowGenerateModal(true);
                  }}
                  style={{
                    padding: '10px 20px',
                    background: 'linear-gradient(135deg, #7c3aed, #8b5cf6)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '10px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    fontFamily: '"Times New Roman", Times, serif',
                  }}
                >
                  🤖 Generate Lesson Plan (1 credit)
                </button>
                <button
                  className="btn-primary"
                  onClick={() => navigateToForm('lesson-plan')}
                  style={{
                    padding: '10px 20px',
                    background: 'linear-gradient(135deg, #0284c7, #38bdf8)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '10px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    fontFamily: '"Times New Roman", Times, serif',
                  }}
                >
                  ✏️ Manual Lesson Plan
                </button>
              </div>
            </div>
            {institution && (
              <LessonPlanManager
                ref={lessonPlanManagerRef}
                institutionId={institution.id}
              />
            )}
          </div>
        )}

        {/* CREATE EXAM TAB */}
        {activeTab === 'create-exam' && (
          <div className="dashboard-section">
            {institution && (
              <ExamManager
                institutionId={institution.id}
                subjects={subjects}
                creditBalance={creditBalance}
                onCreditChange={loadCreditBalance}
              />
            )}
          </div>
        )}

        {/* GRADE EXAM TAB */}
        {activeTab === 'grade-exam' && (
          <div className="dashboard-section full-width">
            <div
              className="grade-header"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '20px',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <h2 style={{ margin: 0 }}>📊 Grade & Results</h2>
              <div
                className="grade-actions"
                style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}
              >
                <button
                  className="btn-warning"
                  onClick={handleViewScores}
                  style={{
                    padding: '10px 20px',
                    background: 'linear-gradient(135deg, #f59e0b, #fbbf24)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '10px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    fontFamily: '"Times New Roman", Times, serif',
                  }}
                >
                  📋 View Scores
                </button>
                <button
                  className="btn-purple"
                  onClick={handleTheoryReview}
                  style={{
                    padding: '10px 20px',
                    background: 'linear-gradient(135deg, #7c3aed, #8b5cf6)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '10px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    fontFamily: '"Times New Roman", Times, serif',
                  }}
                >
                  📝 Theory Review
                </button>
                <button
                  className="btn-primary"
                  onClick={handleResultEntry}
                  style={{
                    padding: '10px 20px',
                    background: 'linear-gradient(135deg, #0284c7, #38bdf8)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '10px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    fontFamily: '"Times New Roman", Times, serif',
                  }}
                >
                  📝 Enter Results
                </button>
              </div>
            </div>

            <div
              className="result-quick-links"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '12px',
                marginBottom: '20px',
              }}
            >
              <div
                className="quick-link-card"
                style={{
                  background: '#fef3c7',
                  padding: '14px 16px',
                  borderRadius: '12px',
                  border: '1px solid #fde68a',
                  cursor: 'pointer',
                }}
                onClick={handleViewScores}
              >
                <span style={{ fontSize: '1.8rem' }}>📋</span>
                <h4
                  style={{
                    margin: '6px 0 2px',
                    fontSize: '0.95rem',
                    color: '#92400e',
                  }}
                >
                  View Scores
                </h4>
                <p style={{ margin: 0, fontSize: '0.8rem', color: '#475569' }}>
                  Review and approve
                </p>
              </div>
              <div
                className="quick-link-card"
                style={{
                  background: '#f3e8ff',
                  padding: '14px 16px',
                  borderRadius: '12px',
                  border: '1px solid #e9d5ff',
                  cursor: 'pointer',
                }}
                onClick={handleTheoryReview}
              >
                <span style={{ fontSize: '1.8rem' }}>📝</span>
                <h4
                  style={{
                    margin: '6px 0 2px',
                    fontSize: '0.95rem',
                    color: '#6d28d9',
                  }}
                >
                  Theory Review
                </h4>
                <p style={{ margin: 0, fontSize: '0.8rem', color: '#475569' }}>
                  Review theory answers
                </p>
              </div>
              <div
                className="quick-link-card"
                style={{
                  background: '#f0f9ff',
                  padding: '14px 16px',
                  borderRadius: '12px',
                  border: '1px solid #e0f2fe',
                  cursor: 'pointer',
                }}
                onClick={handleResultEntry}
              >
                <span style={{ fontSize: '1.8rem' }}>📝</span>
                <h4
                  style={{
                    margin: '6px 0 2px',
                    fontSize: '0.95rem',
                    color: '#0369a1',
                  }}
                >
                  Enter Results
                </h4>
                <p style={{ margin: 0, fontSize: '0.8rem', color: '#475569' }}>
                  Enter student scores
                </p>
              </div>
            </div>

            <div id="theory-review-section">
              <TeacherTheoryReview />
            </div>
          </div>
        )}

        {/* GENERATE MODAL */}
        {showGenerateModal && (
          <div className="modal-overlay" onClick={() => setShowGenerateModal(false)}>
            <div
              className="modal-content generate-modal"
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: '700px',
                width: '100%',
                maxHeight: '90vh',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div className="modal-header">
                <h3>
                  {generationType === 'lesson_note' &&
                    '🤖 Generate Lesson Note (1 credit)'}
                  {generationType === 'lesson_plan' &&
                    '🤖 Generate Lesson Plan (1 credit)'}
                  {generationType === 'mcq' && '🤖 Generate MCQ Questions (FREE)'}
                  {generationType === 'theory' &&
                    '🤖 Generate Theory Questions (FREE)'}
                </h3>
                <button
                  className="modal-close"
                  onClick={() => setShowGenerateModal(false)}
                >
                  ✕
                </button>
              </div>

              <div
                className="modal-body"
                style={{ overflowY: 'auto', padding: '20px 24px', flex: 1 }}
              >
                <div
                  style={{
                    padding: '12px 16px',
                    background:
                      generationType === 'mcq'
                        ? '#dcfce7'
                        : generationType === 'theory'
                        ? '#f0f9ff'
                        : '#fef3c7',
                    borderRadius: '8px',
                    marginBottom: '16px',
                    border: `1px solid ${
                      generationType === 'mcq'
                        ? '#86efac'
                        : generationType === 'theory'
                        ? '#bae6fd'
                        : '#fde68a'
                    }`,
                  }}
                >
                  {generationType === 'mcq' && (
                    <p style={{ margin: 0, color: '#166534', fontSize: '0.9rem' }}>
                      ✅ <strong>FREE</strong> — MCQ generation and assignment are
                      completely free.
                    </p>
                  )}
                  {generationType === 'theory' && (
                    <p style={{ margin: 0, color: '#0369a1', fontSize: '0.9rem' }}>
                      ℹ️ <strong>FREE to generate.</strong> When you assign this exam to
                      students, it costs <strong>1 credit per student</strong> (AI
                      grading).
                    </p>
                  )}
                  {(generationType === 'lesson_note' ||
                    generationType === 'lesson_plan') && (
                    <p style={{ margin: 0, color: '#92400e', fontSize: '0.9rem' }}>
                      💰 <strong>1 credit</strong> will be deducted from your
                      institution's balance when saved.
                    </p>
                  )}
                </div>

                <div className="form-group">
                  <label>Topic/Subject *</label>
                  <input
                    type="text"
                    placeholder="e.g., Quadratic Equations, Data Structures"
                    value={genConfig.topic}
                    onChange={(e) =>
                      setGenConfig({ ...genConfig, topic: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Course/Subject Name</label>
                  <input
                    type="text"
                    placeholder="e.g., Mathematics, Computer Science"
                    value={genConfig.courseName}
                    onChange={(e) =>
                      setGenConfig({ ...genConfig, courseName: e.target.value })
                    }
                  />
                </div>

                <div className="form-group">
                  <label>Class/Level *</label>
                  <input
                    type="text"
                    placeholder="e.g., SS2, 200L, JS3"
                    value={genConfig.classLevel}
                    onChange={(e) =>
                      setGenConfig({ ...genConfig, classLevel: e.target.value })
                    }
                    required
                  />
                </div>

                {(generationType === 'lesson_note' ||
                  generationType === 'lesson_plan') && (
                  <div className="form-group">
                    <label>Duration (minutes)</label>
                    <input
                      type="number"
                      value={genConfig.duration}
                      onChange={(e) =>
                        setGenConfig({
                          ...genConfig,
                          duration: parseInt(e.target.value) || 45,
                        })
                      }
                      min="15"
                      max="120"
                    />
                  </div>
                )}

                {(generationType === 'mcq' || generationType === 'theory') && (
                  <>
                    <div className="form-group">
                      <label>Number of Questions</label>
                      <input
                        type="number"
                        value={genConfig.numberOfQuestions}
                        onChange={(e) =>
                          setGenConfig({
                            ...genConfig,
                            numberOfQuestions: parseInt(e.target.value) || 5,
                          })
                        }
                        min="1"
                        max="50"
                      />
                    </div>
                    <div className="form-group">
                      <label>Difficulty</label>
                      <select
                        value={genConfig.difficulty}
                        onChange={(e) =>
                          setGenConfig({
                            ...genConfig,
                            difficulty: e.target.value as any,
                          })
                        }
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
                        value={genConfig.examStandard}
                        onChange={(e) =>
                          setGenConfig({
                            ...genConfig,
                            examStandard: e.target.value as any,
                          })
                        }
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
                    onChange={(e) =>
                      setGenConfig({ ...genConfig, keywords: e.target.value })
                    }
                  />
                </div>

                <div className="form-group">
                  <label>Additional Instructions</label>
                  <textarea
                    placeholder="Any specific requirements or focus areas..."
                    value={genConfig.additionalInstructions}
                    onChange={(e) =>
                      setGenConfig({
                        ...genConfig,
                        additionalInstructions: e.target.value,
                      })
                    }
                    rows={2}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      border: '1px solid #d1d5db',
                      borderRadius: '6px',
                      fontSize: '14px',
                    }}
                  />
                </div>

                {showGeneratedPreview && generatedContent && (
                  <div
                    className="generated-content"
                    style={{
                      marginTop: '20px',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      className="generated-header"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '12px 16px',
                        background: '#f8fafc',
                        borderBottom: '1px solid #e5e7eb',
                      }}
                    >
                      <h4 style={{ margin: 0 }}>📄 Generated Preview</h4>
                      <div
                        className="generated-actions"
                        style={{ display: 'flex', gap: '8px' }}
                      >
                        <button
                          className="btn-sm btn-secondary"
                          onClick={() => {
                            navigator.clipboard.writeText(generatedContent);
                            showMessage('success', 'Copied to clipboard!');
                          }}
                        >
                          📋 Copy
                        </button>
                        <button
                          className="btn-sm btn-primary"
                          onClick={handleSaveGenerated}
                        >
                          💾 Save
                        </button>
                      </div>
                    </div>
                    <div
                      className="content-preview"
                      style={{
                        padding: '16px',
                        maxHeight: '300px',
                        overflowY: 'auto',
                        background: '#ffffff',
                      }}
                    >
                      <MarkdownRenderer content={generatedContent} />
                    </div>
                  </div>
                )}
              </div>

              <div
                className="modal-footer"
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '10px',
                  padding: '16px 24px',
                  borderTop: '1px solid #e5e7eb',
                  flexShrink: 0,
                }}
              >
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setShowGenerateModal(false);
                    setShowGeneratedPreview(false);
                    setGeneratedContent(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  className="btn-primary"
                  onClick={handleGenerate}
                  disabled={generating || !genConfig.topic || !genConfig.classLevel}
                >
                  {generating ? 'Generating...' : '🚀 Generate'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};