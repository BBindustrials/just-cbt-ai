/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import DOMPurify from 'dompurify';
import { supabase } from '../../services/supabase/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { QuestionBank } from './QuestionBank';
import { LessonNoteManager, LessonNoteManagerRef } from './LessonNoteManager';
import { LessonPlanManager, LessonPlanManagerRef } from './LessonPlanManager';
import { MarkdownRenderer } from '../../components/common/MarkdownRenderer';
import { aiService } from '../../services/ai/aiService';
import { ExamManager } from './ExamManager';
import { QuestionPaperManager } from './QuestionPaperManager';
import { TeacherTheoryReview } from './TeacherTheoryReview';
import { AttendanceScanner } from './AttendanceScanner';
import { TeacherAttendance } from './TeacherAttendance';
import { ClassTeacherAttendance } from './ClassTeacherAttendance';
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

type AnnouncementCategory = 'update' | 'maintenance' | 'feature' | 'alert';
type AnnouncementSection =
  | 'general'
  | 'training'
  | 'maintenance'
  | 'billing'
  | 'feature'
  | 'alert';

interface PlatformAnnouncement {
  id: string;
  title: string;
  body: string | null;
  body_html: string | null;
  section: AnnouncementSection;
  is_pinned: boolean;
  created_at: string;
  is_read?: boolean;
  category?: AnnouncementCategory;
}

interface MyClassInfo {
  class_id: string;
  class_name: string;
  student_count: number;
}

// ============================================
// TAB TYPE
// ============================================
type Tab =
  | 'overview'
  | 'notifications'
  | 'my-class'
  | 'class-students'
  | 'check-in'
  | 'my-attendance'
  | 'question-bank'
  | 'question-papers'
  | 'lesson-notes'
  | 'lesson-plans'
  | 'create-exam'
  | 'grade-exam';

// ============================================
// ANNOUNCEMENT GROUP CONFIG
// ============================================
const SECTION_META: Record<AnnouncementSection, { label: string; icon: string }> = {
  alert:       { label: 'Critical Alerts',   icon: '⚠️' },
  training:    { label: 'Teacher Training',  icon: '🎓' },
  feature:     { label: 'New Features',      icon: '✨' },
  billing:     { label: 'Billing & Credits', icon: '💳' },
  maintenance: { label: 'Maintenance',       icon: '🛠️' },
  general:     { label: 'General',           icon: '📢' },
};

const SECTION_ORDER: AnnouncementSection[] = [
  'alert',
  'training',
  'feature',
  'billing',
  'maintenance',
  'general',
];

// ============================================
// GROUPED ANNOUNCEMENTS (teacher view)
// ============================================
const AnnouncementGroups = ({
  announcements,
  onMarkRead,
}: {
  announcements: PlatformAnnouncement[];
  onMarkRead: (id: string) => void;
}) => {
  const grouped = announcements.reduce<Record<string, PlatformAnnouncement[]>>(
    (acc, a) => {
      const key = a.section || 'general';
      (acc[key] ||= []).push(a);
      return acc;
    },
    {},
  );

  // Pinned first within each group, then newest first
  Object.keys(grouped).forEach((key) => {
    grouped[key].sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  });

  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const toggle = (id: string) =>
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="ann-groups">
      {SECTION_ORDER.filter((s) => grouped[s]?.length).map((section) => {
        const meta = SECTION_META[section];
        const items = grouped[section];
        const hasUnread = items.some((a) => !a.is_read);

        return (
          <section key={section} className="ann-group">
            <header className="ann-group-header">
              <span className="ann-group-icon">{meta.icon}</span>
              <h3>{meta.label}</h3>
              <span className="ann-group-count">{items.length}</span>
              {hasUnread && <span className="ann-group-unread-dot" />}
            </header>

            <div className="ann-group-list">
              {items.map((a) => {
                const isOpen = expanded[a.id] ?? false;
                const rawHtml =
                  a.body_html ||
                  `<p>${(a.body || '').replace(/\n/g, '</p><p>')}</p>`;
                const safeHtml = DOMPurify.sanitize(rawHtml);

                return (
                  <article
                    key={a.id}
                    className={`ann-item ${a.is_read ? '' : 'unread'} ${
                      a.is_pinned ? 'pinned' : ''
                    }`}
                  >
                    <button
                      type="button"
                      className="ann-item-header"
                      onClick={() => {
                        toggle(a.id);
                        if (!a.is_read) onMarkRead(a.id);
                      }}
                      aria-expanded={isOpen}
                    >
                      {a.is_pinned && (
                        <span className="ann-pin-badge" title="Pinned">
                          📌
                        </span>
                      )}
                      <span className="ann-item-title">{a.title}</span>
                      {!a.is_read && <span className="ann-new-dot" />}
                      <span className="ann-item-date">
                        {new Date(a.created_at).toLocaleDateString('en-NG', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                      <span className={`ann-chevron ${isOpen ? 'open' : ''}`}>
                        ▾
                      </span>
                    </button>

                    {isOpen && (
                      <div
                        className="ann-item-body"
                        dangerouslySetInnerHTML={{ __html: safeHtml }}
                      />
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
};

// ============================================
// MAIN COMPONENT
// ============================================
export const TeacherDashboard = () => {
  const navigate = useNavigate();
  const { user, userRole, signOut } = useAuth();
  const isTeacher = userRole === 'teacher';
  const isLecturer = userRole === 'lecturer';
  const roleLabel = isTeacher ? 'Teacher' : 'Lecturer';

  // Refs for child methods
  const lessonNoteManagerRef = useRef<LessonNoteManagerRef>(null);
  const lessonPlanManagerRef = useRef<LessonPlanManagerRef>(null);

  // ============ STATE ============
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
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

  // Notifications
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(false);

  // Class teacher state
  const [myClass, setMyClass] = useState<MyClassInfo | null>(null);
  const [, setCheckingClassTeacher] = useState(true);

  // Generation states
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [generationType, setGenerationType] = useState<
    'lesson_note' | 'lesson_plan' | 'mcq' | 'theory'
  >('lesson_note');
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
    examStandard: 'WAEC' as
      | 'WAEC'
      | 'NECO'
      | 'JAMB'
      | 'University'
      | 'Professional',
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
    [institution?.name],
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

        await loadAnnouncements();
      }
    } catch (error) {
      console.error('❌ Error loading institution:', error);
    }
  }, [user?.id, loadSchoolSettings]);

  // ============================================
  // LOAD ANNOUNCEMENTS (rich text + sections + pinning)
  // ============================================
  const loadAnnouncements = useCallback(async () => {
    setAnnouncementsLoading(true);
    try {
      const { data, error } = await supabase
        .from('platform_announcements')
        .select(
          'id, title, body, body_html, section, is_pinned, created_at, category',
        )
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) {
        setAnnouncements([
          {
            id: 'welcome',
            title: '👋 Welcome to JustCBT',
            body:
              'Platform updates, new features, and maintenance notices will appear here. ' +
              "You'll also be able to receive targeted messages from your school.",
            body_html:
              '<p>Platform updates, new features, and maintenance notices will appear here. ' +
              "You'll also be able to receive targeted messages from your school.</p>",
            section: 'general',
            is_pinned: false,
            created_at: new Date().toISOString(),
            is_read: false,
            category: 'update',
          },
        ]);
        return;
      }

      const readIds: string[] = JSON.parse(
        localStorage.getItem('justcbt_read_announcements') || '[]',
      );
      setAnnouncements(
        (data || []).map((a: any) => ({
          ...a,
          section: (a.section ?? 'general') as AnnouncementSection,
          is_pinned: a.is_pinned ?? false,
          is_read: readIds.includes(a.id),
        })),
      );
    } finally {
      setAnnouncementsLoading(false);
    }
  }, []);

  const unreadAnnouncements = announcements.filter((a) => !a.is_read).length;

  const markAllAnnouncementsRead = () => {
    const ids = announcements.map((a) => a.id);
    localStorage.setItem('justcbt_read_announcements', JSON.stringify(ids));
    setAnnouncements((prev) => prev.map((a) => ({ ...a, is_read: true })));
  };

  const markOneAnnouncementRead = (id: string) => {
    const readIds: string[] = JSON.parse(
      localStorage.getItem('justcbt_read_announcements') || '[]',
    );
    if (!readIds.includes(id)) readIds.push(id);
    localStorage.setItem('justcbt_read_announcements', JSON.stringify(readIds));
    setAnnouncements((prev) =>
      prev.map((a) => (a.id === id ? { ...a, is_read: true } : a)),
    );
  };

  // ============================================
  // LOAD TODAY'S ATTENDANCE STATUS
  // ============================================
  const loadTodayStatus = useCallback(async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase.rpc('teacher_today_status');
      if (error) {
        if (error.code !== '42883')
          console.warn('teacher_today_status:', error.message);
        setTodayStatus(null);
        return;
      }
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
  // LOAD MY CLASS (if class teacher)
  // ============================================
  const loadMyClass = useCallback(async () => {
    if (!user?.id) {
      setCheckingClassTeacher(false);
      return;
    }
    setCheckingClassTeacher(true);
    try {
      const { data, error } = await supabase
        .from('class_teachers')
        .select(
          `
          id,
          class_id,
          classes:class_id ( id, name )
        `,
        )
        .eq('teacher_id', user.id)
        .order('assigned_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        console.warn('class_teachers lookup:', error.message);
        setMyClass(null);
        return;
      }

      if (data && (data as any).class_id) {
        const cls = (data as any).classes;
        const { count } = await supabase
          .from('students')
          .select('id', { count: 'exact', head: true })
          .eq('class_id', (data as any).class_id)
          .eq('is_active', true);

        setMyClass({
          class_id: (data as any).class_id,
          class_name: cls?.name || 'My Class',
          student_count: count || 0,
        });
      } else {
        setMyClass(null);
      }
    } catch (err) {
      console.error('Error loading my class:', err);
      setMyClass(null);
    } finally {
      setCheckingClassTeacher(false);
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
          `,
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
          `,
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
        const classIds = assignments
          .map((a) => a.class_id)
          .filter(Boolean) as string[];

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
          `,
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
            `,
            )
            .in('department_id', deptIds)
            .in('level_id', levelIds)
            .eq('institution_id', institution.id)
            .eq('is_active', true);

          if (error) throw error;
          studentData = (data || []).map((s: any) => ({
            ...s,
            department_name:
              deptMap.get(s.department_id) || 'Unknown Department',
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
      await loadMyClass();
      setLoading(false);
    };
    loadAll();
  }, []);

  useEffect(() => {
    if (assignments.length > 0 && institution?.id) {
      loadStudents();
    }
  }, [assignments, institution?.id]);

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
          s.student_id.toLowerCase().includes(term),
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
          institutionType:
            institution?.type === 'secondary' ? 'Secondary' : 'University',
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
        user?.id,
      );

      setGeneratedContent(result.content);
      setShowGeneratedPreview(true);
      showMessage(
        'success',
        `${generationType.replace('_', ' ')} generated successfully!`,
      );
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

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  // ============================================
  // SIDEBAR GROUPS
  // ============================================
  type SidebarTab = { id: Tab; label: string; icon: string; badge?: number };
  type SidebarGroup = { label: string; tabs: SidebarTab[] };

  const sidebarGroups: SidebarGroup[] = [
    {
      label: 'Main',
      tabs: [
        { id: 'overview', label: 'Overview', icon: '📊' },
        {
          id: 'notifications',
          label: 'Notifications',
          icon: '🔔',
          badge: unreadAnnouncements,
        },
      ],
    },
    ...(myClass
      ? [
          {
            label: 'Class Teacher',
            tabs: [
              {
                id: 'my-class' as Tab,
                label: `My Class — ${myClass.class_name}`,
                icon: '🧑‍🏫',
              },
            ],
          },
        ]
      : []),
    {
      label: 'Teaching',
      tabs: [
        { id: 'class-students', label: 'Classes & Students', icon: '👨‍🎓' },
        { id: 'lesson-notes', label: 'Lesson Notes', icon: '📖' },
        { id: 'lesson-plans', label: 'Lesson Plans', icon: '📋' },
        { id: 'question-bank', label: 'Question Bank', icon: '📚' },
      ],
    },
    {
      label: 'Exams & Results',
      tabs: [
        { id: 'question-papers', label: 'Question Papers', icon: '📄' },
        { id: 'create-exam', label: 'Create CBT', icon: '📝' },
        { id: 'grade-exam', label: 'Grade & Results', icon: '📊' },
      ],
    },
    {
      label: 'Attendance',
      tabs: [
        {
          id: 'check-in',
          label: 'Check-In',
          icon: '📲',
          badge: !todayStatus?.check_in_at ? 1 : undefined,
        },
        { id: 'my-attendance', label: 'My Attendance', icon: '📅' },
      ],
    },
  ];

  // ============================================
  // RENDER: LOADING
  // ============================================
  if (loading) {
    return (
      <div className="teacher-dashboard-loading">
        <div className="spinner" />
        <p>Loading dashboard…</p>
      </div>
    );
  }

  const uniqueClasses = getUniqueClasses();
  const hasCheckedInToday = !!todayStatus?.check_in_at;
  const isOverview = activeTab === 'overview';

  // ============================================
  // RENDER: MAIN
  // ============================================
  return (
    <div className="teacher-dashboard">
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
            <h1>
              {schoolSettings?.school_name || institution?.name || 'Teacher Dashboard'}
            </h1>
            {schoolSettings?.motto && (
              <p className="school-motto">✨ {schoolSettings.motto}</p>
            )}
            <p className="dashboard-subtitle">
              {institution?.name || ''} – {isTeacher ? 'Secondary School' : 'University'}
            </p>
          </div>
        </div>

        <div className="dashboard-header-right">
          {/* Notifications bell */}
          <div className="notif-wrapper">
            <button
              className="notif-bell"
              onClick={() => setActiveTab('notifications')}
              title="Notifications from JustCBT"
              aria-label="Open notifications"
            >
              🔔
              {unreadAnnouncements > 0 && <span className="notif-dot" />}
            </button>
          </div>

          {/* Credit badge */}
          <span className="credit-badge">
            🪙 {loadingBalance ? '…' : creditBalance.toFixed(2)}
          </span>

          <div className="user-info">
            <span className="user-name">
              👤 {user?.user_metadata?.first_name || user?.email}
            </span>
            <span className="role-badge">{roleLabel}</span>
            {myClass && (
              <span className="role-badge class-teacher-badge" title="You are a class teacher">
                🧑‍🏫 Class Teacher
              </span>
            )}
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
                    if (tab.id === 'check-in' || tab.id === 'my-attendance') {
                      loadTodayStatus();
                    }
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
              <span>{message.text}</span>
              <button className="alert-close" onClick={() => setMessage(null)}>
                ✕
              </button>
            </div>
          )}

          {/* ================= OVERVIEW ================= */}
          {isOverview && (
            <>
              {/* ---- CLASS TEACHER BANNER (if applicable) ---- */}
              {myClass && (
                <div className="class-teacher-banner">
                  <div className="ctb-left">
                    <span className="ctb-icon">🧑‍🏫</span>
                    <div>
                      <p className="ctb-title">You are the Class Teacher of</p>
                      <p className="ctb-class">{myClass.class_name}</p>
                      <p className="ctb-sub">
                        {myClass.student_count} student
                        {myClass.student_count === 1 ? '' : 's'} · You can take
                        daily attendance for this class
                      </p>
                    </div>
                  </div>
                  <button
                    className="ctb-action"
                    onClick={() => setActiveTab('my-class')}
                  >
                    Take Attendance
                  </button>
                </div>
              )}

              {/* ---- CLASSES & SUBJECTS BANNER ---- */}
              {(subjects.length > 0 || uniqueClasses.length > 0) && (
                <div className="teaching-overview-banner">
                  <div className="tob-header">
                    <span className="tob-icon">🎓</span>
                    <div>
                      <p className="tob-title">
                        {isTeacher ? 'Your Teaching Load' : 'Your Courses'}
                      </p>
                      <p className="tob-subtitle">
                        {subjects.length} subject{subjects.length === 1 ? '' : 's'}{' '}
                        · {uniqueClasses.length} class
                        {uniqueClasses.length === 1 ? '' : 'es'}
                      </p>
                    </div>
                  </div>

                  <div className="tob-tags">
                    {subjects.map((subject, index) => (
                      <span key={index} className="tob-tag">
                        {subject}
                      </span>
                    ))}
                    {uniqueClasses.map((cls, index) => (
                      <span key={index} className="tob-tag">
                        {cls}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* ---- ATTENDANCE STATUS BANNER ---- */}
              {hasCheckedInToday && (
                <div
                  className={`attendance-status-banner ${
                    todayStatus?.minutes_late > 0 ? 'late' : 'on-time'
                  }`}
                >
                  <span className="asb-icon">
                    {todayStatus?.minutes_late > 0 ? '⏰' : '✅'}
                  </span>
                  <div className="asb-body">
                    <strong>
                      Checked in at{' '}
                      {todayStatus?.check_in_at
                        ? new Date(todayStatus.check_in_at).toLocaleTimeString(
                            'en-NG',
                            { hour: '2-digit', minute: '2-digit' },
                          )
                        : '—'}
                      {todayStatus?.minutes_late > 0 &&
                        ` · ${todayStatus.minutes_late} min late`}
                    </strong>
                    <span>
                      {todayStatus?.check_out_at
                        ? `Checked out at ${new Date(
                            todayStatus.check_out_at,
                          ).toLocaleTimeString('en-NG', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : 'Remember to check out when you leave'}
                    </span>
                  </div>
                  <button
                    className="asb-action"
                    onClick={() => setActiveTab('my-attendance')}
                  >
                    View
                  </button>
                </div>
              )}

              {/* ---- STATS ---- */}
              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-icon">📋</div>
                  <div className="stat-value">{assignments.length}</div>
                  <div className="stat-label">Teaching Load</div>
                  <div className="stat-sub">Assignments</div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon">👨‍🎓</div>
                  <div className="stat-value">{students.length}</div>
                  <div className="stat-label">Students</div>
                  <div className="stat-sub">Under your care</div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon">📚</div>
                  <div className="stat-value">{subjects.length}</div>
                  <div className="stat-label">Subjects</div>
                  <div className="stat-sub">You teach</div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon">🏫</div>
                  <div className="stat-value">{uniqueClasses.length}</div>
                  <div className="stat-label">Classes</div>
                  <div className="stat-sub">Assigned</div>
                </div>
              </div>

              {/* ---- QUICK ACTIONS ---- */}
              <div className="dashboard-section">
                <h2>⚡ Quick Actions</h2>
                <div className="overview-grid">
                  <div className="info-card">
                    <h4>🤖 AI-Powered</h4>
                    <button
                      className="btn-primary"
                      onClick={() => {
                        setGenerationType('lesson_note');
                        setShowGenerateModal(true);
                      }}
                    >
                      📖 Generate Lesson Note
                    </button>
                    <button
                      className="btn-primary"
                      onClick={() => {
                        setGenerationType('lesson_plan');
                        setShowGenerateModal(true);
                      }}
                    >
                      📋 Generate Lesson Plan
                    </button>
                    <button
                      className="btn-primary"
                      onClick={() => {
                        setGenerationType('mcq');
                        setShowGenerateModal(true);
                      }}
                    >
                      ❓ Generate MCQs
                    </button>
                    <button
                      className="btn-primary"
                      onClick={() => {
                        setGenerationType('theory');
                        setShowGenerateModal(true);
                      }}
                    >
                      📝 Generate Theory
                    </button>
                  </div>

                  <div className="info-card">
                    <h4>⚡ Common Tasks</h4>
                    {myClass && (
                      <button
                        className="btn-secondary"
                        onClick={() => setActiveTab('my-class')}
                      >
                        🧑‍🏫 Take Class Attendance
                      </button>
                    )}
                    <button
                      className="btn-secondary"
                      onClick={() => navigateToQuestionBank('mcq')}
                    >
                      📚 Question Bank
                    </button>
                    <button
                      className="btn-secondary"
                      onClick={() => setActiveTab('question-papers')}
                    >
                      📄 Question Papers
                    </button>
                    <button
                      className="btn-secondary"
                      onClick={() => setActiveTab('class-students')}
                    >
                      👨‍🎓 View My Students
                    </button>
                    <button
                      className="btn-secondary"
                      onClick={handleResultEntry}
                    >
                      📝 Enter Results
                    </button>
                    <button
                      className="btn-secondary"
                      onClick={handleViewScores}
                    >
                      📋 View Scores
                    </button>
                    <button
                      className="btn-secondary"
                      onClick={handleTheoryReview}
                    >
                      📝 Theory Review
                    </button>
                    <button
                      className="btn-secondary"
                      onClick={() => setActiveTab('create-exam')}
                    >
                      🧪 Create Exam
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ================= DEDICATED SUB-PAGES ================= */}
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
                  {
                    sidebarGroups
                      .flatMap((g) => g.tabs)
                      .find((t) => t.id === activeTab)?.icon
                  }{' '}
                  {
                    sidebarGroups
                      .flatMap((g) => g.tabs)
                      .find((t) => t.id === activeTab)?.label
                  }
                </h2>
              </div>

              {/* ---------- MY CLASS (class teacher only) ---------- */}
              {activeTab === 'my-class' && myClass && user?.id && institution?.id && (
                <div className="dashboard-section full-width">
                  <ClassTeacherAttendance
                    classId={myClass.class_id}
                    className={myClass.class_name}
                    currentUserId={user.id}
                    institutionId={institution.id}
                    onSaved={() => {
                      // No-op for now — could refresh counts later
                    }}
                    onToast={(
                      type: 'success' | 'error' | 'info' | 'warning',
                      text: string,
                    ) => showMessage(type, text)}
                  />
                </div>
              )}

              {/* ---------- NOTIFICATIONS ---------- */}
              {activeTab === 'notifications' && (
                <div className="dashboard-section">
                  <div className="section-header-actions">
                    <h2>🔔 Notifications</h2>
                    <div className="header-actions-group">
                      {unreadAnnouncements > 0 && (
                        <button
                          className="notif-mark-all-btn"
                          onClick={markAllAnnouncementsRead}
                        >
                          ✓ Mark all as read
                        </button>
                      )}
                      <button
                        className="btn-secondary"
                        onClick={loadAnnouncements}
                        disabled={announcementsLoading}
                      >
                        {announcementsLoading ? 'Refreshing…' : '🔄 Refresh'}
                      </button>
                    </div>
                  </div>

                  {announcements.length === 0 ? (
                    <div className="notif-empty-state">
                      <span className="notif-empty-icon">🔔</span>
                      <h3>No updates yet</h3>
                      <p>
                        Platform announcements, new features, and maintenance
                        notices from JustCBT will appear here. Check back soon!
                      </p>
                    </div>
                  ) : (
                    <AnnouncementGroups
                      announcements={announcements}
                      onMarkRead={markOneAnnouncementRead}
                    />
                  )}
                </div>
              )}

              {/* ---------- CLASS STUDENTS ---------- */}
              {activeTab === 'class-students' && (
                <div className="dashboard-section">
                  <h2>👨‍🎓 Classes &amp; Students</h2>

                  <div className="filter-bar">
                    <select
                      value={selectedClass}
                      onChange={(e) => setSelectedClass(e.target.value)}
                      className="filter-select"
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
                    />
                    <span className="student-count">
                      {filteredStudents.length} students
                    </span>
                  </div>

                  {filteredStudents.length === 0 ? (
                    <div className="empty-state">
                      <div className="empty-state-icon">👨‍🎓</div>
                      <p>
                        No students found in your{' '}
                        {isTeacher ? 'classes' : 'courses'}.
                      </p>
                    </div>
                  ) : (
                    <div className="table-container">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Student ID</th>
                            <th>Name</th>
                            <th>Class</th>
                            <th>Gender</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredStudents.map((student) => (
                            <tr key={student.id}>
                              <td>
                                <strong>{student.student_id}</strong>
                              </td>
                              <td>
                                {student.first_name} {student.last_name}
                              </td>
                              <td>
                                {student.class_name ||
                                  student.department_name ||
                                  student.level_name ||
                                  'N/A'}
                              </td>
                              <td>{student.gender || 'N/A'}</td>
                              <td>
                                <span
                                  className={`badge ${
                                    student.is_active
                                      ? 'badge-success'
                                      : 'badge-danger'
                                  }`}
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

              {/* ---------- QUESTION BANK ---------- */}
              {activeTab === 'question-bank' && (
                <div className="dashboard-section full-width">
                  <div className="section-header-actions">
                    <h2>📚 Question Bank</h2>
                    <div className="header-actions-group">
                      <button
                        className="btn-primary"
                        onClick={() => navigateToQuestionBank('mcq')}
                      >
                        📝 Generate MCQs Questions with AI
                      </button>
                      <button
                        className="btn-secondary"
                        onClick={() => navigateToQuestionBank('theory')}
                      >
                        📖 Generate Theory Questions with AI
                      </button>
                    </div>
                  </div>
                  {institution && (
                    <div className="embedded-frame">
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

              {/* ---------- QUESTION PAPERS ---------- */}
              {activeTab === 'question-papers' && (
                <div className="dashboard-section full-width">
                  {institution && (
                    <QuestionPaperManager
                      institutionId={institution.id}
                      subjects={subjects}
                      branding={{
                        schoolName: schoolSettings?.school_name || institution.name,
                        address: schoolSettings?.address || '',
                        logoUrl: schoolSettings?.logo_url || null,
                      }}
                    />
                  )}
                </div>
              )}

              {/* ---------- LESSON NOTES ---------- */}
              {activeTab === 'lesson-notes' && (
                <div className="dashboard-section full-width">
                  <div className="section-header-actions">
                    <h2>📖 Lesson Notes</h2>
                    <div className="header-actions-group">
                      <button
                        className="btn-ai"
                        onClick={() => {
                          setGenerationType('lesson_note');
                          setShowGenerateModal(true);
                        }}
                      >
                        🤖 Generate Lesson Note (1 credit)
                      </button>
                      <button
                        className="btn-primary"
                        onClick={() => navigateToForm('lesson-note')}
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

              {/* ---------- LESSON PLANS ---------- */}
              {activeTab === 'lesson-plans' && (
                <div className="dashboard-section full-width">
                  <div className="section-header-actions">
                    <h2>📋 Lesson Plans</h2>
                    <div className="header-actions-group">
                      <button
                        className="btn-ai"
                        onClick={() => {
                          setGenerationType('lesson_plan');
                          setShowGenerateModal(true);
                        }}
                      >
                        🤖 Generate Lesson Plan (1 credit)
                      </button>
                      <button
                        className="btn-primary"
                        onClick={() => navigateToForm('lesson-plan')}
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

              {/* ---------- CREATE EXAM ---------- */}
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

              {/* ---------- GRADE & RESULTS ---------- */}
              {activeTab === 'grade-exam' && (
                <div className="dashboard-section full-width">
                  <div className="grade-header">
                    <h2>📊 Grade &amp; Results</h2>
                    <div className="grade-actions">
                      <button className="btn-warning" onClick={handleViewScores}>
                        📋 View Scores
                      </button>
                      <button className="btn-purple" onClick={handleTheoryReview}>
                        📝 Theory Review
                      </button>
                      <button className="btn-primary" onClick={handleResultEntry}>
                        📝 Enter Results
                      </button>
                    </div>
                  </div>

                  <div className="result-quick-links">
                    <div className="quick-link-card" onClick={handleViewScores}>
                      <span className="qlc-icon">📋</span>
                      <h4>View Scores</h4>
                      <p>Review and approve</p>
                    </div>
                    <div className="quick-link-card" onClick={handleTheoryReview}>
                      <span className="qlc-icon">📝</span>
                      <h4>Theory Review</h4>
                      <p>Review theory answers</p>
                    </div>
                    <div className="quick-link-card" onClick={handleResultEntry}>
                      <span className="qlc-icon">📝</span>
                      <h4>Enter Results</h4>
                      <p>Enter student scores</p>
                    </div>
                  </div>

                  <div className="dashboard-section">
                    <TeacherTheoryReview />
                  </div>
                </div>
              )}

              {/* ---------- CHECK-IN ---------- */}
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

              {/* ---------- MY ATTENDANCE ---------- */}
              {activeTab === 'my-attendance' && user?.id && institution?.id && (
                <div className="dashboard-section full-width">
                  <TeacherAttendance
                    currentUserId={user.id}
                    institutionId={institution.id}
                  />
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* ================= FLOATING CHECK-IN FAB ================= */}
      {institution?.id && !hasCheckedInToday && (
        <button
          className="scan-attendance-fab"
          onClick={() => setActiveTab('check-in')}
        >
          📲 Scan Attendance
        </button>
      )}

      {/* ================= GENERATE MODAL ================= */}
      {showGenerateModal && (
        <div className="modal-overlay" onClick={() => setShowGenerateModal(false)}>
          <div
            className="modal-content generate-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>
                {generationType === 'lesson_note' &&
                  '🤖 Generate Lesson Note (1 credit)'}
                {generationType === 'lesson_plan' &&
                  '🤖 Generate Lesson Plan (1 credit)'}
                {generationType === 'mcq' && '🤖 Generate MCQ Questions'}
                {generationType === 'theory' &&
                  '🤖 Generate Theory Questions'}
              </h3>
              <button
                className="modal-close"
                onClick={() => setShowGenerateModal(false)}
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div
                className={`modal-info-banner ${
                  generationType === 'mcq'
                    ? 'success'
                    : generationType === 'theory'
                    ? 'info'
                    : 'warning'
                }`}
              >
                {generationType === 'theory' && (
                  <p>
                    ℹ️ When you assign this exam
                    to students, it costs <strong>1 credit per student</strong> (AI
                    grading).
                  </p>
                )}
                {(generationType === 'lesson_note' ||
                  generationType === 'lesson_plan') && (
                  <p>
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
                  <div className="form-row">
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
                />
              </div>

              {showGeneratedPreview && generatedContent && (
                <div className="generated-content">
                  <div className="generated-header">
                    <h4>📄 Generated Preview</h4>
                    <div className="generated-actions">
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
                  <div className="content-preview">
                    <MarkdownRenderer content={generatedContent} />
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer">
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
                {generating ? 'Generating…' : '🚀 Generate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeacherDashboard;