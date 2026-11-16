/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import DOMPurify from 'dompurify';
import { supabase, supabaseAdmin } from '../../services/supabase/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { StudentCredentials } from './StudentCredentials';
import { ResultTemplateConfig } from './ResultTemplateConfig';
import { CompileResults } from './CompileResults';
import { ParentManagement } from './ParentManagement';
import { PromotionReview } from './PromotionReview';
import { QRDisplay } from './QRDisplay';
import { AttendanceDashboard } from './AttendanceDashboard';
import { TeacherSubmissionsView } from './TeacherSubmissionsView';
import { AttendanceScanner } from '../teacher/AttendanceScanner';
import { TeacherAttendance } from '../teacher/TeacherAttendance';
import { StudentIdCards } from './StudentIdCards';
import { FeeManagement } from './FeeManagement';
import { loadLatestFeeRecords, type FeeRecord } from '../../services/fees/feesService';
import './InstitutionAdminDashboard.css';
import {
  makeStudentEmail,
  generateSecurePassword,
} from '../../services/supabase/studentCredentials';

// ============================================
// INTERFACES
// ============================================
interface InstitutionProfile {
  id: string;
  name: string;
  type: 'secondary' | 'university' | 'polytechnic' | 'college';
  abbreviation: string;
  subscription_status: string;
  subscription_plan: string | null;
  subscription_expires_at: string | null;
  max_lecturers: number;
  max_students: number;
  contact_email: string | null;
  phone: string | null;
  logo_url: string | null;
  is_active: boolean;
}

interface SchoolSettings {
  id?: string;
  institution_id: string;
  logo_url: string | null;
  school_name: string;
  motto: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  established_year: number | null;
  currency: string;
  opening_time?: string;
  closing_time?: string;
  late_grace_minutes?: number;
  early_departure_grace_minutes?: number;
  attendance_threshold_pct?: number;
  block_results_when_owing?: boolean;
  fee_hold_message?: string | null;
}

interface AcademicSession {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  created_at: string;
}

interface Class {
  id: string;
  name: string;
  code: string;
  category: 'junior' | 'senior';
  stream: string | null;
  academic_session_id: string | null;
  session_name?: string;
  student_count?: number;
  created_at: string;
}

interface Department {
  id: string;
  name: string;
  code: string;
  faculty: string | null;
  created_at: string;
}

interface Level {
  id: string;
  name: string;
  code: string;
  category: 'undergraduate' | 'postgraduate';
  created_at: string;
}

interface Course {
  id: string;
  code: string;
  title: string;
  credits: number;
  department_id: string | null;
  level_id: string | null;
  semester: 'first' | 'second';
  description: string | null;
  department_name?: string;
  level_name?: string;
  created_at: string;
}

interface Student {
  id: string;
  profile_id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  email: string;
  gender: string;
  date_of_birth: string | null;
  class_id: string | null;
  department_id: string | null;
  level_id: string | null;
  admission_number: string | null;
  matric_number: string | null;
  parent_contact: string | null;
  parent_email: string | null;
  student_type: string;
  is_active: boolean;
  class_name?: string;
  department_name?: string;
  level_name?: string;
  temp_password?: string;
  photo_url?: string | null;
  photo_updated_at?: string | null;
  fees_status?: string;
  fees_balance?: number;
  fees_last_updated?: string | null;
  created_at: string;
}

interface Teacher {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  staff_id: string | null;
  is_active: boolean;
  created_at: string;
}

interface Subject {
  id: string;
  name: string;
  code: string;
  description: string | null;
  created_at: string;
}

interface TeacherSubject {
  id: string;
  teacher_id: string;
  subject_id: string;
  class_id: string;
  academic_session_id: string;
  teacher_name?: string;
  subject_name?: string;
  class_name?: string;
  created_at: string;
}

interface TeacherCourse {
  id: string;
  teacher_id: string;
  course_id: string;
  academic_session_id: string;
  teacher_name?: string;
  course_title?: string;
  course_code?: string;
  created_at: string;
}

interface ClassTeacher {
  id: string;
  institution_id: string;
  class_id: string;
  teacher_id: string;
  academic_session_id: string | null;
  assigned_at: string;
  teacher_name?: string;
  class_name?: string;
}

interface InviteLink {
  id: string;
  institution_id: string;
  invite_code: string;
  full_link: string;
  created_by: string;
  expires_at: string;
  status: 'active' | 'used' | 'expired' | 'inactive';
  role: 'teacher' | 'lecturer' | 'institution_admin';
  is_used: boolean;
  used_at: string | null;
  created_at: string;
}

interface CreditBalance {
  balance: number;
  lifetime_earned: number;
  lifetime_used: number;
}

interface TeacherSubmission {
  teacher_id: string;
  teacher_name: string;
  lesson_notes_published: number;
  lesson_plans_published: number;
  exams_published: number;
  total: number;
  status: 'complete' | 'partial' | 'none';
  workload?: { classCount: number; subjectCount: number; studentCount: number };
}

interface LoginSheetStudent {
  student_id: string;
  first_name: string;
  last_name: string;
  email: string;
  password: string;
}

interface Message {
  type: 'success' | 'error' | 'info' | 'warning';
  text: string;
  link?: string;
  linkLabel?: string;
}

interface SubscriptionInfo {
  declaredStatus: string;
  effectiveStatus: string;
  daysRemaining: number | null;
  expiresAt: string | null;
  isActive: boolean;
  plan: string | null;
}

interface AttendanceToast {
  id: string;
  teacher: string;
  time: string;
  status: string;
  minutes_late: number;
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

interface ArchivedResult {
  id: string;
  session_name: string;
  class_name: string;
  student_count: number;
  published_at: string;
  file_url?: string | null;
  notes?: string | null;
}

// ============================================
// TAB TYPE
// ============================================
type Tab =
  | 'overview' | 'academic' | 'classes' | 'students' | 'teachers'
  | 'subjects' | 'departments' | 'levels' | 'courses' | 'invitations'
  | 'credits' | 'settings' | 'credentials' | 'result-templates'
  | 'result-view' | 'submissions' | 'parents' | 'promotion'
  | 'promotion-archive'
  | 'attendance-qr' | 'attendance' | 'scan-attendance'
  | 'notifications'
  | 'fees'
  | 'id-cards'
  | 'class-teachers';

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
// GROUPED ANNOUNCEMENTS (institution admin view)
// ============================================
const AnnouncementGroups = ({
  announcements,
  onMarkRead,
}: {
  announcements: PlatformAnnouncement[];
  onMarkRead: (id: string) => void;
}) => {
  // Group by section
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
// COMPONENT
// ============================================
export const InstitutionAdminDashboard = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  // ============ STATE ============
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);
  const dataLoadedRef = useRef(false);

  const [showSubscriptionPopover, setShowSubscriptionPopover] = useState(false);
  const subPopoverRef = useRef<HTMLDivElement>(null);

  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(false);

  const [institution, setInstitution] = useState<InstitutionProfile | null>(null);
  const [institutionType, setInstitutionType] =
    useState<'secondary' | 'university' | 'polytechnic' | 'college'>('secondary');
  const [institutionId, setInstitutionId] = useState<string | null>(null);
  const isSecondary = institutionType === 'secondary';
  const isUniversity =
    institutionType === 'university' ||
    institutionType === 'polytechnic' ||
    institutionType === 'college';

  const [subscriptionInfo, setSubscriptionInfo] = useState<SubscriptionInfo | null>(null);
  const [countdownTick, setCountdownTick] = useState(0);

  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings>({
    institution_id: '', logo_url: null, school_name: '', motto: '', address: '',
    phone: '', email: '', website: '', established_year: null, currency: '₦',
    block_results_when_owing: true,
    fee_hold_message: null,
  });
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoProcessingMsg, setLogoProcessingMsg] = useState<string | null>(null);

  const [openingTime, setOpeningTime] = useState('07:30');
  const [closingTime, setClosingTime] = useState('14:30');
  const [lateGrace, setLateGrace] = useState(5);
  const [earlyGrace, setEarlyGrace] = useState(5);
  const [attendanceThreshold, setAttendanceThreshold] = useState(80);
  const [savingHours, setSavingHours] = useState(false);

  const [academicSessions, setAcademicSessions] = useState<AcademicSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');

  const [classes, setClasses] = useState<Class[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [levels, setLevels] = useState<Level[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);

  const [students, setStudents] = useState<Student[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all');
  const [selectedDepartmentFilter, setSelectedDepartmentFilter] = useState<string>('all');
  const [selectedLevelFilter, setSelectedLevelFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [showLoginSheetModal, setShowLoginSheetModal] = useState(false);
  const [loginSheetClassId, setLoginSheetClassId] = useState('');
  const [loginSheetStudents, setLoginSheetStudents] = useState<LoginSheetStudent[]>([]);
  const [showCSVImportModal, setShowCSVImportModal] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvPreview, setCsvPreview] = useState<any[]>([]);

  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [showBulkAssignmentModal, setShowBulkAssignmentModal] = useState(false);
  const [bulkTeacherId, setBulkTeacherId] = useState('');
  const [bulkSubjectIds, setBulkSubjectIds] = useState<string[]>([]);
  const [bulkClassIds, setBulkClassIds] = useState<string[]>([]);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teacherSubjects, setTeacherSubjects] = useState<TeacherSubject[]>([]);
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [assignmentTeacherId, setAssignmentTeacherId] = useState('');
  const [assignmentSubjectId, setAssignmentSubjectId] = useState('');
  const [assignmentClassId, setAssignmentClassId] = useState('');

  const [teacherCourses, setTeacherCourses] = useState<TeacherCourse[]>([]);
  const [showCourseAssignmentModal, setShowCourseAssignmentModal] = useState(false);
  const [courseAssignmentTeacherId, setCourseAssignmentTeacherId] = useState('');
  const [courseAssignmentCourseId, setCourseAssignmentCourseId] = useState('');

  // ---- Class Teachers ----
  const [classTeachers, setClassTeachers] = useState<ClassTeacher[]>([]);
  const [showClassTeacherModal, setShowClassTeacherModal] = useState(false);
  const [ctClassId, setCtClassId] = useState('');
  const [ctTeacherId, setCtTeacherId] = useState('');

  const [inviteLinks, setInviteLinks] = useState<InviteLink[]>([]);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] =
    useState<'teacher' | 'lecturer' | 'institution_admin'>('teacher');

  const [creditBalance, setCreditBalance] = useState<CreditBalance | null>(null);
  const [creditTransactions, setCreditTransactions] = useState<any[]>([]);

  const [stats, setStats] = useState({
    totalTeachers: 0, activeTeachers: 0, totalStudents: 0, activeStudents: 0,
    totalClasses: 0, totalSubjects: 0, totalDepartments: 0, totalCourses: 0,
    pendingInvitations: 0, creditBalance: 0, lessonNotesPublished: 0,
    lessonPlansPublished: 0, examsPublished: 0, teachersWithCompleteSubmissions: 0,
  });

  const [teacherSubmissions, setTeacherSubmissions] = useState<TeacherSubmission[]>([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);

  const [showStudentVerificationModal, setShowStudentVerificationModal] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState('');
  const [verificationMatric, setVerificationMatric] = useState('');

  const [formLoading, setFormLoading] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  const [newAttendanceCount, setNewAttendanceCount] = useState(0);
  const [attendanceToast, setAttendanceToast] = useState<AttendanceToast | null>(null);

  const [archivedResults, setArchivedResults] = useState<ArchivedResult[]>([]);
  const [archiveLoading, setArchiveLoading] = useState(false);

  // ---- Fees ----
  const [latestFees, setLatestFees] = useState<Record<string, FeeRecord>>({});

  const navigateToForm = (type: string) => {
    navigate(`/institution-admin/forms/${type}`);
  };

  // ============================================
  // SUBSCRIPTION / TRIAL
  // ============================================
  const loadSubscriptionInfo = useCallback(async (instId: string) => {
    try {
      const { data, error } = await supabase
        .from('institution_effective_status')
        .select('effective_status, days_remaining, subscription_expires_at')
        .eq('id', instId)
        .maybeSingle();

      if (!error && data) {
        setSubscriptionInfo({
          declaredStatus: data.effective_status,
          effectiveStatus: data.effective_status,
          daysRemaining: data.days_remaining ?? null,
          expiresAt: data.subscription_expires_at ?? null,
          isActive: ['trial', 'active'].includes(data.effective_status),
          plan: data.effective_status === 'trial' ? 'trial' : 'paid',
        });
        return;
      }

      const { data: rawInst } = await supabase
        .from('institutions')
        .select('subscription_status, subscription_expires_at, subscription_plan, is_active')
        .eq('id', instId)
        .maybeSingle();

      if (!rawInst) return;

      const expires = rawInst.subscription_expires_at
        ? new Date(rawInst.subscription_expires_at).getTime() : 0;
      const now = Date.now();
      const daysRemaining = expires > 0 ? Math.max(0, Math.ceil((expires - now) / 86_400_000)) : null;
      const isLive = rawInst.is_active &&
        ['trial', 'active'].includes(rawInst.subscription_status) && expires > now;

      setSubscriptionInfo({
        declaredStatus: rawInst.subscription_status || 'inactive',
        effectiveStatus: isLive ? rawInst.subscription_status : 'expired',
        daysRemaining,
        expiresAt: rawInst.subscription_expires_at,
        isActive: isLive,
        plan: rawInst.subscription_plan,
      });
    } catch (err) {
      console.error('Error loading subscription info:', err);
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(() => setCountdownTick((t) => t + 1), 60_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (subPopoverRef.current && !subPopoverRef.current.contains(e.target as Node)) {
        setShowSubscriptionPopover(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // ============================================
  // LOAD USER PROFILE
  // ============================================
  const loadUserProfile = useCallback(async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase
        .from('profiles').select('*').eq('id', user.id).single();
      if (error) { console.error('Error loading user profile:', error); return; }
      if (data) {
        setInstitutionId(data.institution_id);
        if (data.institution_id) {
          await loadInstitutionData(data.institution_id);
          await loadSchoolSettings(data.institution_id);
          await loadSubscriptionInfo(data.institution_id);
          await loadAnnouncements();
        }
      }
    } catch (error) {
      console.error('Error loading user profile:', error);
    }
  }, [user?.id]);

  const loadInstitutionData = useCallback(async (instId: string) => {
    try {
      const { data, error } = await supabase
        .from('institutions').select('*').eq('id', instId).single();
      if (error) { console.error('Error loading institution:', error); return; }
      if (data) { setInstitution(data); setInstitutionType(data.type); }
    } catch (error) {
      console.error('Error loading institution:', error);
    }
  }, []);

  const loadSchoolSettings = useCallback(
    async (instId: string) => {
      try {
        const { data, error } = await supabase
          .from('school_settings').select('*').eq('institution_id', instId).maybeSingle();

        if (error && error.code !== 'PGRST116') {
          console.error('Error loading school settings:', error); return;
        }

        if (data) {
          setSchoolSettings({
            id: data.id, institution_id: data.institution_id,
            logo_url: data.logo_url || null,
            school_name: data.school_name || institution?.name || '',
            motto: data.motto || '', address: data.address || '',
            phone: data.phone || '', email: data.email || '',
            website: data.website || '',
            established_year: data.established_year || null,
            currency: data.currency || '₦',
            opening_time: data.opening_time || '07:30',
            closing_time: data.closing_time || '14:30',
            late_grace_minutes: data.late_grace_minutes ?? 5,
            early_departure_grace_minutes: data.early_departure_grace_minutes ?? 5,
            attendance_threshold_pct: data.attendance_threshold_pct ?? 80,
            block_results_when_owing: data.block_results_when_owing ?? true,
            fee_hold_message: data.fee_hold_message || null,
          });
          if (data.logo_url) setLogoPreview(data.logo_url + `?t=${Date.now()}`);
          setOpeningTime(data.opening_time ? data.opening_time.slice(0, 5) : '07:30');
          setClosingTime(data.closing_time ? data.closing_time.slice(0, 5) : '14:30');
          setLateGrace(data.late_grace_minutes ?? 5);
          setEarlyGrace(data.early_departure_grace_minutes ?? 5);
          setAttendanceThreshold(data.attendance_threshold_pct ?? 80);
        } else {
          const { data: newData, error: createError } = await supabase
            .from('school_settings')
            .insert({ institution_id: instId, school_name: institution?.name || '', currency: '₦' })
            .select().single();
          if (!createError && newData) {
            setSchoolSettings({
              id: newData.id, institution_id: newData.institution_id,
              logo_url: newData.logo_url || null,
              school_name: newData.school_name || institution?.name || '',
              motto: newData.motto || '', address: newData.address || '',
              phone: newData.phone || '', email: newData.email || '',
              website: newData.website || '',
              established_year: newData.established_year || null,
              currency: newData.currency || '₦',
              block_results_when_owing: true,
              fee_hold_message: null,
            });
          }
        }
      } catch (error) {
        console.error('Error loading school settings:', error);
      }
    },
    [institution?.name],
  );

  // ============================================
  // ANNOUNCEMENTS (rich text + sections + pinning)
  // ============================================
  const loadAnnouncements = useCallback(async () => {
    setAnnouncementsLoading(true);
    try {
      const { data, error } = await supabase
        .from('platform_announcements')
        .select('id, title, body, body_html, section, is_pinned, created_at, category')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) {
        setAnnouncements([
          {
            id: 'welcome',
            title: '👋 Welcome to JustCBT',
            body: 'Platform updates, new features, and maintenance notices will appear here.',
            body_html:
              '<p>Platform updates, new features, and maintenance notices will appear here.</p>',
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
  // PROMOTION ARCHIVE
  // ============================================
  const loadArchive = useCallback(async () => {
    if (!institutionId) return;
    setArchiveLoading(true);
    try {
      const { data, error } = await supabase
        .from('archived_results')
        .select('*')
        .eq('institution_id', institutionId)
        .order('published_at', { ascending: false });

      if (error) {
        setArchivedResults([]);
        return;
      }
      setArchivedResults((data || []) as ArchivedResult[]);
    } finally {
      setArchiveLoading(false);
    }
  }, [institutionId]);

  const exportArchiveItem = (item: ArchivedResult) => {
    if (item.file_url) { window.open(item.file_url, '_blank'); return; }
    const csv = [
      `Session,${item.session_name}`,
      `Class,${item.class_name}`,
      `Students,${item.student_count}`,
      `Published,${item.published_at}`,
      `Notes,${item.notes || ''}`,
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.session_name}_${item.class_name}_results.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportAllArchive = () => {
    if (archivedResults.length === 0) return;
    const rows = [
      'Session,Class,Students,Published,Notes',
      ...archivedResults.map(
        (r) => `${r.session_name},"${r.class_name}",${r.student_count},${r.published_at},"${r.notes || ''}"`,
      ),
    ].join('\n');
    const blob = new Blob([rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `results_archive_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ============================================
  // LOGO PROCESSING
  // ============================================
  const MAX_LOGO_BYTES = 1 * 1024 * 1024;
  const LOGO_TARGET_SIZE = 400;

  const fileToImage = (file: File): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = URL.createObjectURL(file);
    });

  const processLogo = async (
    file: File,
  ): Promise<{ blob: Blob; previewUrl: string; warning: string | null }> => {
    const img = await fileToImage(file);
    const isSquare = Math.abs(img.width - img.height) < 2;
    const isBig = file.size > MAX_LOGO_BYTES || img.width > LOGO_TARGET_SIZE || img.height > LOGO_TARGET_SIZE;

    const canvas = document.createElement('canvas');
    canvas.width = LOGO_TARGET_SIZE;
    canvas.height = LOGO_TARGET_SIZE;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, LOGO_TARGET_SIZE, LOGO_TARGET_SIZE);

    const side = Math.min(img.width, img.height);
    const sx = (img.width - side) / 2;
    const sy = (img.height - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, 0, 0, LOGO_TARGET_SIZE, LOGO_TARGET_SIZE);

    let quality = 0.92;
    let blob: Blob | null = null;
    for (let i = 0; i < 8; i++) {
      blob = await new Promise<Blob | null>((res) =>
        canvas.toBlob((b) => res(b), 'image/jpeg', quality),
      );
      if (blob && blob.size <= MAX_LOGO_BYTES) break;
      quality -= 0.1;
    }
    if (!blob) throw new Error('Could not process logo');

    let warning: string | null = null;
    if (!isSquare && isBig) warning = 'Your logo was cropped to a 1:1 square and compressed.';
    else if (!isSquare) warning = 'Your logo was cropped to a 1:1 square to fit the display area.';
    else if (isBig) warning = 'Your logo was compressed to fit the 1 MB limit.';

    return { blob, previewUrl: URL.createObjectURL(blob), warning };
  };

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setLogoError(null);
    setLogoProcessingMsg(null);
    if (!file) { setLogoFile(null); setLogoPreview(null); return; }
    if (!file.type.startsWith('image/')) {
      setLogoError('Please select an image file (PNG, JPG, WEBP).');
      e.target.value = '';
      return;
    }
    try {
      setLogoProcessingMsg('Processing image…');
      const { blob, previewUrl, warning } = await processLogo(file);
      const processedFile = new File([blob], 'logo.jpg', { type: 'image/jpeg' });
      setLogoFile(processedFile);
      setLogoPreview(previewUrl);
      setLogoProcessingMsg(warning);
    } catch (err: any) {
      setLogoError(err.message || 'Failed to process image.');
      setLogoFile(null);
      e.target.value = '';
    }
  };

  const uploadLogo = async (): Promise<string | null> => {
    if (!logoFile || !institutionId) return null;
    try {
      const fileName = `school_logo_${institutionId}.jpg`;
      const filePath = `school-logos/${fileName}`;
      const { error: uploadError } = await supabase.storage
        .from('school-assets')
        .upload(filePath, logoFile, { upsert: true, contentType: 'image/jpeg' });
      if (uploadError) { setLogoError('Failed to upload logo.'); return null; }
      const { data: { publicUrl } } = supabase.storage.from('school-assets').getPublicUrl(filePath);
      return publicUrl + `?t=${Date.now()}`;
    } catch (error) {
      console.error('Error uploading logo:', error);
      setLogoError('An error occurred during upload.');
      return null;
    }
  };

  const handleSaveSchoolSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsLoading(true);
    setLogoError(null);
    try {
      let logoUrl = schoolSettings.logo_url;
      if (logoFile) {
        const uploadedUrl = await uploadLogo();
        if (uploadedUrl) { logoUrl = uploadedUrl; setLogoPreview(uploadedUrl); }
        else if (logoError) { setSettingsLoading(false); return; }
      }
      const updateData = {
        school_name: schoolSettings.school_name,
        motto: schoolSettings.motto,
        address: schoolSettings.address,
        phone: schoolSettings.phone,
        email: schoolSettings.email,
        website: schoolSettings.website,
        established_year: schoolSettings.established_year,
        currency: schoolSettings.currency,
        logo_url: logoUrl,
        block_results_when_owing: schoolSettings.block_results_when_owing ?? true,
        fee_hold_message: schoolSettings.fee_hold_message || null,
        updated_at: new Date().toISOString(),
      };
      const { error } = await supabase
        .from('school_settings').update(updateData).eq('institution_id', institutionId);
      if (error) throw error;
      setSchoolSettings((p) => ({ ...p, ...updateData }));
      setLogoFile(null);
      setLogoProcessingMsg(null);
      showMessage('success', '✅ Settings saved!');
    } catch (error: any) {
      showMessage('error', `Failed to save settings: ${error.message}`);
    } finally {
      setSettingsLoading(false);
    }
  };

  const handleSaveAttendanceRules = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!institutionId) return;
    setSavingHours(true);
    try {
      const { error } = await supabase
        .from('school_settings')
        .update({
          opening_time: openingTime,
          closing_time: closingTime,
          late_grace_minutes: lateGrace,
          early_departure_grace_minutes: earlyGrace,
          attendance_threshold_pct: attendanceThreshold,
          updated_at: new Date().toISOString(),
        })
        .eq('institution_id', institutionId);
      if (error) throw error;
      showMessage('success', '✅ Attendance rules updated.');
    } catch (err: any) {
      showMessage('error', `Failed to save: ${err.message}`);
    } finally {
      setSavingHours(false);
    }
  };

  // ============================================
  // TEACHER WORKLOAD
  // ============================================
  const calculateTeacherWorkload = useCallback(
    async (teacherId: string) => {
      try {
        const { data: assignedWorkloads, error: classError } = await supabase
          .from('teacher_subjects').select('class_id, subject_id')
          .eq('teacher_id', teacherId).eq('academic_session_id', selectedSessionId);
        if (classError) return { classCount: 0, subjectCount: 0, studentCount: 0 };

        const uniqueClassIds = [...new Set(assignedWorkloads?.map((i) => i.class_id).filter(Boolean) || [])];
        const uniqueSubjectIds = [...new Set(assignedWorkloads?.map((i) => i.subject_id).filter(Boolean) || [])];
        if (uniqueClassIds.length === 0) return { classCount: 0, subjectCount: 0, studentCount: 0 };

        const { count } = await supabase
          .from('students').select('id', { count: 'exact', head: true })
          .in('class_id', uniqueClassIds).eq('institution_id', institutionId).eq('is_active', true);

        return {
          classCount: uniqueClassIds.length,
          subjectCount: uniqueSubjectIds.length,
          studentCount: count || 0,
        };
      } catch {
        return { classCount: 0, subjectCount: 0, studentCount: 0 };
      }
    },
    [institutionId, selectedSessionId],
  );

  // ============================================
  // TEACHER SUBMISSIONS
  // ============================================
  const loadTeacherSubmissions = useCallback(async () => {
    if (!institutionId || !selectedSessionId) return;
    try {
      setSubmissionsLoading(true);

      const { data: teacherList, error: teacherError } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, email')
        .eq('institution_id', institutionId)
        .in('role', ['teacher', 'lecturer'])
        .eq('is_active', true);

      if (teacherError) throw teacherError;
      if (!teacherList || teacherList.length === 0) {
        setTeacherSubmissions([]);
        setSubmissionsLoading(false);
        return;
      }

      const teacherIds = teacherList.map((t) => t.id);

      const { data: allLessonNotes } = await supabase
        .from('lesson_notes')
        .select('created_by, title, is_published')
        .in('created_by', teacherIds)
        .eq('institution_id', institutionId)
        .eq('is_published', true);

      let lessonNotes: any[] = [];
      let lessonPlans: any[] = [];
      if (allLessonNotes && allLessonNotes.length > 0) {
        lessonNotes = allLessonNotes.filter((item) => {
          if (!item.title) return false;
          const t = item.title.toLowerCase();
          return t.startsWith('lesson note:') || (t.includes('lesson note') && !t.includes('lesson plan'));
        });
        lessonPlans = allLessonNotes.filter((item) => {
          if (!item.title) return false;
          const t = item.title.toLowerCase();
          return t.startsWith('lesson plan:') || t.includes('lesson plan');
        });
      }

      const { data: exams } = await supabase
        .from('exams')
        .select('created_by, published_at')
        .in('created_by', teacherIds)
        .eq('institution_id', institutionId)
        .not('published_at', 'is', null);

      const lnCounts: Record<string, number> = {};
      lessonNotes.forEach((ln: any) => { lnCounts[ln.created_by] = (lnCounts[ln.created_by] || 0) + 1; });
      const lpCounts: Record<string, number> = {};
      lessonPlans.forEach((lp: any) => { lpCounts[lp.created_by] = (lpCounts[lp.created_by] || 0) + 1; });
      const eCounts: Record<string, number> = {};
      exams?.forEach((e: any) => { eCounts[e.created_by] = (eCounts[e.created_by] || 0) + 1; });

      const submissions: TeacherSubmission[] = await Promise.all(
        teacherList.map(async (teacher: any) => {
          const ln = lnCounts[teacher.id] || 0;
          const lp = lpCounts[teacher.id] || 0;
          const ex = eCounts[teacher.id] || 0;
          const total = ln + lp + ex;
          const workload = await calculateTeacherWorkload(teacher.id);
          let status: 'complete' | 'partial' | 'none' = 'none';
          if (total >= 3) status = 'complete';
          else if (total > 0) status = 'partial';
          return {
            teacher_id: teacher.id,
            teacher_name: `${teacher.first_name} ${teacher.last_name}`.trim(),
            lesson_notes_published: ln,
            lesson_plans_published: lp,
            exams_published: ex,
            total, status, workload,
          };
        }),
      );

      setStats((prev) => ({
        ...prev,
        lessonNotesPublished: submissions.reduce((s, x) => s + x.lesson_notes_published, 0),
        lessonPlansPublished: submissions.reduce((s, x) => s + x.lesson_plans_published, 0),
        examsPublished: submissions.reduce((s, x) => s + x.exams_published, 0),
        teachersWithCompleteSubmissions: submissions.filter((s) => s.status === 'complete').length,
      }));

      setTeacherSubmissions(submissions);
    } catch (error) {
      console.error('❌ Error loading teacher submissions:', error);
    } finally {
      setSubmissionsLoading(false);
    }
  }, [institutionId, selectedSessionId, calculateTeacherWorkload]);

  // ============================================
  // LOADERS
  // ============================================
  const loadAcademicSessions = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('academic_sessions').select('*')
        .eq('institution_id', institutionId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setAcademicSessions(data || []);
      if (data && data.length > 0 && !selectedSessionId) {
        const current = data.find((s: { is_current: boolean }) => s.is_current);
        setSelectedSessionId(current?.id || data[0]?.id || '');
      }
    } catch (error) { console.error('Error loading sessions:', error); }
  }, [institutionId]);

  const loadClasses = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('classes')
        .select(`*, academic_sessions!classes_session_id_fkey(name)`)
        .eq('institution_id', institutionId)
        .order('name', { ascending: true });
      if (error) throw error;
      const mapped = (data || []).map((cls: any) => ({
        ...cls, session_name: cls.academic_sessions?.name, student_count: 0,
      }));
      setClasses(mapped);

      const { data: studentData } = await supabase
        .from('students').select('class_id')
        .eq('institution_id', institutionId).eq('is_active', true);

      if (studentData) {
        const counts: Record<string, number> = {};
        studentData.forEach((s: any) => { if (s.class_id) counts[s.class_id] = (counts[s.class_id] || 0) + 1; });
        setClasses((prev) => prev.map((cls) => ({ ...cls, student_count: counts[cls.id] || 0 })));
      }
    } catch (error) { console.error('Error loading classes:', error); }
  }, [institutionId]);

  const loadDepartments = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('departments').select('*')
        .eq('institution_id', institutionId).order('name', { ascending: true });
      if (error) throw error;
      setDepartments(data || []);
    } catch (error) { console.error('Error loading departments:', error); }
  }, [institutionId]);

  const loadLevels = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('levels').select('*')
        .eq('institution_id', institutionId).order('code', { ascending: true });
      if (error) throw error;
      setLevels(data || []);
    } catch (error) { console.error('Error loading levels:', error); }
  }, [institutionId]);

  const loadCourses = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('courses').select(`*, departments!inner(name), levels!inner(name)`)
        .eq('institution_id', institutionId).order('code', { ascending: true });
      if (error) throw error;
      setCourses((data || []).map((c: any) => ({
        ...c, department_name: c.departments?.name, level_name: c.levels?.name,
      })));
    } catch (error) { console.error('Error loading courses:', error); }
  }, [institutionId]);

  const loadStudents = useCallback(async () => {
    if (!institutionId) return;
    try {
      let query = supabase
        .from('students').select(`*, profiles!left(first_name, last_name, email)`)
        .eq('institution_id', institutionId);
      if (isSecondary) query = query.eq('student_type', 'secondary');
      else query = query.eq('student_type', 'university');

      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) throw error;

      const mapped = (data || []).map((s: any) => ({
        ...s,
        first_name: s.profiles?.first_name || s.first_name || '',
        last_name: s.profiles?.last_name || s.last_name || '',
        email: s.profiles?.email || s.email || '',
        class_name: '', department_name: '', level_name: '',
        photo_url: s.photo_url || null,
        photo_updated_at: s.photo_updated_at || null,
        fees_status: s.fees_status || 'unpaid',
        fees_balance: s.fees_balance || 0,
        fees_last_updated: s.fees_last_updated || null,
      }));
      setStudents(mapped);

      if (mapped.length > 0) {
        const ids = mapped.map((s: any) => s.id);
        if (isSecondary) {
          const { data: classData } = await supabase
            .from('students').select('id, class_id, classes!inner(name)').in('id', ids);
          if (classData) {
            const cm: Record<string, string> = {};
            classData.forEach((s: any) => { if (s.classes) cm[s.id] = s.classes.name; });
            setStudents((prev) => prev.map((s) => ({ ...s, class_name: cm[s.id] || '' })));
          }
        } else {
          const { data: deptData } = await supabase
            .from('students')
            .select('id, department_id, level_id, departments!inner(name), levels!inner(name)')
            .in('id', ids);
          if (deptData) {
            const dm: Record<string, string> = {};
            const lm: Record<string, string> = {};
            deptData.forEach((s: any) => {
              if (s.departments) dm[s.id] = s.departments.name;
              if (s.levels) lm[s.id] = s.levels.name;
            });
            setStudents((prev) => prev.map((s) => ({
              ...s, department_name: dm[s.id] || '', level_name: lm[s.id] || '',
            })));
          }
        }
      }
    } catch (error) {
      console.error('Error loading students:', error);
      setStudents([]);
    }
  }, [institutionId, isSecondary]);

  const loadTeachers = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('profiles').select('*')
        .eq('institution_id', institutionId)
        .in('role', ['teacher', 'lecturer'])
        .order('created_at', { ascending: false });
      if (error) throw error;
      setTeachers(data || []);
    } catch (error) { console.error('Error loading teachers:', error); }
  }, [institutionId]);

  const loadSubjects = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('subjects').select('*')
        .eq('institution_id', institutionId).order('name', { ascending: true });
      if (error) throw error;
      setSubjects(data || []);
    } catch (error) { console.error('Error loading subjects:', error); }
  }, [institutionId]);

  const loadTeacherSubjects = useCallback(async () => {
    if (!institutionId || !selectedSessionId) return;
    try {
      const { data, error } = await supabase
        .from('teacher_subjects')
        .select(`*, profiles!teacher_id(first_name, last_name), subjects!subject_id(name, code), classes!class_id(name)`)
        .eq('academic_session_id', selectedSessionId);
      if (error) throw error;
      setTeacherSubjects((data || []).map((ts: any) => ({
        ...ts,
        teacher_name: ts.profiles ? `${ts.profiles.first_name} ${ts.profiles.last_name}` : '',
        subject_name: ts.subjects?.name || '',
        class_name: ts.classes?.name || '',
      })));
    } catch (error) { console.error('Error loading teacher subjects:', error); }
  }, [institutionId, selectedSessionId]);

  const loadTeacherCourses = useCallback(async () => {
    if (!institutionId || !selectedSessionId) return;
    try {
      const { data, error } = await supabase
        .from('teacher_courses')
        .select(`*, profiles!teacher_id(first_name, last_name), courses!course_id(code, title)`)
        .eq('academic_session_id', selectedSessionId);
      if (error) throw error;
      setTeacherCourses((data || []).map((tc: any) => ({
        ...tc,
        teacher_name: tc.profiles ? `${tc.profiles.first_name} ${tc.profiles.last_name}` : '',
        course_title: tc.courses?.title || '',
        course_code: tc.courses?.code || '',
      })));
    } catch (error) { console.error('Error loading teacher courses:', error); }
  }, [institutionId, selectedSessionId]);

  // ---------- Class Teachers ----------
  const loadClassTeachers = useCallback(async () => {
    if (!institutionId) return;
    try {
      let query = supabase
        .from('class_teachers')
        .select(`*, profiles!teacher_id(first_name, last_name), classes!class_id(name, code)`)
        .eq('institution_id', institutionId);
      if (selectedSessionId) query = query.eq('academic_session_id', selectedSessionId);

      const { data, error } = await query;
      if (error) throw error;

      setClassTeachers((data || []).map((ct: any) => ({
        ...ct,
        teacher_name: ct.profiles ? `${ct.profiles.first_name} ${ct.profiles.last_name}` : '',
        class_name: ct.classes?.name || '',
      })));
    } catch (error) {
      console.error('Error loading class teachers:', error);
      setClassTeachers([]);
    }
  }, [institutionId, selectedSessionId]);

  const handleAssignClassTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      if (!ctClassId || !ctTeacherId) throw new Error('Please select both a class and a teacher');

      await supabase
        .from('class_teachers')
        .delete()
        .eq('class_id', ctClassId)
        .eq('institution_id', institutionId)
        .eq('academic_session_id', selectedSessionId || '00000000-0000-0000-0000-000000000000');

      const { error } = await supabase.from('class_teachers').insert({
        institution_id: institutionId,
        class_id: ctClassId,
        teacher_id: ctTeacherId,
        academic_session_id: selectedSessionId || null,
        assigned_by: user?.id,
      });
      if (error) throw error;

      showMessage('success', '✅ Class teacher assigned');
      setShowClassTeacherModal(false);
      setCtClassId('');
      setCtTeacherId('');
      await loadClassTeachers();
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to assign class teacher');
    } finally {
      setFormLoading(false);
    }
  };

  const handleRemoveClassTeacher = async (ctId: string) => {
    if (!confirm('Remove this class teacher?')) return;
    try {
      const { error } = await supabase.from('class_teachers').delete().eq('id', ctId);
      if (error) throw error;
      showMessage('success', '✅ Removed');
      await loadClassTeachers();
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to remove');
    }
  };

  // ============================================
  // INVITE LINKS
  // ============================================
  const loadInviteLinks = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('invite_links').select('*')
        .eq('institution_id', institutionId).order('created_at', { ascending: false });
      if (error) throw error;
      setInviteLinks(data || []);
    } catch (error) { console.error('Error loading invite links:', error); }
  }, [institutionId]);

  // ============================================
  // CREDITS
  // ============================================
  const loadCredits = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('credits').select('*').eq('institution_id', institutionId).maybeSingle();
      if (error && error.code !== 'PGRST116') throw error;

      if (data) {
        setCreditBalance({
          balance: data.balance || 0,
          lifetime_earned: data.lifetime_earned || 0,
          lifetime_used: data.lifetime_used || 0,
        });
      } else {
        setCreditBalance({ balance: 0, lifetime_earned: 0, lifetime_used: 0 });
      }

      const { data: txData } = await supabase
        .from('credit_transactions').select('*')
        .eq('institution_id', institutionId).order('created_at', { ascending: false }).limit(20);
      setCreditTransactions(txData || []);
    } catch (error) { console.error('Error loading credits:', error); }
  }, [institutionId]);

  // ============================================
  // FEES
  // ============================================
  const loadFees = useCallback(async () => {
    if (!institutionId) return;
    try {
      const map = await loadLatestFeeRecords(institutionId);
      setLatestFees(map);
    } catch (err) {
      console.error('Error loading fee records:', err);
      setLatestFees({});
    }
  }, [institutionId]);

  // ============================================
  // STATS
  // ============================================
  const loadStats = useCallback(async () => {
    if (!institutionId) return;
    try {
      const [
        { data: teacherData }, { data: studentData }, { data: classesData },
        { data: subjectsData }, { data: departmentsData }, { data: coursesData },
        { data: inviteData },
      ] = await Promise.all([
        supabase.from('profiles').select('is_active').eq('institution_id', institutionId).in('role', ['teacher', 'lecturer']),
        supabase.from('students').select('is_active').eq('institution_id', institutionId),
        supabase.from('classes').select('id').eq('institution_id', institutionId),
        supabase.from('subjects').select('id').eq('institution_id', institutionId),
        supabase.from('departments').select('id').eq('institution_id', institutionId),
        supabase.from('courses').select('id').eq('institution_id', institutionId),
        supabase.from('invite_links').select('id, status, is_used, role').eq('institution_id', institutionId),
      ]);

      const pendingInvites = inviteData?.filter(
        (i) => i.status === 'active' && !i.is_used && i.role !== 'institution_admin',
      ).length || 0;

      const { data: creditData } = await supabase
        .from('credits').select('balance').eq('institution_id', institutionId).maybeSingle();

      setStats((prev) => ({
        ...prev,
        totalTeachers: teacherData?.length || 0,
        activeTeachers: teacherData?.filter((t: any) => t.is_active).length || 0,
        totalStudents: studentData?.length || 0,
        activeStudents: studentData?.filter((s: any) => s.is_active).length || 0,
        totalClasses: classesData?.length || 0,
        totalSubjects: subjectsData?.length || 0,
        totalDepartments: departmentsData?.length || 0,
        totalCourses: coursesData?.length || 0,
        pendingInvitations: pendingInvites,
        creditBalance: creditData?.balance || 0,
      }));
    } catch (error) { console.error('Error loading stats:', error); }
  }, [institutionId]);

  // ============================================
  // EFFECTS
  // ============================================
  useEffect(() => {
    if (dataLoadedRef.current) return;
    dataLoadedRef.current = true;
    (async () => {
      setLoading(true);
      await loadUserProfile();
      setLoading(false);
      setIsInitialized(true);
    })();
  }, []);

  useEffect(() => {
    if (!institutionId || !isInitialized) return;
    (async () => {
      setLoading(true);
      try {
        await Promise.all([
          loadAcademicSessions(), loadClasses(), loadDepartments(), loadLevels(),
          loadCourses(), loadStudents(), loadTeachers(), loadSubjects(),
          loadTeacherSubjects(), loadTeacherCourses(), loadInviteLinks(),
          loadCredits(), loadTeacherSubmissions(),
          loadFees(),
          loadClassTeachers(),
        ]);
        await loadStats();
        await loadArchive();
      } catch (error) { console.error('Error loading data:', error); }
      finally { setLoading(false); }
    })();
  }, [institutionId, isInitialized]);

  useEffect(() => {
    if (isInitialized && institutionId) loadStats();
  }, [institutionId, isInitialized, inviteLinks, classes, subjects, departments, courses, creditBalance]);

  useEffect(() => {
    if (isInitialized && selectedSessionId) {
      loadTeacherSubjects();
      loadTeacherCourses();
      loadTeacherSubmissions();
      loadClassTeachers();
    }
  }, [selectedSessionId, isInitialized]);

  useEffect(() => { applyFilters(); },
    [students, searchTerm, selectedClassFilter, selectedDepartmentFilter, selectedLevelFilter]);

  useEffect(() => {
    const onFocus = () => { if (institutionId) loadSubscriptionInfo(institutionId); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [institutionId, loadSubscriptionInfo]);

  // Realtime attendance
  useEffect(() => {
    if (!institutionId) return;
    const channel = supabase
      .channel(`attendance-${institutionId}`)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'teacher_attendance', filter: `institution_id=eq.${institutionId}` },
        async (payload) => {
          const row = payload.new as any;
          if (!row.check_in_at) return;
          let teacherName = 'A teacher';
          const { data: prof } = await supabase
            .from('profiles').select('first_name, last_name').eq('id', row.teacher_id).maybeSingle();
          if (prof) teacherName = `${prof.first_name || ''} ${prof.last_name || ''}`.trim() || teacherName;

          const time = new Date(row.check_in_at).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' });
          setNewAttendanceCount((c) => c + 1);
          setAttendanceToast({
            id: row.id, teacher: teacherName, time,
            status: row.status, minutes_late: row.minutes_late || 0,
          });
          setTimeout(() => {
            setAttendanceToast((cur) => (cur?.id === row.id ? null : cur));
          }, 6000);
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [institutionId]);

  // ============================================
  // FILTERS
  // ============================================
  const applyFilters = useCallback(() => {
    let filtered = students.filter((s) => s.is_active);
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter((s) =>
        s.first_name.toLowerCase().includes(term) ||
        s.last_name.toLowerCase().includes(term) ||
        s.student_id.toLowerCase().includes(term) ||
        (s.admission_number && s.admission_number.toLowerCase().includes(term)) ||
        (s.matric_number && s.matric_number.toLowerCase().includes(term)),
      );
    }
    if (isSecondary && selectedClassFilter !== 'all')
      filtered = filtered.filter((s) => s.class_id === selectedClassFilter);
    if (isUniversity) {
      if (selectedDepartmentFilter !== 'all')
        filtered = filtered.filter((s) => s.department_id === selectedDepartmentFilter);
      if (selectedLevelFilter !== 'all')
        filtered = filtered.filter((s) => s.level_id === selectedLevelFilter);
    }
    setFilteredStudents(filtered);
  }, [students, searchTerm, selectedClassFilter, selectedDepartmentFilter,
      selectedLevelFilter, isSecondary, isUniversity]);

  // ============================================
  // HELPERS
  // ============================================
  const showMessage = (
    type: 'success' | 'error' | 'info' | 'warning',
    text: string, link?: string, linkLabel?: string,
  ) => {
    setMessage({ type, text, link, linkLabel });
    setTimeout(() => setMessage(null), link ? 60000 : 30000);
  };

  const formatDate = (date: string | null | undefined) => {
    if (!date) return 'Never';
    return new Date(date).toLocaleDateString('en-NG', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active': case 'trial': return 'badge-success';
      case 'inactive': return 'badge-warning';
      case 'expired': case 'suspended': case 'disabled': return 'badge-danger';
      default: return 'badge-secondary';
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    showMessage('success', '✅ Copied to clipboard!');
  };

  const generateInviteCode = (): string => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 8; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
    return code;
  };

  // ============================================
  // LOGIN SHEET
  // ============================================
  const generateLoginSheet = async () => {
    if (!loginSheetClassId) { showMessage('error', 'Please select a class'); return; }
    setFormLoading(true);
    try {
      const { data, error } = await supabase
        .from('students')
        .select(`id, student_id, first_name, last_name, email, temp_password`)
        .eq('class_id', loginSheetClassId).eq('is_active', true);
      if (error) throw error;
      if (!data || data.length === 0) {
        showMessage('error', 'No students found in this class');
        setFormLoading(false); return;
      }
      setLoginSheetStudents(data.map((s: any) => ({
        student_id: s.student_id,
        first_name: s.first_name || '',
        last_name: s.last_name || '',
        email: s.email || 'No email',
        password: s.temp_password || 'N/A',
      })));
      setShowLoginSheetModal(true);
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to generate login sheet');
    } finally { setFormLoading(false); }
  };

  const downloadLoginSheetPDF = () => {
    if (!loginSheetStudents.length) return;
    const institutionName = institution?.name || 'Institution';
    const className = classes.find((c) => c.id === loginSheetClassId)?.name || 'N/A';
    const html = buildLoginSheetHTML(institutionName, className, loginSheetStudents);
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) { showMessage('error', 'Please allow popups'); return; }
    win.document.write(html); win.document.close();
    setTimeout(() => win.print(), 500);
  };

  // ============================================
  // RESET STUDENT PASSWORD
  // ============================================
  const handleResetStudentPassword = async (studentId: string) => {
    if (!confirm("Are you sure you want to reset this student's password?")) return;
    setFormLoading(true);
    try {
      const { data: student, error: studentError } = await supabase
        .from('students')
        .select('profile_id, first_name, last_name, student_id, email')
        .eq('id', studentId).single();
      if (studentError) throw studentError;
      if (!student?.profile_id) throw new Error('Student has no auth account.');

      const newPassword = generateSecurePassword();
      const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(
        student.profile_id, { password: newPassword },
      );
      if (authError) console.warn('Auth update error:', authError);

      const { error: updateError } = await supabase
        .from('students').update({ temp_password: newPassword }).eq('id', studentId);
      if (updateError) throw updateError;

      showMessage('success',
        `✅ Password reset for ${student.first_name} ${student.last_name}! New: ${newPassword}`);
      await navigator.clipboard.writeText(newPassword).catch(() => {});
      await loadStudents();
    } catch (error: any) {
      showMessage('error', `Failed to reset password: ${error.message}`);
    } finally { setFormLoading(false); }
  };

  // ============================================
  // BULK TEACHER ASSIGNMENT
  // ============================================
  const handleBulkAssignTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      if (!bulkTeacherId) throw new Error('Please select a teacher');
      if (bulkSubjectIds.length === 0) throw new Error('Please select at least one subject');
      if (bulkClassIds.length === 0) throw new Error('Please select at least one class');
      const assignments: any[] = [];
      for (const subjectId of bulkSubjectIds)
        for (const classId of bulkClassIds)
          assignments.push({
            teacher_id: bulkTeacherId, subject_id: subjectId,
            class_id: classId, academic_session_id: selectedSessionId,
          });
      const { error } = await supabase.from('teacher_subjects').insert(assignments);
      if (error) throw error;
      showMessage('success',
        `✅ Teacher assigned to ${bulkSubjectIds.length} subjects and ${bulkClassIds.length} classes`);
      setShowBulkAssignmentModal(false);
      setBulkTeacherId(''); setBulkSubjectIds([]); setBulkClassIds([]);
      await loadTeacherSubjects(); await loadStats();
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to assign teacher');
    } finally { setFormLoading(false); }
  };

  // ============================================
  // CSV IMPORT
  // ============================================
  const handleCSVImport = async () => {
    if (!csvFile) { showMessage('error', 'Please select a CSV file'); return; }
    setFormLoading(true);
    try {
      const text = await csvFile.text();
      const lines = text.split('\n');
      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());

      const studentsData: any[] = [];
      let successCount = 0, failCount = 0;

      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const values = lines[i].split(',').map((v) => v.trim());
        const student: any = {};
        headers.forEach((h, idx) => { student[h] = values[idx] || ''; });
        studentsData.push(student);
      }
      if (studentsData.length === 0) throw new Error('No valid student data found');

      let institutionAbbr = 'SCH';
      const { data: instData } = await supabase
        .from('institutions').select('abbreviation').eq('id', institutionId).single();
      if (instData?.abbreviation) institutionAbbr = instData.abbreviation;

      const { data: existingStudents } = await supabase
        .from('students').select('id').eq('institution_id', institutionId)
        .eq('student_type', isSecondary ? 'secondary' : 'university');
      let studentCount = existingStudents?.length || 0;

      for (const s of studentsData) {
        try {
          if (!s.first_name || !s.last_name) { failCount++; continue; }
          let classObj = null;
          if (isSecondary) {
            classObj = classes.find((c) => c.name === s.class || c.name === s.class_name);
            if (!classObj) { failCount++; continue; }
          }
          const classCode = classObj?.code || classObj?.name?.replace(/\s/g, '') || 'CLS';
          const number = String(studentCount + 1).padStart(4, '0');
          const studentId = `${institutionAbbr}-${classCode}-${number}`;
          const password = generateSecurePassword();
          const { email } = makeStudentEmail(s.first_name, s.last_name, institutionAbbr);

          const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
            email, password, email_confirm: true,
            user_metadata: {
              first_name: s.first_name, last_name: s.last_name,
              role: 'student', student_id: studentId,
            },
          });

          let userId: string;
          if (authError) {
            const { data: fallbackData, error: fallbackError } = await supabase.auth.signUp({
              email, password,
              options: { data: {
                first_name: s.first_name, last_name: s.last_name,
                role: 'student', student_id: studentId,
              }},
            });
            if (fallbackError || !fallbackData?.user?.id) { failCount++; continue; }
            userId = fallbackData.user.id;
          } else {
            if (!authData?.user?.id) { failCount++; continue; }
            userId = authData.user.id;
          }

          const { data: existingProfile } = await supabase
            .from('profiles').select('id').eq('id', userId).maybeSingle();
          if (!existingProfile) {
            await supabase.from('profiles').insert({
              id: userId, institution_id: institutionId, role: 'student',
              first_name: s.first_name, last_name: s.last_name, email, is_active: true,
            });
          }

          const studentData: any = {
            profile_id: userId, institution_id: institutionId, student_id: studentId,
            first_name: s.first_name, last_name: s.last_name, email,
            temp_password: password, gender: s.gender || 'Male', is_active: true,
            student_type: isSecondary ? 'secondary' : 'university',
          };
          if (isSecondary && classObj) {
            studentData.class_id = classObj.id;
            if (s.admission_number) studentData.admission_number = s.admission_number;
          } else {
            const dept = departments.find((d) => d.name === s.department);
            const level = levels.find((l) => l.name === s.level);
            if (dept) studentData.department_id = dept.id;
            if (level) studentData.level_id = level.id;
            if (s.matric_number) studentData.matric_number = s.matric_number;
          }

          const { error: studentError } = await supabase.from('students').insert(studentData);
          if (studentError) { failCount++; continue; }
          successCount++; studentCount++;
        } catch { failCount++; }
      }

      let summary = `✅ Imported ${successCount} students`;
      if (failCount > 0) summary += `, ${failCount} failed`;
      showMessage(failCount > 0 ? 'warning' : 'success', summary);

      setShowCSVImportModal(false); setCsvFile(null); setCsvPreview([]);
      await loadStudents(); await loadStats();
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to import CSV');
    } finally { setFormLoading(false); }
  };

  // ============================================
  // ASSIGN TEACHER / COURSE
  // ============================================
  const handleAssignTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      const { error } = await supabase.from('teacher_subjects').insert({
        teacher_id: assignmentTeacherId, subject_id: assignmentSubjectId,
        class_id: assignmentClassId, academic_session_id: selectedSessionId,
        institution_id: user?.id,
      });
      if (error) throw error;
      setAssignmentTeacherId(''); setAssignmentSubjectId(''); setAssignmentClassId('');
      setShowAssignmentModal(false);
      showMessage('success', '✅ Teacher assigned');
      await loadTeacherSubjects();
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to assign teacher');
    } finally { setFormLoading(false); }
  };

  const handleAssignCourseTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      const { error } = await supabase.from('teacher_courses').insert({
        teacher_id: courseAssignmentTeacherId, course_id: courseAssignmentCourseId,
        academic_session_id: selectedSessionId,
        institution_id: user?.id,
      });
      if (error) throw error;
      setCourseAssignmentTeacherId(''); setCourseAssignmentCourseId('');
      setShowCourseAssignmentModal(false);
      showMessage('success', '✅ Lecturer assigned');
      await loadTeacherCourses();
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to assign lecturer');
    } finally { setFormLoading(false); }
  };

  const handleVerifyStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      const { data, error } = await supabase
        .from('students').update({ is_active: true })
        .eq('matric_number', verificationMatric).eq('email', verificationEmail)
        .select().single();
      if (error || !data) throw new Error('Student not found.');
      showMessage('success', `✅ Student verified!`);
      setVerificationEmail(''); setVerificationMatric('');
      setShowStudentVerificationModal(false);
      await loadStudents(); await loadStats();
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to verify student');
    } finally { setFormLoading(false); }
  };

  const handleGenerateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      const inviteCode = generateInviteCode();
      const fullLink = `${window.location.origin}/accept-invitation?token=${inviteCode}`;
      const { error } = await supabase.from('invite_links').insert({
        institution_id: institutionId, invite_code: inviteCode, full_link: fullLink,
        created_by: user?.id,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'active', role: inviteRole,
      }).select().single();
      if (error) throw error;
      showMessage('success', `✅ Invitation generated!`, fullLink, '📋 Copy link');
      setInviteEmail(''); setShowInviteModal(false);
      await loadInviteLinks(); await loadStats();
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to generate invitation');
    } finally { setFormLoading(false); }
  };

  const handleSetCurrentSession = async (sessionId: string) => {
    try {
      await supabase.from('academic_sessions').update({ is_current: false }).eq('institution_id', institutionId);
      await supabase.from('academic_sessions').update({ is_current: true }).eq('id', sessionId);
      showMessage('success', '✅ Current session updated');
      await loadAcademicSessions();
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to update session');
    }
  };

  // ============================================
  // RENDER HELPERS
  // ============================================
  const getAvailableClasses = () => classes.map((c) => ({ id: c.id, name: c.name }));
  const getAvailableTeachers = () =>
    teachers.filter((t) => t.is_active).map((t) => ({ id: t.id, name: `${t.first_name} ${t.last_name}` }));
  const getAvailableSubjects = () => subjects.map((s) => ({ id: s.id, name: s.name }));
  const getAvailableDepartments = () => departments.map((d) => ({ id: d.id, name: d.name }));
  const getAvailableLevels = () => levels.map((l) => ({ id: l.id, name: l.name }));
  const getAvailableCourses = () => courses.map((c) => ({ id: c.id, name: `${c.code} - ${c.title}` }));

  const computedDaysRemaining = (() => {
    void countdownTick;
    if (!subscriptionInfo?.expiresAt) return subscriptionInfo?.daysRemaining ?? null;
    const ms = new Date(subscriptionInfo.expiresAt).getTime() - Date.now();
    if (ms <= 0) return 0;
    return Math.max(0, Math.ceil(ms / 86_400_000));
  })();

  const isExpiringSoon = subscriptionInfo?.isActive === true &&
    computedDaysRemaining != null && computedDaysRemaining <= 7;
  const isExpiringCritical = subscriptionInfo?.isActive === true &&
    computedDaysRemaining != null && computedDaysRemaining <= 3;
  const isExpired = subscriptionInfo != null && !subscriptionInfo.isActive;

  const subscriptionCircleClass = isExpired ? 'sub-expired'
    : isExpiringCritical ? 'sub-critical'
    : isExpiringSoon ? 'sub-warning'
    : subscriptionInfo?.effectiveStatus === 'trial' ? 'sub-trial'
    : 'sub-active';

  // ============================================
  // SIDEBAR GROUPS
  // ============================================
  type SidebarTab = { id: Tab; label: string; icon: string; badge?: number };
  type SidebarGroup = { label: string; tabs: SidebarTab[] };

  const sidebarGroups: SidebarGroup[] = [
    {
      label: 'Main',
      tabs: [
        { id: 'overview',      label: 'Overview',      icon: '📊' },
        { id: 'notifications', label: 'Notifications', icon: '🔔', badge: unreadAnnouncements },
      ],
    },
    {
      label: 'Academics',
      tabs: [
        { id: 'academic', label: 'Academic Sessions', icon: '📅' },
        ...(isSecondary
          ? [{ id: 'classes' as Tab, label: 'Classes', icon: '📚' }]
          : [
              { id: 'departments' as Tab, label: 'Departments', icon: '🏛️' },
              { id: 'levels' as Tab, label: 'Levels', icon: '📊' },
              { id: 'courses' as Tab, label: 'Courses', icon: '📖' },
            ]),
        ...(isSecondary ? [{ id: 'subjects' as Tab, label: 'Subjects', icon: '📖' }] : []),
      ],
    },
    {
      label: 'People',
      tabs: [
        { id: 'students', label: 'Students', icon: '🎓' },
        { id: 'teachers', label: isSecondary ? 'Teachers' : 'Lecturers', icon: '👩‍🏫' },
        { id: 'class-teachers', label: 'Class Teachers', icon: '🧑‍🏫' },
        { id: 'parents', label: 'Parents', icon: '👪' },
        { id: 'credentials', label: 'Credentials', icon: '🔑' },
      ],
    },
    {
      label: 'Results',
      tabs: [
        { id: 'result-templates',  label: 'Result Templates', icon: '📋' },
        { id: 'result-view',       label: 'Compile Results',  icon: '📈' },
        { id: 'promotion',         label: 'Promotion',        icon: '🚀' },
        { id: 'promotion-archive', label: 'Results Archive',  icon: '🗄️' },
      ],
    },
    {
      label: 'Operations',
      tabs: [
        { id: 'submissions',     label: 'Submissions',     icon: '📤' },
        { id: 'attendance-qr',   label: 'QR Code',         icon: '🔳' },
        { id: 'attendance',      label: 'Attendance',      icon: '📅', badge: newAttendanceCount },
        { id: 'scan-attendance', label: 'Scan Attendance', icon: '📲' },
      ],
    },
    {
      label: 'Documents',
      tabs: [
        { id: 'id-cards', label: 'Student ID Cards', icon: '🪪' },
      ],
    },
    {
      label: 'Finance',
      tabs: [
        { id: 'fees', label: 'School Fees', icon: '💰' },
      ],
    },
    {
      label: 'Account',
      tabs: [
        { id: 'invitations', label: 'Invitations', icon: '📨' },
        { id: 'credits',     label: 'Credits',     icon: '💰' },
        { id: 'settings',    label: 'Settings',    icon: '⚙️' },
      ],
    },
  ];

  // ============================================
  // RENDER: LOADING
  // ============================================
  if (loading) {
    return (
      <div className="institution-dashboard-loading">
        <div className="institution-dashboard-spinner" />
        <p className="institution-dashboard-loading-text">Loading dashboard…</p>
      </div>
    );
  }

  // ============================================
  // RENDER: MAIN
  // ============================================
  const isOverview = activeTab === 'overview';

  return (
    <div className="institution-admin-dashboard">
      <header className="dashboard-header">
        <div className="dashboard-header-left">
          <button className="icon-btn" onClick={() => setSidebarOpen((o) => !o)} aria-label="Toggle sidebar">☰</button>

          {logoPreview ? (
            <img src={logoPreview} alt="School Logo" className="school-logo-header" />
          ) : schoolSettings?.logo_url ? (
            <img src={schoolSettings.logo_url} alt="School Logo" className="school-logo-header" />
          ) : (
            <div className="school-logo-placeholder">🏫</div>
          )}

          <div className="header-text">
            <h1>{schoolSettings?.school_name || institution?.name || 'Institution Dashboard'}</h1>
            {schoolSettings?.motto && <p className="school-motto">{schoolSettings.motto}</p>}
            <p className="dashboard-subtitle">
              {isSecondary ? '🏫 Secondary School Management' : '🎓 University Management'}
            </p>
          </div>
        </div>

        <div className="dashboard-header-right">
          <div className="notif-wrapper">
            <button className="notif-bell" onClick={() => setActiveTab('notifications')} title="Notifications from JustCBT" aria-label="Open notifications">
              🔔
              {unreadAnnouncements > 0 && <span className="notif-dot" />}
            </button>
          </div>

          {subscriptionInfo && (
            <div className="subscription-circle-wrapper" ref={subPopoverRef}>
              <button className={`subscription-circle ${subscriptionCircleClass}`} onClick={() => setShowSubscriptionPopover((s) => !s)} title="Subscription status">
                <span className="sub-circle-icon">
                  {isExpired ? '⛔' : subscriptionInfo.effectiveStatus === 'trial' ? '🎁' : '✅'}
                </span>
                {computedDaysRemaining != null && (
                  <span className="sub-circle-days">{computedDaysRemaining}d</span>
                )}
              </button>

              {showSubscriptionPopover && (
                <div className="subscription-popover">
                  <h5>
                    {isExpired ? 'Subscription Expired' : subscriptionInfo.effectiveStatus === 'trial' ? 'Free Trial' : 'Subscription Active'}
                  </h5>
                  <p><span>Plan:</span><span>{subscriptionInfo.plan || 'Standard'}</span></p>
                  <p><span>Status:</span><span>{subscriptionInfo.effectiveStatus.toUpperCase()}</span></p>
                  <p><span>Days remaining:</span><span>{computedDaysRemaining ?? '—'}</span></p>
                  <p>
                    <span>Expires:</span>
                    <span>{subscriptionInfo.expiresAt ? new Date(subscriptionInfo.expiresAt).toLocaleDateString() : '—'}</span>
                  </p>
                  {isExpiringSoon && !isExpired && (
                    <div className="sub-popover-hint">⚠️ Expiring soon — contact the platform administrator to renew.</div>
                  )}
                  {isExpired && (
                    <div className="sub-popover-hint">⛔ Please contact the platform administrator to renew.</div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="user-info">
            <span className="user-name">👤 {user?.user_metadata?.first_name || user?.email}</span>
            <span className="role-badge">Institution Admin</span>
            <button onClick={signOut} className="logout-btn">🚪 Logout</button>
          </div>
        </div>
      </header>

      <div className="dashboard-shell">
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
                    if (tab.id === 'attendance') setNewAttendanceCount(0);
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

        <main className="dashboard-main">
          {message && (
            <div className={`alert alert-${message.type}`}>
              <div className="alert-content">
                <span className="alert-text">{message.text}</span>
                {message.link && (
                  <div className="alert-link-section">
                    <button className="btn-copy-link" onClick={() => copyToClipboard(message.link!)}>
                      📋 {message.linkLabel || 'Copy Link'}
                    </button>
                  </div>
                )}
              </div>
              <button className="alert-close" onClick={() => setMessage(null)}>✕</button>
            </div>
          )}

          {isOverview && (
            <>
              {/* Current Session Banner */}
              {(() => {
                const currentSession = academicSessions.find((s) => s.is_current);
                if (currentSession) {
                  return (
                    <div className="current-session-banner">
                      <div className="cs-left">
                        <span className="cs-icon">📅</span>
                        <div>
                          <p className="cs-title">Current Academic Session</p>
                          <p className="cs-name">{currentSession.name}</p>
                          {(currentSession.start_date || currentSession.end_date) && (
                            <p className="cs-dates">
                              {currentSession.start_date ? `Start: ${new Date(currentSession.start_date).toLocaleDateString()}` : ''}
                              {currentSession.start_date && currentSession.end_date ? ' · ' : ''}
                              {currentSession.end_date ? `End: ${new Date(currentSession.end_date).toLocaleDateString()}` : ''}
                            </p>
                          )}
                        </div>
                      </div>
                      <button className="cs-action" onClick={() => setActiveTab('academic')}>Manage</button>
                    </div>
                  );
                }
                return (
                  <div className="current-session-banner empty">
                    <div className="cs-left">
                      <span className="cs-icon">📅</span>
                      <div>
                        <p className="cs-title">No Active Session</p>
                        <p className="cs-name">Please create an academic session</p>
                      </div>
                    </div>
                    <button className="cs-action" onClick={() => navigateToForm('session')}>+ Create Session</button>
                  </div>
                );
              })()}

              {/* Stats */}
              <div className="stats-grid">
                <div className="stat-card"><div className="stat-icon">👩‍🏫</div><div className="stat-value">{stats.totalTeachers}</div><div className="stat-label">Total {isSecondary ? 'Teachers' : 'Lecturers'}</div></div>
                <div className="stat-card"><div className="stat-icon">🎓</div><div className="stat-value">{stats.totalStudents}</div><div className="stat-label">Total Students</div></div>
                <div className="stat-card"><div className="stat-icon">📚</div><div className="stat-value">{stats.totalClasses || stats.totalDepartments}</div><div className="stat-label">{isSecondary ? 'Classes' : 'Departments'}</div></div>
                <div className="stat-card"><div className="stat-icon">📖</div><div className="stat-value">{stats.totalSubjects || stats.totalCourses}</div><div className="stat-label">{isSecondary ? 'Subjects' : 'Courses'}</div></div>
                <div className="stat-card"><div className="stat-icon">📨</div><div className="stat-value">{stats.pendingInvitations}</div><div className="stat-label">Pending Invitations</div></div>
                <div className="stat-card"><div className="stat-icon">📊</div><div className="stat-value">{stats.teachersWithCompleteSubmissions}</div><div className="stat-label">Complete Submissions</div></div>
              </div>

              {/* Quick Actions */}
              <div className="dashboard-section">
                <h2>⚡ Quick Actions</h2>
                <div className="overview-grid">
                  <div className="info-card">
                    <h4>🚀 Get Started</h4>
                    <button className="btn-primary" onClick={() => navigateToForm('session')}>📅 Create Session</button>
                    {isSecondary ? (
                      <button className="btn-primary" onClick={() => navigateToForm('class')}>📚 Create Class</button>
                    ) : (
                      <button className="btn-primary" onClick={() => navigateToForm('department')}>🏛️ Create Department</button>
                    )}
                    <button className="btn-primary" onClick={() => navigateToForm('student')}>🎓 Add Student</button>
                    <button className="btn-primary" onClick={() => navigateToForm('teacher')}>{isSecondary ? '👩‍🏫 Add Teacher' : '👨‍🏫 Add Lecturer'}</button>
                  </div>
                  <div className="info-card">
                    <h4>⚡ Common Tasks</h4>
                    <button className="btn-secondary" onClick={() => { setActiveTab('students'); setShowCSVImportModal(true); }}>📥 Import Students (CSV)</button>
                    {isSecondary && (
                      <button className="btn-secondary" onClick={() => setShowBulkAssignmentModal(true)}>📋 Bulk Assign Teacher</button>
                    )}
                    <button className="btn-secondary" onClick={() => setActiveTab('result-templates')}>📋 Result Templates</button>
                    <button className="btn-secondary" onClick={() => setActiveTab('submissions')}>📤 View Teacher Submissions</button>
                    <button className="btn-secondary" onClick={() => setActiveTab('attendance')}>📅 View Attendance</button>
                    <button className="btn-secondary" onClick={() => setActiveTab('scan-attendance')}>📲 Scan Attendance</button>
                  </div>
                </div>
              </div>
            </>
          )}

          {!isOverview && (
            <>
              <div className="subpage-header">
                <button className="subpage-back" onClick={() => setActiveTab('overview')}>← Back</button>
                <h2 className="subpage-title">
                  {sidebarGroups.flatMap((g) => g.tabs).find((t) => t.id === activeTab)?.icon}{' '}
                  {sidebarGroups.flatMap((g) => g.tabs).find((t) => t.id === activeTab)?.label}
                </h2>
              </div>

              {/* ---------- NOTIFICATIONS ---------- */}
              {activeTab === 'notifications' && (
                <div className="dashboard-section">
                  <div className="section-header-actions">
                    <h2>🔔 Notifications</h2>
                    <div className="header-actions-group">
                      {unreadAnnouncements > 0 && (
                        <button className="notif-mark-all-btn" onClick={markAllAnnouncementsRead}>✓ Mark all as read</button>
                      )}
                      <button className="btn-secondary" onClick={loadAnnouncements} disabled={announcementsLoading}>
                        {announcementsLoading ? 'Refreshing…' : '🔄 Refresh'}
                      </button>
                    </div>
                  </div>
                  {announcements.length === 0 ? (
                    <div className="empty-state">
                      <span className="notif-empty-icon">🔔</span>
                      <h3>No updates yet</h3>
                      <p>Platform announcements, new features, and maintenance notices from JustCBT will appear here.</p>
                    </div>
                  ) : (
                    <AnnouncementGroups
                      announcements={announcements}
                      onMarkRead={markOneAnnouncementRead}
                    />
                  )}
                </div>
              )}

              {/* ---------- ACADEMIC SESSIONS ---------- */}
              {activeTab === 'academic' && (
                <div className="dashboard-section">
                  <div className="section-header-actions">
                    <h2>📅 Academic Sessions</h2>
                    <button className="btn-primary" onClick={() => navigateToForm('session')}>+ New Session</button>
                  </div>
                  {academicSessions.length === 0 ? (
                    <div className="empty-state"><div className="empty-state-icon">📅</div><p>No academic sessions created yet.</p></div>
                  ) : (
                    <div className="table-container">
                      <table className="data-table">
                        <thead><tr><th>Session Name</th><th>Start Date</th><th>End Date</th><th>Status</th><th>Actions</th></tr></thead>
                        <tbody>
                          {academicSessions.map((session) => (
                            <tr key={session.id} className={session.is_current ? 'current-row' : ''}>
                              <td><strong>{session.name}</strong></td>
                              <td>{formatDate(session.start_date)}</td>
                              <td>{formatDate(session.end_date)}</td>
                              <td>{session.is_current ? <span className="badge badge-success">✅ Current</span> : <span className="badge badge-secondary">Inactive</span>}</td>
                              <td>
                                {!session.is_current && (
                                  <button className="action-btn" onClick={() => handleSetCurrentSession(session.id)}>Set Current</button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* ---------- CLASSES ---------- */}
              {activeTab === 'classes' && isSecondary && (
                <div className="dashboard-section">
                  <div className="section-header-actions">
                    <h2>📚 Classes</h2>
                    <div className="header-actions-group">
                      <select className="filter-select" value={selectedSessionId} onChange={(e) => setSelectedSessionId(e.target.value)}>
                        <option value="">Select Session</option>
                        {academicSessions.map((s) => (<option key={s.id} value={s.id}>{s.name} {s.is_current ? '(Current)' : ''}</option>))}
                      </select>
                      <button className="btn-primary" onClick={() => navigateToForm('class')}>+ New Class</button>
                    </div>
                  </div>
                  {!selectedSessionId ? (
                    <div className="empty-state"><div className="empty-state-icon">📅</div><p>Please select an academic session first.</p></div>
                  ) : classes.length === 0 ? (
                    <div className="empty-state"><div className="empty-state-icon">📚</div><p>No classes created for this session.</p></div>
                  ) : (
                    <div className="class-grid">
                      {classes.map((cls) => {
                        const ct = classTeachers.find((c) => c.class_id === cls.id);
                        return (
                          <div key={cls.id} className="class-card">
                            <div className="class-card-header">
                              <h3>{cls.name}</h3>
                              <span className="class-code">{cls.code}</span>
                            </div>
                            <div className="class-card-body">
                              <p><strong>Category:</strong> {cls.category}</p>
                              <p><strong>Students:</strong> {cls.student_count || 0}</p>
                              <p><strong>Session:</strong> {cls.session_name}</p>
                              <p>
                                <strong>Class Teacher:</strong>{' '}
                                {ct?.teacher_name
                                  ? <span className="badge badge-info">{ct.teacher_name}</span>
                                  : <span className="text-muted">Not assigned</span>}
                              </p>
                            </div>
                            <div className="class-card-actions">
                              <button className="btn-sm btn-primary" onClick={() => { setLoginSheetClassId(cls.id); generateLoginSheet(); }}>📋 Login Sheet</button>
                              <button className="btn-sm btn-secondary" onClick={() => { setSelectedClassFilter(cls.id); setActiveTab('students'); }}>View Students</button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ---------- DEPARTMENTS ---------- */}
              {activeTab === 'departments' && isUniversity && (
                <div className="dashboard-section">
                  <div className="section-header-actions">
                    <h2>🏛️ Departments</h2>
                    <button className="btn-primary" onClick={() => navigateToForm('department')}>+ New Department</button>
                  </div>
                  {departments.length === 0 ? (
                    <div className="empty-state"><div className="empty-state-icon">🏛️</div><p>No departments created yet.</p></div>
                  ) : (
                    <div className="table-container">
                      <table className="data-table">
                        <thead><tr><th>Department</th><th>Code</th><th>Faculty</th><th>Created</th><th>Actions</th></tr></thead>
                        <tbody>
                          {departments.map((dept) => (
                            <tr key={dept.id}>
                              <td><strong>{dept.name}</strong></td>
                              <td><span className="badge badge-secondary">{dept.code}</span></td>
                              <td>{dept.faculty}</td>
                              <td>{formatDate(dept.created_at)}</td>
                              <td><button className="action-btn">✏️</button></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* ---------- LEVELS ---------- */}
              {activeTab === 'levels' && isUniversity && (
                <div className="dashboard-section">
                  <div className="section-header-actions">
                    <h2>📊 Levels</h2>
                    <button className="btn-primary" onClick={() => navigateToForm('level')}>+ New Level</button>
                  </div>
                  {levels.length === 0 ? (
                    <div className="empty-state"><div className="empty-state-icon">📊</div><p>No levels created yet.</p></div>
                  ) : (
                    <div className="table-container">
                      <table className="data-table">
                        <thead><tr><th>Level</th><th>Code</th><th>Category</th><th>Created</th><th>Actions</th></tr></thead>
                        <tbody>
                          {levels.map((level) => (
                            <tr key={level.id}>
                              <td><strong>{level.name}</strong></td>
                              <td><span className="badge badge-secondary">{level.code}</span></td>
                              <td>{level.category}</td>
                              <td>{formatDate(level.created_at)}</td>
                              <td><button className="action-btn">✏️</button></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* ---------- COURSES ---------- */}
              {activeTab === 'courses' && isUniversity && (
                <div className="dashboard-section">
                  <div className="section-header-actions">
                    <h2>📖 Courses</h2>
                    <button className="btn-primary" onClick={() => navigateToForm('course')}>+ New Course</button>
                  </div>
                  {courses.length === 0 ? (
                    <div className="empty-state"><div className="empty-state-icon">📖</div><p>No courses created yet.</p></div>
                  ) : (
                    <div className="table-container">
                      <table className="data-table">
                        <thead><tr><th>Code</th><th>Title</th><th>Credits</th><th>Department</th><th>Level</th><th>Semester</th><th>Actions</th></tr></thead>
                        <tbody>
                          {courses.map((course) => (
                            <tr key={course.id}>
                              <td><strong>{course.code}</strong></td>
                              <td>{course.title}</td>
                              <td>{course.credits}</td>
                              <td>{course.department_name}</td>
                              <td>{course.level_name}</td>
                              <td>{course.semester}</td>
                              <td><button className="action-btn">✏️</button></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* ---------- STUDENTS ---------- */}
              {activeTab === 'students' && (
                <div className="dashboard-section">
                  <div className="section-header-actions">
                    <h2>🎓 Students</h2>
                    <div className="header-actions-group">
                      <button className="btn-primary" onClick={() => navigateToForm('student')}>+ Add Student</button>
                      <button className="btn-secondary" onClick={() => setShowCSVImportModal(true)}>📥 Import CSV</button>
                      {isSecondary && (
                        <button className="btn-secondary" onClick={() => {
                          if (selectedClassFilter === 'all') showMessage('info', 'Please select a class first');
                          else { setLoginSheetClassId(selectedClassFilter); generateLoginSheet(); }
                        }}>📋 Login Sheet</button>
                      )}
                      {isUniversity && (
                        <button className="btn-secondary" onClick={() => setShowStudentVerificationModal(true)}>✅ Verify Student</button>
                      )}
                    </div>
                  </div>
                  <div className="filter-bar">
                    <input type="text" placeholder="🔍 Search students..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="search-input" />
                    {isSecondary && (
                      <select value={selectedClassFilter} onChange={(e) => setSelectedClassFilter(e.target.value)} className="filter-select">
                        <option value="all">All Classes</option>
                        {getAvailableClasses().map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
                      </select>
                    )}
                    {isUniversity && (
                      <>
                        <select value={selectedDepartmentFilter} onChange={(e) => setSelectedDepartmentFilter(e.target.value)} className="filter-select">
                          <option value="all">All Departments</option>
                          {getAvailableDepartments().map((d) => (<option key={d.id} value={d.id}>{d.name}</option>))}
                        </select>
                        <select value={selectedLevelFilter} onChange={(e) => setSelectedLevelFilter(e.target.value)} className="filter-select">
                          <option value="all">All Levels</option>
                          {getAvailableLevels().map((l) => (<option key={l.id} value={l.id}>{l.name}</option>))}
                        </select>
                      </>
                    )}
                    <span className="student-count">{filteredStudents.length} students</span>
                  </div>
                  {filteredStudents.length === 0 ? (
                    <div className="empty-state"><div className="empty-state-icon">🎓</div><p>No students found.</p></div>
                  ) : (
                    <div className="table-container">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>{isSecondary ? 'Student ID' : 'Matric Number'}</th>
                            <th>Name</th>
                            <th>{isSecondary ? 'Class' : 'Department'}</th>
                            {isUniversity && <th>Level</th>}
                            <th>Gender</th><th>Email</th><th>Status</th><th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredStudents.map((student) => (
                            <tr key={student.id}>
                              <td><strong>{student.student_id || student.matric_number}</strong></td>
                              <td>{student.first_name} {student.last_name}</td>
                              <td>{student.class_name || student.department_name || 'N/A'}</td>
                              {isUniversity && <td>{student.level_name || 'N/A'}</td>}
                              <td>{student.gender}</td>
                              <td>
                                <code style={{ fontSize: '0.8rem' }}>{student.email || 'N/A'}</code>
                                <button className="btn-sm btn-secondary" onClick={() => handleResetStudentPassword(student.id)} title="Reset Password" style={{ marginLeft: '4px' }}>🔑 Reset</button>
                              </td>
                              <td>
                                <span className={`badge ${student.is_active ? 'badge-success' : 'badge-danger'}`}>
                                  {student.is_active ? 'Active' : 'Inactive'}
                                </span>
                              </td>
                              <td>
                                <button className="action-btn">🔍</button>
                                <button className="action-btn danger">🚫</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* ---------- TEACHERS ---------- */}
              {activeTab === 'teachers' && (
                <div className="dashboard-section">
                  <div className="section-header-actions">
                    <h2>{isSecondary ? '👩‍🏫 Teachers' : '👨‍🏫 Lecturers'}</h2>
                    <div className="header-actions-group">
                      <button className="btn-primary" onClick={() => navigateToForm('teacher')}>+ Generate Invite</button>
                      {isSecondary && (
                        <button className="btn-secondary" onClick={() => setShowAssignmentModal(true)}>📋 Assign Subject</button>
                      )}
                      {isSecondary && (
                        <button className="btn-secondary" onClick={() => setShowBulkAssignmentModal(true)}>📋 Bulk Assign</button>
                      )}
                      {isUniversity && (
                        <button className="btn-secondary" onClick={() => setShowCourseAssignmentModal(true)}>📋 Assign Course</button>
                      )}
                      <button className="btn-secondary" onClick={() => setActiveTab('attendance')}>📅 Attendance</button>
                    </div>
                  </div>
                  {teachers.length === 0 ? (
                    <div className="empty-state"><div className="empty-state-icon">{isSecondary ? '👩‍🏫' : '👨‍🏫'}</div><p>No {isSecondary ? 'teachers' : 'lecturers'} yet. Generate an invite above.</p></div>
                  ) : (
                    <div className="table-container">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Name</th><th>Email</th><th>Staff ID</th><th>Status</th>
                            <th>Assigned</th><th>Workload</th><th>Class Teacher Of</th><th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {teachers.map((teacher) => {
                            const assignments = isSecondary
                              ? teacherSubjects.filter((ts) => ts.teacher_id === teacher.id)
                              : teacherCourses.filter((tc) => tc.teacher_id === teacher.id);
                            const classIds = [...new Set(assignments.map((a: any) => a.class_id || '').filter(Boolean))];
                            const subjectCount = [...new Set(assignments.map((a: any) => a.subject_id || '').filter(Boolean))].length;
                            const studentCount = students.filter((s) => classIds.includes(s.class_id || '')).length;
                            const ctOf = classTeachers.filter((c) => c.teacher_id === teacher.id);
                            return (
                              <tr key={teacher.id}>
                                <td>{teacher.first_name} {teacher.last_name}</td>
                                <td>{teacher.email}</td>
                                <td>{teacher.staff_id || 'N/A'}</td>
                                <td>
                                  <span className={`badge ${teacher.is_active ? 'badge-success' : 'badge-danger'}`}>
                                    {teacher.is_active ? 'Active' : 'Inactive'}
                                  </span>
                                </td>
                                <td>
                                  {assignments.slice(0, 3).map((a: any) => (
                                    <span key={a.id} className="assignment-tag">
                                      {isSecondary ? `${a.subject_name} (${a.class_name})` : `${a.course_code} - ${a.course_title}`}
                                    </span>
                                  ))}
                                  {assignments.length > 3 && (<span className="assignment-tag">+{assignments.length - 3} more</span>)}
                                  {assignments.length === 0 && (<span className="text-muted">No assignments</span>)}
                                </td>
                                <td>
                                  <span className="workload-badge">
                                    {classIds.length} {isSecondary ? 'classes' : 'courses'} | {subjectCount} subjects | {studentCount} students
                                  </span>
                                </td>
                                <td>
                                  {ctOf.length > 0 ? (
                                    ctOf.map((ct) => (
                                      <span key={ct.id} className="assignment-tag ct-tag">
                                        🧑‍🏫 {ct.class_name}
                                        <button className="ct-remove-btn" onClick={() => handleRemoveClassTeacher(ct.id)} title="Remove">✕</button>
                                      </span>
                                    ))
                                  ) : (
                                    <span className="text-muted">Not a class teacher</span>
                                  )}
                                </td>
                                <td>
                                  <button className="action-btn" title="Edit">✏️</button>
                                  <button className="action-btn danger" title="Remove">🚫</button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* ---------- CLASS TEACHERS ---------- */}
              {activeTab === 'class-teachers' && (
                <div className="dashboard-section">
                  <div className="section-header-actions">
                    <h2>🧑‍🏫 Class Teachers</h2>
                    <div className="header-actions-group">
                      <select className="filter-select" value={selectedSessionId} onChange={(e) => setSelectedSessionId(e.target.value)}>
                        <option value="">Select Session</option>
                        {academicSessions.map((s) => (<option key={s.id} value={s.id}>{s.name} {s.is_current ? '(Current)' : ''}</option>))}
                      </select>
                      <button className="btn-primary" onClick={() => setShowClassTeacherModal(true)}>+ Assign Class Teacher</button>
                    </div>
                  </div>

                  <div className="info-card" style={{ marginBottom: 16 }}>
                    <h4>💡 About class teachers</h4>
                    <p>
                      A class teacher is responsible for one class. They can take daily attendance
                      for their class from the teacher dashboard, and the admin can see the same
                      attendance here.
                    </p>
                  </div>

                  {classTeachers.length === 0 ? (
                    <div className="empty-state">
                      <div className="empty-state-icon">🧑‍🏫</div>
                      <p>No class teachers assigned for this session.</p>
                    </div>
                  ) : (
                    <div className="table-container">
                      <table className="data-table">
                        <thead>
                          <tr><th>Class</th><th>Class Teacher</th><th>Assigned</th><th>Actions</th></tr>
                        </thead>
                        <tbody>
                          {classTeachers.map((ct) => (
                            <tr key={ct.id}>
                              <td><strong>{ct.class_name || '—'}</strong></td>
                              <td>{ct.teacher_name || '—'}</td>
                              <td>{formatDate(ct.assigned_at)}</td>
                              <td>
                                <button className="action-btn danger" onClick={() => handleRemoveClassTeacher(ct.id)}>🚫 Remove</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* ---------- SUBJECTS ---------- */}
              {activeTab === 'subjects' && isSecondary && (
                <div className="dashboard-section">
                  <div className="section-header-actions">
                    <h2>📖 Subjects</h2>
                    <button className="btn-primary" onClick={() => navigateToForm('subject')}>+ New Subject</button>
                  </div>
                  {subjects.length === 0 ? (
                    <div className="empty-state"><div className="empty-state-icon">📖</div><p>No subjects created yet.</p></div>
                  ) : (
                    <div className="subject-grid">
                      {subjects.map((subject) => (
                        <div key={subject.id} className="subject-card">
                          <div className="subject-card-header">
                            <h3>{subject.name}</h3>
                            <span className="subject-code">{subject.code}</span>
                          </div>
                          {subject.description && <p className="subject-description">{subject.description}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ---------- INVITATIONS ---------- */}
              {activeTab === 'invitations' && (
                <div className="dashboard-section">
                  <div className="section-header-actions">
                    <h2>📨 Invitations</h2>
                    <button className="btn-primary" onClick={() => setShowInviteModal(true)}>+ Generate Invite</button>
                  </div>
                  <div className="invitation-info">
                    <div className="info-card">
                      <h4>💡 How to share invitations</h4>
                      <p>Generate an invitation link below and share it with the {isSecondary ? 'teacher' : 'lecturer'} via WhatsApp, email, or any channel.</p>
                      <p className="text-muted">The link expires in 7 days and is one-time use only.</p>
                    </div>
                  </div>
                  {inviteLinks.filter((i) => i.role !== 'institution_admin').length === 0 ? (
                    <div className="empty-state"><div className="empty-state-icon">📨</div><p>No invitations generated yet.</p></div>
                  ) : (
                    <div className="table-container">
                      <table className="data-table">
                        <thead><tr><th>Invite Code</th><th>Role</th><th>Status</th><th>Expires</th><th>Used</th><th>Actions</th></tr></thead>
                        <tbody>
                          {inviteLinks.filter((i) => i.role !== 'institution_admin').map((invite) => {
                            const link = `${window.location.origin}/accept-invitation?token=${invite.invite_code}`;
                            const isActive = invite.status === 'active' && !invite.is_used;
                            const isUsed = invite.is_used;
                            const isExpired = invite.status === 'expired' || new Date(invite.expires_at) < new Date();
                            let statusText = 'Active', statusClass = 'badge-success';
                            if (isUsed) { statusText = 'Used'; statusClass = 'badge-secondary'; }
                            else if (isExpired) { statusText = 'Expired'; statusClass = 'badge-danger'; }
                            return (
                              <tr key={invite.id}>
                                <td><code className="invite-code">{invite.invite_code}</code></td>
                                <td><span className="badge badge-info">{invite.role || 'teacher'}</span></td>
                                <td><span className={`badge ${statusClass}`}>{statusText}</span></td>
                                <td>{formatDate(invite.expires_at)}</td>
                                <td>{isUsed ? formatDate(invite.used_at) : 'Not used'}</td>
                                <td>
                                  {isActive && (<button className="action-btn" onClick={() => copyToClipboard(link)} title="Copy Link">📋</button>)}
                                  {isUsed && <span className="text-muted">Used</span>}
                                  {isExpired && !isUsed && <span className="text-muted">Expired</span>}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* ---------- CREDITS ---------- */}
              {activeTab === 'credits' && (
                <div className="dashboard-section">
                  <h2>💰 Credit Management</h2>
                  <div className="credits-grid">
                    <div className="info-card">
                      <h4>💳 Credit Balance</h4>
                      <div className="credit-balance-display">
                        <span className="credit-amount">{creditBalance?.balance || 0}</span>
                        <span className="credit-label">Available Credits</span>
                      </div>
                      <div className="credit-details">
                        <p><strong>Lifetime Earned:</strong> {creditBalance?.lifetime_earned || 0}</p>
                        <p><strong>Lifetime Used:</strong> {creditBalance?.lifetime_used || 0}</p>
                      </div>
                      <button className="btn-primary">🔄 Purchase More Credits</button>
                    </div>
                    <div className="info-card">
                      <h4>📊 Credit Usage</h4>
                      <div className="credit-usage-info">
                        <p><strong>10 MCQs/Theory</strong> = 1 Credit</p>
                        <p><strong>Lesson Note</strong> = 1 Credit</p>
                        <p><strong>Lesson Plan</strong> = 1 Credit</p>
                        <p><strong>10 AI Remark</strong> = 1 Credit</p>
                        <p><strong>🪪 Student ID Card</strong> = 5 Credits</p>
                      </div>
                    </div>
                    <div className="info-card">
                      <h4>📋 Recent Transactions</h4>
                      {creditTransactions.length === 0 ? (
                        <p className="text-muted">No transactions yet.</p>
                      ) : (
                        <div className="transaction-list">
                          {creditTransactions.slice(0, 10).map((tx) => (
                            <div key={tx.id} className="transaction-item">
                              <span className="tx-description">{tx.description}</span>
                              <span className={`tx-amount ${tx.amount > 0 ? 'positive' : 'negative'}`}>
                                {tx.amount > 0 ? '+' : ''}{tx.amount}
                              </span>
                              <span className="tx-date">{formatDate(tx.created_at)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ---------- SETTINGS ---------- */}
              {activeTab === 'settings' && (
                <div className="dashboard-section">
                  <h2>⚙️ Institution Settings</h2>
                  <div className="settings-grid">
                    <div className="info-card settings-card">
                      <h4>🏫 School Settings</h4>
                      <form onSubmit={handleSaveSchoolSettings}>
                        <div className="form-group logo-upload-group">
                          <label>School Logo</label>
                          <div className="logo-upload-container">
                            <div className="logo-preview">
                              {logoPreview ? (
                                <img src={logoPreview} alt="School Logo" className="school-logo-preview" />
                              ) : schoolSettings?.logo_url ? (
                                <img src={schoolSettings.logo_url} alt="School Logo" className="school-logo-preview" />
                              ) : (
                                <div className="logo-placeholder">🏫</div>
                              )}
                            </div>
                            <div className="logo-upload-actions">
                              <label className="btn-upload-logo">
                                <span>📤 Upload Logo</span>
                                <input type="file" accept="image/*" onChange={handleLogoChange} style={{ display: 'none' }} />
                              </label>
                              <div className="logo-limits-info">
                                <small className="form-hint">Any size — auto-resized to 400×400 and compressed to ≤1 MB.</small>
                              </div>
                              {logoFile && (
                                <div className="logo-file-info">
                                  <span className="file-name">📎 {logoFile.name}</span>
                                  <span className="file-size">{(logoFile.size / 1024).toFixed(1)} KB</span>
                                </div>
                              )}
                              {logoProcessingMsg && (<div className="logo-warning">⚠️ {logoProcessingMsg}</div>)}
                              {logoError && <div className="logo-error">{logoError}</div>}
                            </div>
                          </div>
                        </div>

                        <div className="form-row">
                          <div className="form-group"><label>School Name *</label>
                            <input type="text" value={schoolSettings.school_name} onChange={(e) => setSchoolSettings((p) => ({ ...p, school_name: e.target.value }))} required />
                          </div>
                          <div className="form-group"><label>Motto / Tagline</label>
                            <input type="text" value={schoolSettings.motto} onChange={(e) => setSchoolSettings((p) => ({ ...p, motto: e.target.value }))} placeholder="e.g., The Roots to Grow, The Wings to Fly" />
                          </div>
                        </div>

                        <div className="form-group"><label>Address</label>
                          <input type="text" value={schoolSettings.address} onChange={(e) => setSchoolSettings((p) => ({ ...p, address: e.target.value }))} placeholder="Full school address" />
                        </div>

                        <div className="form-row">
                          <div className="form-group"><label>Phone Number</label>
                            <input type="tel" value={schoolSettings.phone} onChange={(e) => setSchoolSettings((p) => ({ ...p, phone: e.target.value }))} placeholder="e.g., 0810444168" />
                          </div>
                          <div className="form-group"><label>Email</label>
                            <input type="email" value={schoolSettings.email} onChange={(e) => setSchoolSettings((p) => ({ ...p, email: e.target.value }))} placeholder="school@email.com" />
                          </div>
                        </div>

                        <div className="form-row">
                          <div className="form-group"><label>Website</label>
                            <input type="url" value={schoolSettings.website} onChange={(e) => setSchoolSettings((p) => ({ ...p, website: e.target.value }))} placeholder="https://www.school.com" />
                          </div>
                          <div className="form-group"><label>Established Year</label>
                            <input type="number" value={schoolSettings.established_year || ''} onChange={(e) => setSchoolSettings((p) => ({ ...p, established_year: parseInt(e.target.value) || null }))} placeholder="e.g., 1995" min="1900" max={new Date().getFullYear()} />
                          </div>
                        </div>

                        <div className="form-group"><label>Currency Symbol</label>
                          <input type="text" value={schoolSettings.currency} onChange={(e) => setSchoolSettings((p) => ({ ...p, currency: e.target.value }))} placeholder="₦" maxLength={3} />
                        </div>

                        <button type="submit" className="btn-primary" disabled={settingsLoading}>
                          {settingsLoading ? 'Saving...' : '💾 Save Settings'}
                        </button>
                      </form>
                    </div>

                    <div className="info-card settings-card">
                      <h4>📊 Subscription</h4>
                      <p><strong>Plan:</strong> {subscriptionInfo?.plan || institution?.subscription_plan || 'Not set'}</p>
                      <p><strong>Status:</strong>{' '}
                        <span className={`badge ${getStatusBadge(subscriptionInfo?.effectiveStatus || institution?.subscription_status || '')}`}>
                          {(subscriptionInfo?.effectiveStatus || 'inactive').toUpperCase()}
                        </span>
                      </p>
                      <p><strong>Expires:</strong> {formatDate(subscriptionInfo?.expiresAt || institution?.subscription_expires_at)}</p>
                      {subscriptionInfo?.isActive && computedDaysRemaining != null && (
                        <p><strong>Days Remaining:</strong>{' '}
                          <span className={computedDaysRemaining <= 3 ? 'days-critical' : computedDaysRemaining <= 7 ? 'days-warning' : ''} style={{ padding: '2px 10px', borderRadius: 999, fontWeight: 700 }}>
                            {computedDaysRemaining} {computedDaysRemaining === 1 ? 'day' : 'days'}
                          </span>
                        </p>
                      )}
                      <p><strong>{isSecondary ? 'Teacher' : 'Lecturer'} Limit:</strong> {institution?.max_lecturers}</p>
                      <p><strong>Student Limit:</strong> {institution?.max_students}</p>
                      <button className="btn-secondary">Upgrade Plan</button>
                    </div>
                  </div>

                  {/* Attendance Rules */}
                  <div className="info-card settings-card attendance-rules-card">
                    <div className="attendance-card-header">
                      <div>
                        <h4>⏰ Attendance Rules</h4>
                        <p className="settings-card-hint">Set your school's opening and closing hours. Teachers are marked late if they arrive after opening time + grace period.</p>
                      </div>
                    </div>

                    <form onSubmit={handleSaveAttendanceRules} className="settings-attendance-form">
                      <div className="form-row">
                        <div className="form-group">
                          <label>🕐 School Opens At</label>
                          <input type="time" value={openingTime} onChange={(e) => setOpeningTime(e.target.value)} required />
                          <small className="form-hint">When teachers are expected to arrive</small>
                        </div>
                        <div className="form-group">
                          <label>🕓 School Closes At</label>
                          <input type="time" value={closingTime} onChange={(e) => setClosingTime(e.target.value)} required />
                          <small className="form-hint">When teachers are expected to leave</small>
                        </div>
                      </div>

                      <div className="form-row">
                        <div className="form-group">
                          <label>⏱️ Late Grace Period (minutes)</label>
                          <input type="number" min={0} max={60} value={lateGrace} onChange={(e) => setLateGrace(parseInt(e.target.value) || 0)} />
                          <small className="form-hint">Arrivals up to {lateGrace} minute{lateGrace === 1 ? '' : 's'} after opening are still marked <strong>on time</strong>.</small>
                        </div>
                        <div className="form-group">
                          <label>⏱️ Early Departure Grace (minutes)</label>
                          <input type="number" min={0} max={60} value={earlyGrace} onChange={(e) => setEarlyGrace(parseInt(e.target.value) || 0)} />
                          <small className="form-hint">Departures within {earlyGrace} minute{earlyGrace === 1 ? '' : 's'} of closing time are not flagged.</small>
                        </div>
                      </div>

                      <div className="form-group">
                        <label>📊 Low Attendance Warning Threshold (%)</label>
                        <input type="number" min={50} max={100} value={attendanceThreshold} onChange={(e) => setAttendanceThreshold(parseInt(e.target.value) || 80)} />
                        <small className="form-hint">Teachers whose monthly attendance falls below {attendanceThreshold}% are flagged.</small>
                      </div>

                      <button type="submit" className="btn-primary" disabled={savingHours} style={{ minWidth: 180 }}>
                        {savingHours ? '⏳ Saving…' : '💾 Save Attendance Rules'}
                      </button>
                    </form>
                  </div>

                  {/* Fees / Result Hold */}
                  <div className="info-card settings-card fee-hold-card">
                    <div className="attendance-card-header">
                      <div>
                        <h4>🔒 Results Hold (Fees)</h4>
                        <p className="settings-card-hint">
                          When enabled, parents cannot see their child's result if the
                          student has unpaid or partially paid fees.
                        </p>
                      </div>
                    </div>

                    <label className="fee-hold-toggle">
                      <input
                        type="checkbox"
                        checked={schoolSettings.block_results_when_owing ?? true}
                        onChange={(e) => setSchoolSettings((p) => ({ ...p, block_results_when_owing: e.target.checked }))}
                      />
                      <span>
                        <strong>Block results when fees are owing</strong>
                        <small>Recommended for schools that track fees manually.</small>
                      </span>
                    </label>

                    <div className="form-group" style={{ marginTop: 14 }}>
                      <label>Custom message shown to parents (optional)</label>
                      <textarea
                        rows={3}
                        value={schoolSettings.fee_hold_message || ''}
                        onChange={(e) => setSchoolSettings((p) => ({ ...p, fee_hold_message: e.target.value }))}
                        placeholder="e.g. Please visit the school bursar to settle outstanding fees before results are released."
                      />
                      <small className="form-hint">Leave blank to use the default message.</small>
                    </div>

                    <button
                      type="button"
                      className="btn-primary"
                      disabled={settingsLoading}
                      onClick={(e) => handleSaveSchoolSettings(e as any)}
                      style={{ minWidth: 180 }}
                    >
                      {settingsLoading ? 'Saving…' : '💾 Save Fee Settings'}
                    </button>
                  </div>

                  <div className="settings-preview">
                    <h4>👁️ Live Preview</h4>
                    <div className="preview-card">
                      <div className="preview-header">
                        {logoPreview || schoolSettings?.logo_url ? (
                          <img src={logoPreview || schoolSettings?.logo_url || ''} alt="School Logo" className="preview-logo" />
                        ) : (
                          <div className="preview-logo-placeholder">🏫</div>
                        )}
                        <div className="preview-school-info">
                          <h3>{schoolSettings?.school_name || 'School Name'}</h3>
                          {schoolSettings?.motto && <p className="preview-motto">{schoolSettings.motto}</p>}
                          {schoolSettings?.address && <p className="preview-address">{schoolSettings.address}</p>}
                          <div className="preview-contact">
                            {schoolSettings?.phone && <span>📞 {schoolSettings.phone}</span>}
                            {schoolSettings?.email && <span>✉️ {schoolSettings.email}</span>}
                            {schoolSettings?.website && <span>🌐 {schoolSettings.website}</span>}
                          </div>
                        </div>
                      </div>
                      <p className="preview-note">This is how your school details will appear on all dashboards and report cards.</p>
                    </div>
                  </div>
                </div>
              )}

              {/* ---------- CREDENTIALS ---------- */}
              {activeTab === 'credentials' && institutionId && (
                <div className="dashboard-section full-width">
                  <StudentCredentials institutionId={institutionId} />
                </div>
              )}

              {/* ---------- RESULT TEMPLATES ---------- */}
              {activeTab === 'result-templates' && (
                <div className="dashboard-section full-width"><ResultTemplateConfig /></div>
              )}

              {/* ---------- RESULT VIEW ---------- */}
              {activeTab === 'result-view' && (
                <div className="dashboard-section full-width"><CompileResults /></div>
              )}

              {/* ---------- PROMOTION ---------- */}
              {activeTab === 'promotion' && institutionId && (
                <div className="dashboard-section full-width">
                  <PromotionReview institutionId={institutionId} />
                </div>
              )}

              {/* ---------- PROMOTION ARCHIVE ---------- */}
              {activeTab === 'promotion-archive' && (
                <div className="dashboard-section">
                  <div className="section-header-actions">
                    <h2>🗄️ Results Archive</h2>
                    <div className="header-actions-group">
                      <button className="btn-secondary" onClick={exportAllArchive} disabled={archivedResults.length === 0}>📥 Export All (CSV)</button>
                      <button className="btn-secondary" onClick={loadArchive} disabled={archiveLoading}>{archiveLoading ? 'Refreshing…' : '🔄 Refresh'}</button>
                    </div>
                  </div>
                  <div className="info-card" style={{ marginBottom: 16 }}>
                    <h4>💾 Your Data Is Safe</h4>
                    <p>Published results stay available in this archive even if your subscription lapses. You can always come back and export them as CSV for your own backup.</p>
                  </div>
                  {archivedResults.length === 0 ? (
                    <div className="empty-state"><div className="empty-state-icon">🗄️</div><p>No archived results yet. Published results will appear here.</p></div>
                  ) : (
                    archivedResults.map((item) => (
                      <div key={item.id} className="archive-card">
                        <div className="archive-card-info">
                          <h4>{item.session_name} — {item.class_name}</h4>
                          <div className="archive-card-meta">
                            <div className="archive-meta-item"><strong>{item.student_count}</strong> students</div>
                            <div className="archive-meta-item">Published <strong>{new Date(item.published_at).toLocaleDateString()}</strong></div>
                          </div>
                          {item.notes && <p style={{ marginTop: 6 }}>{item.notes}</p>}
                        </div>
                        <div className="archive-card-actions">
                          <button className="btn-primary btn-sm" onClick={() => exportArchiveItem(item)}>📥 Export</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* ---------- PARENTS ---------- */}
              {activeTab === 'parents' && (
                <div className="dashboard-section full-width">
                  <ParentManagement institutionId={institutionId} classes={classes} students={students} />
                </div>
              )}

              {/* ---------- SUBMISSIONS ---------- */}
              {activeTab === 'submissions' && institutionId && (
                <>
                  <div className="dashboard-section">
                    <div className="section-header-actions">
                      <h2>📤 Submissions Summary</h2>
                      {submissionsLoading && <span className="text-muted">Refreshing…</span>}
                    </div>
                    <div className="stats-grid">
                      <div className="stat-card"><div className="stat-icon">📝</div><div className="stat-value">{stats.lessonNotesPublished}</div><div className="stat-label">Lesson Notes</div></div>
                      <div className="stat-card"><div className="stat-icon">📘</div><div className="stat-value">{stats.lessonPlansPublished}</div><div className="stat-label">Lesson Plans</div></div>
                      <div className="stat-card"><div className="stat-icon">🧪</div><div className="stat-value">{stats.examsPublished}</div><div className="stat-label">Exams Published</div></div>
                      <div className="stat-card"><div className="stat-icon">✅</div><div className="stat-value">{stats.teachersWithCompleteSubmissions}</div><div className="stat-label">Teachers Complete</div></div>
                    </div>
                    {teacherSubmissions.length > 0 && (
                      <div className="table-container" style={{ marginTop: 12 }}>
                        <table className="data-table">
                          <thead><tr><th>Teacher</th><th>Notes</th><th>Plans</th><th>Exams</th><th>Total</th><th>Status</th></tr></thead>
                          <tbody>
                            {teacherSubmissions.map((s) => (
                              <tr key={s.teacher_id}>
                                <td>{s.teacher_name}</td>
                                <td>{s.lesson_notes_published}</td>
                                <td>{s.lesson_plans_published}</td>
                                <td>{s.exams_published}</td>
                                <td><strong>{s.total}</strong></td>
                                <td>
                                  <span className={`badge ${s.status === 'complete' ? 'badge-success' : s.status === 'partial' ? 'badge-warning' : 'badge-danger'}`}>
                                    {s.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                  <div className="dashboard-section full-width">
                    <TeacherSubmissionsView institutionId={institutionId} />
                  </div>
                </>
              )}

              {/* ---------- QR CODE ---------- */}
              {activeTab === 'attendance-qr' && institutionId && (
                <div className="dashboard-section full-width">
                  <QRDisplay                    institutionId={institutionId}
                    schoolName={schoolSettings?.school_name || institution?.name || 'School'}
                    logoUrl={schoolSettings?.logo_url || institution?.logo_url}
                  />
                </div>
              )}

              {/* ---------- ATTENDANCE ---------- */}
              {activeTab === 'attendance' && institutionId && (
                <div className="dashboard-section full-width">
                  <AttendanceDashboard institutionId={institutionId} />
                </div>
              )}

              {/* ---------- SCAN ATTENDANCE ---------- */}
              {activeTab === 'scan-attendance' && institutionId && (
                <div className="dashboard-section full-width">
                  <AttendanceScanner institutionId={institutionId} currentUserId={user?.id || ''} />
                  <div style={{ marginTop: 20 }}>
                    <TeacherAttendance institutionId={institutionId} currentUserId={user?.id || ''} />
                  </div>
                </div>
              )}

              {/* ---------- ID CARDS ---------- */}
              {activeTab === 'id-cards' && institutionId && (
                <div className="dashboard-section full-width">
                  <StudentIdCards
                    institutionId={institutionId}
                    institutionName={schoolSettings.school_name || institution?.name || 'School'}
                    motto={schoolSettings.motto}
                    address={schoolSettings.address}
                    logoUrl={schoolSettings.logo_url || institution?.logo_url}
                    students={students.map((s) => ({
                      id: s.id,
                      student_id: s.student_id || s.matric_number || '',
                      first_name: s.first_name,
                      last_name: s.last_name,
                      email: s.email,
                      class_id: s.class_id,
                      class_name: s.class_name,
                      department_name: s.department_name,
                      level_name: s.level_name,
                      photo_url: s.photo_url ?? null,
                    }))}
                    creditBalance={creditBalance?.balance || 0}
                    sessionId={selectedSessionId || null}
                    isSecondary={isSecondary}
                    onToast={(type, text) => showMessage(type, text)}
                    onCreditsChanged={async () => {
                      await loadCredits();
                      await loadStudents();
                    }}
                  />
                </div>
              )}

              {/* ---------- FEES ---------- */}
              {activeTab === 'fees' && institutionId && (
                <div className="dashboard-section full-width">
                  <FeeManagement
                    institutionId={institutionId}
                    currency={schoolSettings.currency || '₦'}
                    classes={classes.map((c) => ({ id: c.id, name: c.name, code: c.code }))}
                    students={students.map((s) => ({
                      id: s.id,
                      student_id: s.student_id || s.matric_number || '',
                      first_name: s.first_name,
                      last_name: s.last_name,
                      class_id: s.class_id,
                      class_name: s.class_name,
                      fees_status: s.fees_status,
                      fees_balance: s.fees_balance,
                    }))}
                    academicSessions={academicSessions.map((s) => ({ id: s.id, name: s.name, is_current: s.is_current }))}
                    latestFees={latestFees}
                    onSaved={async () => { await loadFees(); await loadStudents(); }}
                    onToast={(type, text) => showMessage(type, text)}
                  />
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Floating FAB */}
      {institutionId && (
        <button className="scan-attendance-fab" onClick={() => setActiveTab('scan-attendance')}>
          📲 Scan Attendance
        </button>
      )}

      {/* ================= MODALS ================= */}

      {showBulkAssignmentModal && isSecondary && (
        <div className="modal-overlay" onClick={() => setShowBulkAssignmentModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3>📋 Bulk Assign Teacher</h3>
              <button className="modal-close" onClick={() => setShowBulkAssignmentModal(false)}>✕</button></div>
            <form onSubmit={handleBulkAssignTeacher}>
              <div className="form-group">
                <label>Select Teacher *</label>
                <select value={bulkTeacherId} onChange={(e) => setBulkTeacherId(e.target.value)} required>
                  <option value="">Select a teacher</option>
                  {getAvailableTeachers().map((t) => (<option key={t.id} value={t.id}>{t.name}</option>))}
                </select>
              </div>
              <div className="form-group">
                <label>Select Subjects *</label>
                <select multiple value={bulkSubjectIds} onChange={(e) => setBulkSubjectIds(Array.from(e.target.selectedOptions, (o) => o.value))} required style={{ height: '100px' }}>
                  {getAvailableSubjects().map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
                </select>
                <small className="form-hint">Hold Ctrl/Cmd to select multiple</small>
              </div>
              <div className="form-group">
                <label>Select Classes *</label>
                <select multiple value={bulkClassIds} onChange={(e) => setBulkClassIds(Array.from(e.target.selectedOptions, (o) => o.value))} required style={{ height: '100px' }}>
                  {getAvailableClasses().map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
                </select>
                <small className="form-hint">Hold Ctrl/Cmd to select multiple</small>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setShowBulkAssignmentModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={formLoading || !bulkTeacherId || bulkSubjectIds.length === 0 || bulkClassIds.length === 0}>
                  {formLoading ? 'Assigning...' : 'Assign Teacher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCourseAssignmentModal && isUniversity && (
        <div className="modal-overlay" onClick={() => setShowCourseAssignmentModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3>📋 Assign Lecturer to Course</h3>
              <button className="modal-close" onClick={() => setShowCourseAssignmentModal(false)}>✕</button></div>
            <form onSubmit={handleAssignCourseTeacher}>
              <div className="form-group"><label>Lecturer *</label>
                <select value={courseAssignmentTeacherId} onChange={(e) => setCourseAssignmentTeacherId(e.target.value)} required>
                  <option value="">Select Lecturer</option>
                  {getAvailableTeachers().map((t) => (<option key={t.id} value={t.id}>{t.name}</option>))}
                </select>
              </div>
              <div className="form-group"><label>Course *</label>
                <select value={courseAssignmentCourseId} onChange={(e) => setCourseAssignmentCourseId(e.target.value)} required>
                  <option value="">Select Course</option>
                  {getAvailableCourses().map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
                </select>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setShowCourseAssignmentModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={formLoading}>{formLoading ? 'Assigning...' : 'Assign Lecturer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showClassTeacherModal && (
        <div className="modal-overlay" onClick={() => setShowClassTeacherModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3>🧑‍🏫 Assign Class Teacher</h3>
              <button className="modal-close" onClick={() => setShowClassTeacherModal(false)}>✕</button>
            </div>
            <form onSubmit={handleAssignClassTeacher}>
              <div className="form-group">
                <label>Class *</label>
                <select value={ctClassId} onChange={(e) => setCtClassId(e.target.value)} required>
                  <option value="">Select a class</option>
                  {classes.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
                </select>
                <small className="form-hint">Assigning another teacher to the same class replaces the current one.</small>
              </div>
              <div className="form-group">
                <label>Teacher *</label>
                <select value={ctTeacherId} onChange={(e) => setCtTeacherId(e.target.value)} required>
                  <option value="">Select a teacher</option>
                  {getAvailableTeachers().map((t) => (<option key={t.id} value={t.id}>{t.name}</option>))}
                </select>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setShowClassTeacherModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={formLoading || !ctClassId || !ctTeacherId}>
                  {formLoading ? 'Assigning…' : 'Assign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showInviteModal && (
        <div className="modal-overlay" onClick={() => setShowInviteModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3>📨 Generate Invitation</h3>
              <button className="modal-close" onClick={() => setShowInviteModal(false)}>✕</button></div>
            <form onSubmit={handleGenerateInvite}>
              <div className="form-group"><label>Email (Optional)</label>
                <input type="email" placeholder="teacher@email.com" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
              </div>
              <div className="form-group"><label>Role *</label>
                <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as any)} required>
                  <option value="teacher">👩‍🏫 Teacher</option>
                  <option value="lecturer">👨‍🏫 Lecturer</option>
                  <option value="institution_admin">🏛️ Institution Admin</option>
                </select>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setShowInviteModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={formLoading}>{formLoading ? 'Generating...' : 'Generate Invitation'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCSVImportModal && (
        <div className="modal-overlay" onClick={() => setShowCSVImportModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3>📥 Import Students (CSV)</h3>
              <button className="modal-close" onClick={() => setShowCSVImportModal(false)}>✕</button></div>
            <div className="modal-body">
              <div className="form-group">
                <label>CSV File *</label>
                <input type="file" accept=".csv" onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setCsvFile(file);
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = (event) => {
                      const text = event.target?.result as string;
                      const lines = text.split('\n');
                      const headers = lines[0].split(',').map((h) => h.trim());
                      const preview = lines.slice(1, 6).filter((l) => l.trim()).map((line) => {
                        const values = line.split(',').map((v) => v.trim());
                        const obj: any = {};
                        headers.forEach((h, idx) => { obj[h] = values[idx] || ''; });
                        return obj;
                      });
                      setCsvPreview(preview);
                    };
                    reader.readAsText(file);
                  }
                }} required />
                <small className="form-hint">
                  {isSecondary
                    ? 'Required: first_name, last_name, class'
                    : 'Required: first_name, last_name, email, department, level'}
                </small>
              </div>
              {csvPreview.length > 0 && (
                <div className="csv-preview">
                  <h4>Preview (first 5 rows)</h4>
                  <div className="table-container">
                    <table className="data-table">
                      <thead><tr>{Object.keys(csvPreview[0]).map((key) => <th key={key}>{key}</th>)}</tr></thead>
                      <tbody>
                        {csvPreview.map((row, idx) => (<tr key={idx}>{Object.values(row).map((val: any, i) => <td key={i}>{val}</td>)}</tr>))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setShowCSVImportModal(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleCSVImport} disabled={!csvFile || formLoading}>{formLoading ? 'Importing...' : 'Import Students'}</button>
            </div>
          </div>
        </div>
      )}

      {showLoginSheetModal && isSecondary && (
        <div className="modal-overlay" onClick={() => setShowLoginSheetModal(false)}>
          <div className="modal-content login-sheet-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3>📋 Login Sheet</h3>
              <button className="modal-close" onClick={() => setShowLoginSheetModal(false)}>✕</button></div>
            <div className="login-sheet-header" style={{ padding: '16px 0' }}>
              <h2 style={{ margin: 0, color: '#172554' }}>{institution?.name}</h2>
              <p style={{ margin: '4px 0', color: '#334155' }}>
                Class: <strong>{classes.find((c) => c.id === loginSheetClassId)?.name || 'N/A'}</strong>
              </p>
            </div>
            <div className="login-sheet-table-container" style={{ maxHeight: '500px', overflow: 'auto' }}>
              <table className="login-sheet-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead style={{ position: 'sticky', top: 0, background: '#1e3a8a', zIndex: 10 }}>
                  <tr>
                    <th style={{ padding: '10px 12px', color: 'white' }}>#</th>
                    <th style={{ padding: '10px 12px', color: 'white' }}>Student ID</th>
                    <th style={{ padding: '10px 12px', color: 'white' }}>Name</th>
                    <th style={{ padding: '10px 12px', color: 'white' }}>Email</th>
                    <th style={{ padding: '10px 12px', color: 'white' }}>Password</th>
                  </tr>
                </thead>
                <tbody>
                  {loginSheetStudents.map((student, index) => (
                    <tr key={student.student_id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '8px 12px' }}>{index + 1}</td>
                      <td style={{ padding: '8px 12px' }}><strong>{student.student_id}</strong></td>
                      <td style={{ padding: '8px 12px' }}>{student.first_name} {student.last_name}</td>
                      <td style={{ padding: '8px 12px' }}><code>{student.email}</code></td>
                      <td style={{ padding: '8px 12px' }}>
                        <span style={{ fontFamily: 'monospace', fontWeight: 'bold', background: '#fef3c7', padding: '2px 8px', borderRadius: '4px', color: '#78350f' }}>
                          {student.password}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="modal-footer">
              <button className="btn-primary" onClick={downloadLoginSheetPDF}>📥 Download PDF</button>
              <button className="btn-secondary" onClick={() => setShowLoginSheetModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {showStudentVerificationModal && isUniversity && (
        <div className="modal-overlay" onClick={() => setShowStudentVerificationModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3>✅ Verify Student</h3>
              <button className="modal-close" onClick={() => setShowStudentVerificationModal(false)}>✕</button></div>
            <form onSubmit={handleVerifyStudent}>
              <div className="form-group"><label>Matric Number *</label>
                <input type="text" placeholder="e.g., CSC/2026/001" value={verificationMatric} onChange={(e) => setVerificationMatric(e.target.value)} required />
              </div>
              <div className="form-group"><label>Email *</label>
                <input type="email" placeholder="student@email.com" value={verificationEmail} onChange={(e) => setVerificationEmail(e.target.value)} required />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setShowStudentVerificationModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={formLoading}>{formLoading ? 'Verifying...' : 'Verify Student'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAssignmentModal && isSecondary && (
        <div className="modal-overlay" onClick={() => setShowAssignmentModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3>📋 Assign Teacher to Subject</h3>
              <button className="modal-close" onClick={() => setShowAssignmentModal(false)}>✕</button></div>
            <form onSubmit={handleAssignTeacher}>
              <div className="form-group"><label>Teacher *</label>
                <select value={assignmentTeacherId} onChange={(e) => setAssignmentTeacherId(e.target.value)} required>
                  <option value="">Select Teacher</option>
                  {getAvailableTeachers().map((t) => (<option key={t.id} value={t.id}>{t.name}</option>))}
                </select>
              </div>
              <div className="form-group"><label>Subject *</label>
                <select value={assignmentSubjectId} onChange={(e) => setAssignmentSubjectId(e.target.value)} required>
                  <option value="">Select Subject</option>
                  {getAvailableSubjects().map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
                </select>
              </div>
              <div className="form-group"><label>Class *</label>
                <select value={assignmentClassId} onChange={(e) => setAssignmentClassId(e.target.value)} required>
                  <option value="">Select Class</option>
                  {getAvailableClasses().map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
                </select>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setShowAssignmentModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={formLoading}>{formLoading ? 'Assigning...' : 'Assign Teacher'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {attendanceToast && (
        <div className={`attendance-toast ${attendanceToast.status === 'late' ? 'attendance-toast-late' : 'attendance-toast-on-time'}`}>
          <div className="attendance-toast-icon">{attendanceToast.status === 'late' ? '⏰' : '✅'}</div>
          <div className="attendance-toast-body">
            <strong>{attendanceToast.teacher}</strong>
            <span>
              {attendanceToast.status === 'late'
                ? `Arrived at ${attendanceToast.time} · ${attendanceToast.minutes_late} min late`
                : `Checked in at ${attendanceToast.time}`}
            </span>
          </div>
          <button className="attendance-toast-close" onClick={() => setAttendanceToast(null)}>✕</button>
        </div>
      )}
    </div>
  );
};

// ============================================
// LOGIN SHEET HTML
// ============================================
function buildLoginSheetHTML(
  institutionName: string,
  className: string,
  students: LoginSheetStudent[],
): string {
  const currentDate = new Date().toLocaleDateString('en-NG', {
    year: 'numeric', month: 'long', day: 'numeric',
  });
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Login Sheet - ${className}</title>
        <style>
          body { font-family: 'Times New Roman', Times, serif; padding: 40px; max-width: 900px; margin: 0 auto; color: #172554; }
          .header { text-align: center; border-bottom: 3px solid #1e3a8a; padding-bottom: 20px; margin-bottom: 25px; }
          .header h1 { color: #172554; margin: 0; font-size: 28px; }
          .login-sheet-table { width: 100%; border-collapse: collapse; margin-top: 15px; font-size: 12px; }
          .login-sheet-table th { background: #1e3a8a; color: white; padding: 10px 12px; text-align: left; }
          .login-sheet-table td { padding: 8px 12px; border-bottom: 1px solid #e2e8f0; }
          .login-sheet-table tr:nth-child(even) { background: #eff6ff; }
          .password-cell { font-family: monospace; font-weight: bold; color: #78350f; background: #fef3c7; padding: 2px 8px; border-radius: 4px; }
          .no-print { text-align: center; margin-bottom: 20px; padding: 12px; background: #eff6ff; border-radius: 8px; }
          .no-print button { padding: 10px 24px; background: #1e3a8a; color: white; border: none; border-radius: 6px; cursor: pointer; margin: 0 8px; }
          @media print { body { padding: 20px; } .no-print { display: none; } }
        </style>
      </head>
      <body>
        <div class="no-print">
          <p style="font-size:14px; color:#334155;">💡 Use Ctrl+P (or Cmd+P) to save as PDF</p>
          <button onclick="window.print()">🖨️ Print / Save as PDF</button>
          <button onclick="window.close()">✕ Close</button>
        </div>
        <div class="header">
          <h1>${institutionName}</h1>
          <p>Student Login Credentials</p>
          <p>Class: <strong>${className}</strong> | Generated: ${currentDate}</p>
        </div>
        <table class="login-sheet-table">
          <thead><tr><th>#</th><th>Student ID</th><th>Name</th><th>Email</th><th>Password</th></tr></thead>
          <tbody>
            ${students.map((s, i) => `
              <tr>
                <td>${i + 1}</td>
                <td><strong>${s.student_id}</strong></td>
                <td>${s.first_name} ${s.last_name}</td>
                <td>${s.email}</td>
                <td><span class="password-cell">${s.password}</span></td>
              </tr>`).join('')}
          </tbody>
        </table>
        <div style="margin-top: 20px; padding: 12px 16px; background: #eff6ff; border-radius: 8px; border-left: 4px solid #1e3a8a;">
          <p style="font-size: 13px; color: #334155;">📌 Students use their <strong>Email</strong> and <strong>Password</strong> to login.</p>
          <p style="font-size: 13px; color: #334155;">🔒 Passwords can be reset by the admin.</p>
        </div>
      </body>
    </html>
  `;
}

export default InstitutionAdminDashboard;