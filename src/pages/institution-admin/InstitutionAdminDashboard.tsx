/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, supabaseAdmin } from '../../services/supabase/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { StudentCredentials } from './StudentCredentials';
import { ResultTemplateConfig } from './ResultTemplateConfig';
import { CompileResults } from './CompileResults';
import { ParentManagement } from './ParentManagement';
import './InstitutionAdminDashboard.css';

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
  session_id: string | null;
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

// ============================================
// PASSWORD WORD LISTS - ADJECTIVE + NOUN + NUMBER
// ============================================

const ADJECTIVES = [
  'Brave', 'Happy', 'Strong', 'Swift', 'Bold', 'Clever', 'Wise', 'Calm',
  'Bright', 'Charming', 'Daring', 'Eager', 'Fierce', 'Gentle', 'Helpful',
  'Jolly', 'Kind', 'Loyal', 'Merry', 'Noble', 'Patient', 'Quick', 'Radiant',
  'Shining', 'Talented', 'Unique', 'Vibrant', 'Warm', 'Zealous', 'Amazing',
  'Brilliant', 'Courageous', 'Diligent', 'Elegant', 'Faithful', 'Graceful',
  'Honest', 'Inspired', 'Joyful', 'Keen', 'Lively', 'Magnificent', 'Neat',
  'Optimistic', 'Peaceful', 'Quality', 'Reliable', 'Sincere', 'Thoughtful',
  'Valiant', 'Worthy', 'Excellent', 'Superb', 'Terrific', 'Wonderful',
  'Admirable', 'Creative', 'Dynamic', 'Empathetic', 'Fearless', 'Generous',
  'Humble', 'Innovative', 'Just', 'Knowledgeable', 'Loving', 'Mighty',
  'Nurturing', 'Open', 'Powerful', 'Radiant', 'Spirited', 'Triumphant',
  'Understanding', 'Victorious', 'Winning', 'Youthful', 'Zesty'
];

const NOUNS = [
  'Star', 'Moon', 'Sun', 'Sky', 'Cloud', 'Rainbow', 'Dawn', 'Dusk',
  'Crystal', 'Gem', 'Jewel', 'Pearl', 'Diamond', 'Ruby', 'Sapphire', 'Emerald',
  'River', 'Ocean', 'Mountain', 'Valley', 'Forest', 'Garden', 'Meadow', 'Haven',
  'Dream', 'Hope', 'Joy', 'Peace', 'Love', 'Light', 'Grace', 'Glory',
  'Truth', 'Wisdom', 'Knowledge', 'Justice', 'Valor', 'Honor', 'Pride', 'Glory',
  'Faith', 'Trust', 'Unity', 'Power', 'Strength', 'Courage', 'Victory', 'Triumph',
  'Tower', 'Castle', 'Palace', 'Temple', 'Bridge', 'Gate', 'Key', 'Crown',
  'Knight', 'Hero', 'Champion', 'Guardian', 'Warrior', 'Scholar', 'Sage', 'Mystic',
  'Blossom', 'Flower', 'Rose', 'Lily', 'Iris', 'Orchid', 'Lotus', 'Violet',
  'Willow', 'Oak', 'Pine', 'Maple', 'Cedar', 'Birch', 'Holly', 'Ivy',
  'Gold', 'Silver', 'Bronze', 'Crystal', 'Stone', 'Iron', 'Steel', 'Copper',
  'Water', 'Fire', 'Earth', 'Wind', 'Thunder', 'Lightning', 'Aurora', 'Comet',
  'Nova', 'Pulsar', 'Quasar', 'Nebula', 'Galaxy', 'Cosmos', 'Eclipse', 'Solstice'
];

// ============================================
// MAIN COMPONENT
// ============================================

export const InstitutionAdminDashboard = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  
  // ============ STATE ============
  const [activeTab, setActiveTab] = useState<'overview' | 'academic' | 'classes' | 'students' | 'teachers' | 'subjects' | 'departments' | 'levels' | 'courses' | 'invitations' | 'credits' | 'settings' | 'credentials' | 'result-templates' | 'result-view' | 'submissions' | 'parents'>('overview');
  const [loading, setLoading] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);
  const dataLoadedRef = useRef(false);

  // Institution
  const [institution, setInstitution] = useState<InstitutionProfile | null>(null);
  const [institutionType, setInstitutionType] = useState<'secondary' | 'university' | 'polytechnic' | 'college'>('secondary');
  const [institutionId, setInstitutionId] = useState<string | null>(null);
  const isSecondary = institutionType === 'secondary';
  const isUniversity = institutionType === 'university' || institutionType === 'polytechnic' || institutionType === 'college';

  // School Settings
  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings>({
    institution_id: '',
    logo_url: null,
    school_name: '',
    motto: '',
    address: '',
    phone: '',
    email: '',
    website: '',
    established_year: null,
    currency: '₦',
  });
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);

  // Teacher Submissions Tracking
  const [teacherSubmissions, setTeacherSubmissions] = useState<TeacherSubmission[]>([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);

  // Academic Sessions
  const [academicSessions, setAcademicSessions] = useState<AcademicSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');

  // Classes (Secondary)
  const [classes, setClasses] = useState<Class[]>([]);

  // Departments (University)
  const [departments, setDepartments] = useState<Department[]>([]);

  // Levels (University)
  const [levels, setLevels] = useState<Level[]>([]);

  // Courses (University)
  const [courses, setCourses] = useState<Course[]>([]);

  // Students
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

  // Teachers
  const [teachers, setTeachers] = useState<Teacher[]>([]);

  // Bulk Teacher Assignment
  const [showBulkAssignmentModal, setShowBulkAssignmentModal] = useState(false);
  const [bulkTeacherId, setBulkTeacherId] = useState('');
  const [bulkSubjectIds, setBulkSubjectIds] = useState<string[]>([]);
  const [bulkClassIds, setBulkClassIds] = useState<string[]>([]);

  // Subjects (Secondary)
  const [subjects, setSubjects] = useState<Subject[]>([]);

  // Teacher Assignments (Secondary)
  const [teacherSubjects, setTeacherSubjects] = useState<TeacherSubject[]>([]);
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [assignmentTeacherId, setAssignmentTeacherId] = useState('');
  const [assignmentSubjectId, setAssignmentSubjectId] = useState('');
  const [assignmentClassId, setAssignmentClassId] = useState('');

  // Teacher Courses (University)
  const [teacherCourses, setTeacherCourses] = useState<TeacherCourse[]>([]);
  const [showCourseAssignmentModal, setShowCourseAssignmentModal] = useState(false);
  const [courseAssignmentTeacherId, setCourseAssignmentTeacherId] = useState('');
  const [courseAssignmentCourseId, setCourseAssignmentCourseId] = useState('');

  // Invitations - Using invite_links table
  const [inviteLinks, setInviteLinks] = useState<InviteLink[]>([]);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'teacher' | 'lecturer' | 'institution_admin'>('teacher');

  // Credits
  const [creditBalance, setCreditBalance] = useState<CreditBalance | null>(null);
  const [creditTransactions, setCreditTransactions] = useState<any[]>([]);

  // Stats
  const [stats, setStats] = useState({
    totalTeachers: 0,
    activeTeachers: 0,
    totalStudents: 0,
    activeStudents: 0,
    totalClasses: 0,
    totalSubjects: 0,
    totalDepartments: 0,
    totalCourses: 0,
    pendingInvitations: 0,
    creditBalance: 0,
    lessonNotesPublished: 0,
    lessonPlansPublished: 0,
    examsPublished: 0,
    teachersWithCompleteSubmissions: 0,
  });

  // Show Student Verification Modal
  const [showStudentVerificationModal, setShowStudentVerificationModal] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState('');
  const [verificationMatric, setVerificationMatric] = useState('');

  // Form loading
  const [formLoading, setFormLoading] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  // ============================================
  // PASSWORD GENERATION - ADJECTIVE + NOUN + NUMBER
  // ============================================
  
  const generateSecurePassword = (): string => {
    const adjective = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
    const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
    const number = Math.floor(10 + Math.random() * 89); // 10-99
    return `${adjective}${noun}${number}`;
  };

  // ============================================
  // NAVIGATION HELPERS FOR FORMS
  // ============================================
  const navigateToForm = (type: string) => {
    navigate(`/institution-admin/forms/${type}`);
  };

  // ============================================
  // LOAD USER PROFILE AND INSTITUTION
  // ============================================

  const loadUserProfile = useCallback(async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (error) {
        console.error('Error loading user profile:', error);
        return;
      }

      if (data) {
        setInstitutionId(data.institution_id);
        if (data.institution_id) {
          await loadInstitutionData(data.institution_id);
          await loadSchoolSettings(data.institution_id);
        }
      }
    } catch (error) {
      console.error('Error loading user profile:', error);
    }
  }, [user?.id]);

  const loadInstitutionData = useCallback(async (instId: string) => {
    try {
      const { data, error } = await supabase
        .from('institutions')
        .select('*')
        .eq('id', instId)
        .single();

      if (error) {
        console.error('Error loading institution:', error);
        return;
      }

      if (data) {
        setInstitution(data);
        setInstitutionType(data.type);
      }
    } catch (error) {
      console.error('Error loading institution:', error);
    }
  }, []);

  const loadSchoolSettings = useCallback(async (instId: string) => {
    try {
      const { data, error } = await supabase
        .from('school_settings')
        .select('*')
        .eq('institution_id', instId)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        console.error('Error loading school settings:', error);
        return;
      }

      if (data) {
        setSchoolSettings({
          id: data.id,
          institution_id: data.institution_id,
          logo_url: data.logo_url || null,
          school_name: data.school_name || institution?.name || '',
          motto: data.motto || '',
          address: data.address || '',
          phone: data.phone || '',
          email: data.email || '',
          website: data.website || '',
          established_year: data.established_year || null,
          currency: data.currency || '₦',
        });
        if (data.logo_url) {
          setLogoPreview(data.logo_url);
        }
      } else {
        const { data: newData, error: createError } = await supabase
          .from('school_settings')
          .insert({
            institution_id: instId,
            school_name: institution?.name || '',
            currency: '₦',
          })
          .select()
          .single();

        if (!createError && newData) {
          setSchoolSettings({
            id: newData.id,
            institution_id: newData.institution_id,
            logo_url: newData.logo_url || null,
            school_name: newData.school_name || institution?.name || '',
            motto: newData.motto || '',
            address: newData.address || '',
            phone: newData.phone || '',
            email: newData.email || '',
            website: newData.website || '',
            established_year: newData.established_year || null,
            currency: newData.currency || '₦',
          });
        }
      }
    } catch (error) {
      console.error('Error loading school settings:', error);
    }
  }, [institution?.name]);

  // ============================================
  // SCHOOL SETTINGS - HANDLE LOGO UPLOAD
  // ============================================
  const MAX_LOGO_SIZE = 1 * 1024 * 1024;
  const MAX_LOGO_WIDTH = 400;
  const MAX_LOGO_HEIGHT = 400;
  const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];

  const validateLogoFile = (file: File): { valid: boolean; error?: string } => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return {
        valid: false,
        error: `File type not supported. Please upload: ${ALLOWED_IMAGE_TYPES.join(', ')}`
      };
    }
    if (file.size > MAX_LOGO_SIZE) {
      return {
        valid: false,
        error: `File size exceeds ${MAX_LOGO_SIZE / 1024 / 1024}MB limit. Current file: ${(file.size / 1024 / 1024).toFixed(2)}MB`
      };
    }
    return { valid: true };
  };

  const validateImageDimensions = (file: File): Promise<{ valid: boolean; error?: string }> => {
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        if (img.width > MAX_LOGO_WIDTH || img.height > MAX_LOGO_HEIGHT) {
          resolve({
            valid: false,
            error: `Image dimensions exceed ${MAX_LOGO_WIDTH}x${MAX_LOGO_HEIGHT}px. Current: ${img.width}x${img.height}px`
          });
        } else {
          resolve({ valid: true });
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve({ valid: false, error: 'Failed to load image. Please try another file.' });
      };
      img.src = url;
    });
  };

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setLogoError(null);
    if (!file) {
      setLogoFile(null);
      setLogoPreview(null);
      return;
    }
    const validation = validateLogoFile(file);
    if (!validation.valid) {
      setLogoError(validation.error || 'Invalid file');
      setLogoFile(null);
      e.target.value = '';
      return;
    }
    const dimensionValidation = await validateImageDimensions(file);
    if (!dimensionValidation.valid) {
      setLogoError(dimensionValidation.error || 'Invalid image dimensions');
      setLogoFile(null);
      e.target.value = '';
      return;
    }
    setLogoFile(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      setLogoPreview(event.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const uploadLogo = async (): Promise<string | null> => {
    if (!logoFile || !institutionId) return null;
    try {
      const validation = validateLogoFile(logoFile);
      if (!validation.valid) {
        setLogoError(validation.error || 'Invalid file');
        return null;
      }
      const fileExt = logoFile.name.split('.').pop();
      const fileName = `school_logo_${institutionId}.${fileExt}`;
      const filePath = `school-logos/${fileName}`;
      const { data: existingFiles } = await supabase.storage
        .from('school-assets')
        .list('school-logos', { limit: 1 });
      if (existingFiles && existingFiles.length > 0) {
        await supabase.storage
          .from('school-assets')
          .remove([`school-logos/${existingFiles[0].name}`]);
      }
      const { error: uploadError } = await supabase.storage
        .from('school-assets')
        .upload(filePath, logoFile, { upsert: true });
      if (uploadError) {
        console.error('Logo upload error:', uploadError);
        setLogoError('Failed to upload logo. Please try again.');
        return null;
      }
      const { data: { publicUrl } } = supabase.storage
        .from('school-assets')
        .getPublicUrl(filePath);
      return publicUrl;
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
        if (uploadedUrl) {
          logoUrl = uploadedUrl;
          setLogoPreview(uploadedUrl);
        } else if (logoError) {
          setSettingsLoading(false);
          return;
        }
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
        updated_at: new Date().toISOString(),
      };
      const { error } = await supabase
        .from('school_settings')
        .update(updateData)
        .eq('institution_id', institutionId);
      if (error) throw error;
      setSchoolSettings(prev => ({ ...prev, ...updateData }));
      setLogoFile(null);
      showMessage('success', '✅ School settings saved successfully! The logo will appear on all dashboards.');
      setTimeout(() => { window.location.reload(); }, 1500);
    } catch (error: any) {
      console.error('Error saving school settings:', error);
      showMessage('error', `Failed to save settings: ${error.message}`);
    } finally {
      setSettingsLoading(false);
    }
  };

  // ============================================
  // TEACHER WORKLOAD CALCULATION
  // ============================================
  
  const calculateTeacherWorkload = useCallback(async (teacherId: string) => {
    try {
      // 1. Get all classes AND subjects assigned to this teacher for the selected session
      const { data: assignedWorkloads, error: classError } = await supabase
        .from('teacher_subjects')
        .select('class_id, subject_id')
        .eq('teacher_id', teacherId)
        .eq('academic_session_id', selectedSessionId);
  
      if (classError) {
        console.error('Error loading teacher classes:', classError);
        return { classCount: 0, subjectCount: 0, studentCount: 0 };
      }
  
      // 2. Extract unique Class IDs and Subject IDs
      const uniqueClassIds = [...new Set(assignedWorkloads?.map(item => item.class_id).filter(Boolean) || [])];
      const uniqueSubjectIds = [...new Set(assignedWorkloads?.map(item => item.subject_id).filter(Boolean) || [])];
      
      if (uniqueClassIds.length === 0) {
        return { classCount: 0, subjectCount: 0, studentCount: 0 };
      }
  
      // 3. Get the count of students across those specific classes
      const { count: studentCount, error: studentError } = await supabase
        .from('students')
        .select('id', { count: 'exact', head: true }) // Efficient count query
        .in('class_id', uniqueClassIds)
        .eq('institution_id', institutionId)
        .eq('is_active', true);
  
      if (studentError) {
        console.error('Error loading students:', studentError);
        return { classCount: uniqueClassIds.length, subjectCount: uniqueSubjectIds.length, studentCount: 0 };
      }
  
      return { 
        classCount: uniqueClassIds.length, 
        subjectCount: uniqueSubjectIds.length,
        studentCount: studentCount || 0 
      };
    } catch (error) {
      console.error('Error calculating workload:', error);
      return { classCount: 0, subjectCount: 0, studentCount: 0 };
    }
  }, [institutionId, selectedSessionId]);

  // ============================================
  // TEACHER SUBMISSIONS TRACKING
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
      
      const teacherIds = teacherList.map(t => t.id);
      
      // Get ALL lesson notes - filter by is_published
      const { data: allLessonNotes, error: lnError } = await supabase
        .from('lesson_notes')
        .select('created_by, title, is_published')
        .in('created_by', teacherIds)
        .eq('institution_id', institutionId)
        .eq('is_published', true);
      
      if (lnError) {
        console.error('❌ Error loading lesson notes:', lnError);
      }
  
      // Separate lesson notes from lesson plans based on title prefix
      let lessonNotes: any[] = [];
      let lessonPlans: any[] = [];
      
      if (allLessonNotes && allLessonNotes.length > 0) {
        // Separate by title
        lessonNotes = allLessonNotes.filter(item => {
          if (!item.title) return false;
          const title = item.title.toLowerCase();
          return title.startsWith('lesson note:') || 
                 (title.includes('lesson note') && !title.includes('lesson plan'));
        });
        
        lessonPlans = allLessonNotes.filter(item => {
          if (!item.title) return false;
          const title = item.title.toLowerCase();
          return title.startsWith('lesson plan:') || 
                 title.includes('lesson plan');
        });
      }
  
      // Get published exams
      const { data: exams, error: eError } = await supabase
        .from('exams')
        .select('created_by, published_at')
        .in('created_by', teacherIds)
        .eq('institution_id', institutionId)
        .not('published_at', 'is', null);
      
      if (eError) {
        console.error('❌ Error loading exams:', eError);
      }
  
      // Count lesson notes per teacher
      const lnCounts: Record<string, number> = {};
      lessonNotes.forEach((ln: any) => { 
        lnCounts[ln.created_by] = (lnCounts[ln.created_by] || 0) + 1; 
      });
  
      // Count lesson plans per teacher
      const lpCounts: Record<string, number> = {};
      lessonPlans.forEach((lp: any) => { 
        lpCounts[lp.created_by] = (lpCounts[lp.created_by] || 0) + 1; 
      });
  
      // Count exams per teacher
      const eCounts: Record<string, number> = {};
      exams?.forEach((e: any) => { 
        eCounts[e.created_by] = (eCounts[e.created_by] || 0) + 1; 
      });
  
      // Build submissions array with workload
      const submissions: TeacherSubmission[] = await Promise.all(
        teacherList.map(async (teacher: any) => {
          const lessonNotesPublished = lnCounts[teacher.id] || 0;
          const lessonPlansPublished = lpCounts[teacher.id] || 0;
          const examsPublished = eCounts[teacher.id] || 0;
          const total = lessonNotesPublished + lessonPlansPublished + examsPublished;
          
          // Calculate workload (classes and students)
          const workload = await calculateTeacherWorkload(teacher.id);
          
          let status: 'complete' | 'partial' | 'none' = 'none';
          if (total >= 3) status = 'complete';
          else if (total > 0) status = 'partial';
          
          return {
            teacher_id: teacher.id,
            teacher_name: `${teacher.first_name} ${teacher.last_name}`.trim(),
            lesson_notes_published: lessonNotesPublished,
            lesson_plans_published: lessonPlansPublished,
            exams_published: examsPublished,
            total,
            status,
            workload: workload, // Add workload to the return object
          };
        })
      );
  
      // Calculate totals
      const totalLessonNotes = submissions.reduce((sum, s) => sum + s.lesson_notes_published, 0);
      const totalLessonPlans = submissions.reduce((sum, s) => sum + s.lesson_plans_published, 0);
      const totalExams = submissions.reduce((sum, s) => sum + s.exams_published, 0);
      const completeTeachers = submissions.filter(s => s.status === 'complete').length;
  
      // Update stats
      setStats(prev => ({
        ...prev,
        lessonNotesPublished: totalLessonNotes,
        lessonPlansPublished: totalLessonPlans,
        examsPublished: totalExams,
        teachersWithCompleteSubmissions: completeTeachers,
      }));
      
      setTeacherSubmissions(submissions);
  
    } catch (error) {
      console.error('❌ Error loading teacher submissions:', error);
    } finally {
      setSubmissionsLoading(false);
    }
  }, [institutionId, selectedSessionId, calculateTeacherWorkload]);

  // ============================================
  // DATA LOADING FUNCTIONS
  // ============================================

  const loadAcademicSessions = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('academic_sessions')
        .select('*')
        .eq('institution_id', institutionId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setAcademicSessions(data || []);
      if (data && data.length > 0 && !selectedSessionId) {
        const current = data.find((s: { is_current: boolean }) => s.is_current);
        setSelectedSessionId(current?.id || data[0]?.id || '');
      }
    } catch (error) {
      console.error('Error loading academic sessions:', error);
    }
  }, [institutionId]);

  const loadClasses = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('classes')
        .select(`*, academic_sessions!inner(name)`)
        .eq('institution_id', institutionId)
        .order('name', { ascending: true });
      if (error) throw error;
      const mappedClasses = (data || []).map((cls: any) => ({
        ...cls,
        session_name: cls.academic_sessions?.name,
        student_count: 0,
      }));
      setClasses(mappedClasses);
      const { data: studentData } = await supabase
        .from('students')
        .select('class_id')
        .eq('institution_id', institutionId)
        .eq('is_active', true);
      if (studentData) {
        const counts: Record<string, number> = {};
        studentData.forEach((s: { class_id: string | number }) => {
          if (s.class_id) counts[s.class_id] = (counts[s.class_id] || 0) + 1;
        });
        setClasses(prev => prev.map(cls => ({
          ...cls,
          student_count: counts[cls.id] || 0,
        })));
      }
    } catch (error) {
      console.error('Error loading classes:', error);
    }
  }, [institutionId]);

  const loadDepartments = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('departments')
        .select('*')
        .eq('institution_id', institutionId)
        .order('name', { ascending: true });
      if (error) throw error;
      setDepartments(data || []);
    } catch (error) {
      console.error('Error loading departments:', error);
    }
  }, [institutionId]);

  const loadLevels = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('levels')
        .select('*')
        .eq('institution_id', institutionId)
        .order('code', { ascending: true });
      if (error) throw error;
      setLevels(data || []);
    } catch (error) {
      console.error('Error loading levels:', error);
    }
  }, [institutionId]);

  const loadCourses = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('courses')
        .select(`*, departments!inner(name), levels!inner(name)`)
        .eq('institution_id', institutionId)
        .order('code', { ascending: true });
      if (error) throw error;
      const mappedCourses = (data || []).map((c: any) => ({
        ...c,
        department_name: c.departments?.name,
        level_name: c.levels?.name,
      }));
      setCourses(mappedCourses);
    } catch (error) {
      console.error('Error loading courses:', error);
    }
  }, [institutionId]);

  const loadStudents = useCallback(async () => {
    if (!institutionId) return;
    try {
      let query = supabase
        .from('students')
        .select(`*, profiles!left(first_name, last_name, email)`)
        .eq('institution_id', institutionId);
      if (isSecondary) {
        query = query.eq('student_type', 'secondary');
      } else {
        query = query.eq('student_type', 'university');
      }
      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) throw error;
      const mappedStudents = (data || []).map((s: any) => ({
        ...s,
        first_name: s.profiles?.first_name || s.first_name || '',
        last_name: s.profiles?.last_name || s.last_name || '',
        email: s.profiles?.email || s.email || '',
        class_name: '',
        department_name: '',
        level_name: '',
        temp_password: '',
      }));
      setStudents(mappedStudents);
      if (mappedStudents.length > 0) {
        const studentIds = mappedStudents.map((s: { id: any }) => s.id);
        if (isSecondary) {
          const { data: classData } = await supabase
            .from('students')
            .select('id, class_id, classes!inner(name)')
            .in('id', studentIds);
          if (classData) {
            const classMap: Record<string, string> = {};
            classData.forEach((s: any) => {
              if (s.classes) classMap[s.id] = s.classes.name;
            });
            setStudents(prev => prev.map(s => ({
              ...s,
              class_name: classMap[s.id] || '',
            })));
          }
        } else {
          const { data: deptData } = await supabase
            .from('students')
            .select('id, department_id, level_id, departments!inner(name), levels!inner(name)')
            .in('id', studentIds);
          if (deptData) {
            const deptMap: Record<string, string> = {};
            const levelMap: Record<string, string> = {};
            deptData.forEach((s: any) => {
              if (s.departments) deptMap[s.id] = s.departments.name;
              if (s.levels) levelMap[s.id] = s.levels.name;
            });
            setStudents(prev => prev.map(s => ({
              ...s,
              department_name: deptMap[s.id] || '',
              level_name: levelMap[s.id] || '',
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
        .from('profiles')
        .select('*')
        .eq('institution_id', institutionId)
        .in('role', ['teacher', 'lecturer'])
        .order('created_at', { ascending: false });
      if (error) throw error;
      setTeachers(data || []);
    } catch (error) {
      console.error('Error loading teachers:', error);
    }
  }, [institutionId]);

  const loadSubjects = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('subjects')
        .select('*')
        .eq('institution_id', institutionId)
        .order('name', { ascending: true });
      if (error) throw error;
      setSubjects(data || []);
    } catch (error) {
      console.error('Error loading subjects:', error);
    }
  }, [institutionId]);

  const loadTeacherSubjects = useCallback(async () => {
    if (!institutionId || !selectedSessionId) return;
    try {
      const { data, error } = await supabase
        .from('teacher_subjects')
        .select(`*, profiles!teacher_id(first_name, last_name), subjects!subject_id(name, code), classes!class_id(name)`)
        .eq('academic_session_id', selectedSessionId);
      if (error) throw error;
      const mapped = (data || []).map((ts: any) => ({
        ...ts,
        teacher_name: ts.profiles ? `${ts.profiles.first_name} ${ts.profiles.last_name}` : '',
        subject_name: ts.subjects?.name || '',
        class_name: ts.classes?.name || '',
      }));
      setTeacherSubjects(mapped);
    } catch (error) {
      console.error('Error loading teacher subjects:', error);
    }
  }, [institutionId, selectedSessionId]);

  const loadTeacherCourses = useCallback(async () => {
    if (!institutionId || !selectedSessionId) return;
    try {
      const { data, error } = await supabase
        .from('teacher_courses')
        .select(`*, profiles!teacher_id(first_name, last_name), courses!course_id(code, title)`)
        .eq('academic_session_id', selectedSessionId);
      if (error) throw error;
      const mapped = (data || []).map((tc: any) => ({
        ...tc,
        teacher_name: tc.profiles ? `${tc.profiles.first_name} ${tc.profiles.last_name}` : '',
        course_title: tc.courses?.title || '',
        course_code: tc.courses?.code || '',
      }));
      setTeacherCourses(mapped);
    } catch (error) {
      console.error('Error loading teacher courses:', error);
    }
  }, [institutionId, selectedSessionId]);

  const loadInviteLinks = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('invite_links')
        .select('*')
        .eq('institution_id', institutionId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setInviteLinks(data || []);
    } catch (error) {
      console.error('Error loading invite links:', error);
    }
  }, [institutionId]);

  const loadCredits = useCallback(async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase
        .from('credits')
        .select('*')
        .eq('user_id', user.id)
        .single();
      if (error && error.code !== 'PGRST116') throw error;
      if (data) {
        setCreditBalance({
          balance: data.balance || 0,
          lifetime_earned: data.lifetime_earned || 0,
          lifetime_used: data.lifetime_used || 0,
        });
      } else {
        const { data: newData, error: createError } = await supabase
          .from('credits')
          .insert({ user_id: user.id, balance: 10, lifetime_earned: 10, lifetime_used: 0 })
          .select()
          .single();
        if (!createError && newData) {
          setCreditBalance({
            balance: newData.balance || 0,
            lifetime_earned: newData.lifetime_earned || 0,
            lifetime_used: newData.lifetime_used || 0,
          });
        }
      }
      const { data: txData } = await supabase
        .from('credit_transactions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20);
      setCreditTransactions(txData || []);
    } catch (error) {
      console.error('Error loading credits:', error);
    }
  }, [user?.id]);

  // ============================================
  // LOAD STATS
  // ============================================
  const loadStats = useCallback(async () => {
    if (!institutionId) return;
    
    try {
      // Load all counts directly from database
      const [
        { data: teacherData },
        { data: studentData },
        { data: classesData },
        { data: subjectsData },
        { data: departmentsData },
        { data: coursesData },
        { data: inviteData },
        { data: teacherList }
      ] = await Promise.all([
        supabase.from('profiles').select('is_active').eq('institution_id', institutionId).in('role', ['teacher', 'lecturer']),
        supabase.from('students').select('is_active').eq('institution_id', institutionId),
        supabase.from('classes').select('id').eq('institution_id', institutionId),
        supabase.from('subjects').select('id').eq('institution_id', institutionId),
        supabase.from('departments').select('id').eq('institution_id', institutionId),
        supabase.from('courses').select('id').eq('institution_id', institutionId),
        supabase.from('invite_links').select('id, status, is_used, role').eq('institution_id', institutionId),
        supabase.from('profiles').select('id').eq('institution_id', institutionId).in('role', ['teacher', 'lecturer']).eq('is_active', true)
      ]);
  
      // Calculate counts
      const pendingInvites = inviteData?.filter(i => 
        i.status === 'active' && !i.is_used && i.role !== 'institution_admin'
      ).length || 0;
  
      const totalClasses = classesData?.length || 0;
      const totalSubjects = subjectsData?.length || 0;
      const totalDepartments = departmentsData?.length || 0;
      const totalCourses = coursesData?.length || 0;
  
      // Calculate complete submissions
      let completeTeachers = 0;
      if (teacherList && teacherList.length > 0) {
        const teacherIds = teacherList.map(t => t.id);
        
        const [{ data: lessonNotes }, { data: lessonPlans }, { data: exams }] = await Promise.all([
          supabase.from('lesson_notes').select('created_by, is_published, title').in('created_by', teacherIds).eq('institution_id', institutionId).eq('is_published', true),
          supabase.from('lesson_notes').select('created_by, is_published, title').in('created_by', teacherIds).eq('institution_id', institutionId).eq('is_published', true),
          supabase.from('exams').select('created_by').in('created_by', teacherIds).eq('institution_id', institutionId).not('published_at', 'is', null)
        ]);
  
        // Separate lesson notes and lesson plans by title
        const lessonNotesList = lessonNotes?.filter((item: any) => {
          if (!item.title) return false;
          const title = item.title.toLowerCase();
          return title.startsWith('lesson note:') || 
                 (title.includes('lesson note') && !title.includes('lesson plan'));
        }) || [];
        
        const lessonPlansList = lessonPlans?.filter((item: any) => {
          if (!item.title) return false;
          const title = item.title.toLowerCase();
          return title.startsWith('lesson plan:') || 
                 title.includes('lesson plan');
        }) || [];
  
        const lnCounts: Record<string, number> = {};
        const lpCounts: Record<string, number> = {};
        const eCounts: Record<string, number> = {};
  
        lessonNotesList.forEach((ln: any) => { 
          lnCounts[ln.created_by] = (lnCounts[ln.created_by] || 0) + 1; 
        });
        lessonPlansList.forEach((lp: any) => { 
          lpCounts[lp.created_by] = (lpCounts[lp.created_by] || 0) + 1; 
        });
        exams?.forEach((e: any) => { 
          eCounts[e.created_by] = (eCounts[e.created_by] || 0) + 1; 
        });
  
        completeTeachers = teacherList.filter((teacher: any) => {
          const total = (lnCounts[teacher.id] || 0) + (lpCounts[teacher.id] || 0) + (eCounts[teacher.id] || 0);
          return total >= 3;
        }).length;
      }
  
      // Get credit balance
      let balance = 0;
      if (user?.id) {
        const { data: creditData } = await supabase
          .from('credits')
          .select('balance')
          .eq('user_id', user.id)
          .single();
        balance = creditData?.balance || 0;
      }
  
      setStats(prev => ({
        ...prev,
        totalTeachers: teacherData?.length || 0,
        activeTeachers: teacherData?.filter((t: { is_active: boolean }) => t.is_active).length || 0,
        totalStudents: studentData?.length || 0,
        activeStudents: studentData?.filter((s: { is_active: boolean }) => s.is_active).length || 0,
        totalClasses: totalClasses,
        totalSubjects: totalSubjects,
        totalDepartments: totalDepartments,
        totalCourses: totalCourses,
        pendingInvitations: pendingInvites,
        creditBalance: balance,
        teachersWithCompleteSubmissions: completeTeachers,
      }));
  
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  }, [institutionId, user?.id]);
  
  // ============================================
  // EFFECTS
  // ============================================
  
  useEffect(() => {
    if (dataLoadedRef.current) return;
    dataLoadedRef.current = true;
    const initialize = async () => {
      setLoading(true);
      await loadUserProfile();
      setLoading(false);
      setIsInitialized(true);
    };
    initialize();
  }, []); // Empty dependency array - only runs once
  
  useEffect(() => {
    if (!institutionId || !isInitialized) return;
    
    const loadAllData = async () => {
      setLoading(true);
      try {
        // Load all data in parallel
        await Promise.all([
          loadAcademicSessions(),
          loadClasses(),
          loadDepartments(),
          loadLevels(),
          loadCourses(),
          loadStudents(),
          loadTeachers(),
          loadSubjects(),
          loadTeacherSubjects(),
          loadTeacherCourses(),
          loadInviteLinks(),
          loadCredits(),
          loadTeacherSubmissions(),
        ]);
        // Load stats after all data is loaded
        await loadStats();
      } catch (error) {
        console.error('Error loading data:', error);
      } finally {
        setLoading(false);
      }
    };
    
    loadAllData();
  }, [institutionId, isInitialized]);
  
  // Reload stats when any of these dependencies change
  useEffect(() => {
    if (isInitialized && institutionId) {
      loadStats();
    }
  }, [institutionId, isInitialized, inviteLinks, classes, subjects, departments, courses, creditBalance]);
  
  // Reload teacher data when session changes
  useEffect(() => {
    if (isInitialized && selectedSessionId) {
      loadTeacherSubjects();
      loadTeacherCourses();
      loadTeacherSubmissions();
    }
  }, [selectedSessionId, isInitialized]);
  
  // Filter students when filters change
  useEffect(() => {
    applyFilters();
  }, [students, searchTerm, selectedClassFilter, selectedDepartmentFilter, selectedLevelFilter]);

  // ============================================
  // FILTERS
  // ============================================

  const applyFilters = useCallback(() => {
    let filtered = students.filter(s => s.is_active);
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(s => 
        s.first_name.toLowerCase().includes(term) ||
        s.last_name.toLowerCase().includes(term) ||
        s.student_id.toLowerCase().includes(term) ||
        (s.admission_number && s.admission_number.toLowerCase().includes(term)) ||
        (s.matric_number && s.matric_number.toLowerCase().includes(term))
      );
    }
    if (isSecondary && selectedClassFilter !== 'all') {
      filtered = filtered.filter(s => s.class_id === selectedClassFilter);
    }
    if (isUniversity) {
      if (selectedDepartmentFilter !== 'all') {
        filtered = filtered.filter(s => s.department_id === selectedDepartmentFilter);
      }
      if (selectedLevelFilter !== 'all') {
        filtered = filtered.filter(s => s.level_id === selectedLevelFilter);
      }
    }
    setFilteredStudents(filtered);
  }, [students, searchTerm, selectedClassFilter, selectedDepartmentFilter, selectedLevelFilter, isSecondary, isUniversity]);

  // ============================================
  // HELPERS
  // ============================================

  const showMessage = (type: 'success' | 'error' | 'info' | 'warning', text: string, link?: string, linkLabel?: string) => {
    setMessage({ type, text, link, linkLabel });
    const duration = link ? 60000 : 30000;
    setTimeout(() => setMessage(null), duration);
  };

  const formatDate = (date: string | null | undefined) => {
    if (!date) return 'Never';
    return new Date(date).toLocaleDateString('en-NG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active': return 'badge-success';
      case 'inactive': return 'badge-warning';
      case 'expired': return 'badge-danger';
      case 'pending': return 'badge-info';
      case 'suspended': return 'badge-danger';
      default: return 'badge-secondary';
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    showMessage('success', '✅ Copied to clipboard!');
  };

  // ============================================
  // GENERATE LOGIN SHEET
  // ============================================

  const generateLoginSheet = async () => {
    if (!loginSheetClassId) {
      showMessage('error', 'Please select a class');
      return;
    }
    setFormLoading(true);
    try {
      const { data: studentData, error } = await supabase
        .from('students')
        .select(`id, student_id, first_name, last_name, email, temp_password, profiles!left(email)`)
        .eq('class_id', loginSheetClassId)
        .eq('is_active', true);
      if (error) throw error;
      if (!studentData || studentData.length === 0) {
        showMessage('error', 'No students found in this class');
        setFormLoading(false);
        return;
      }
      const studentsWithCredentials = studentData.map((s: any) => ({
        student_id: s.student_id,
        first_name: s.first_name || '',
        last_name: s.last_name || '',
        email: s.email || s.profiles?.email || 'No email',
        password: s.temp_password || 'N/A',
      }));
      setLoginSheetStudents(studentsWithCredentials);
      setShowLoginSheetModal(true);
    } catch (error: any) {
      console.error('Error generating login sheet:', error);
      showMessage('error', error.message || 'Failed to generate login sheet');
    } finally {
      setFormLoading(false);
    }
  };

  // ============================================
  // DOWNLOAD LOGIN SHEET AS PDF
  // ============================================
  
  const downloadLoginSheetPDF = () => {
    if (!loginSheetStudents.length) {
      showMessage('error', 'No students to export');
      return;
    }

    const institutionName = institution?.name || 'Institution';
    const className = classes.find(c => c.id === loginSheetClassId)?.name || 'N/A';
    const currentDate = new Date().toLocaleDateString('en-NG', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Login Sheet - ${className}</title>
          <style>
            body {
              font-family: 'Times New Roman', Times, serif;
              padding: 40px;
              max-width: 900px;
              margin: 0 auto;
              color: #1a2332;
            }
            .header {
              text-align: center;
              border-bottom: 3px solid #0284c7;
              padding-bottom: 20px;
              margin-bottom: 25px;
            }
            .header h1 {
              color: #082f49;
              margin: 0;
              font-size: 28px;
              font-weight: bold;
            }
            .header .subtitle {
              color: #475569;
              margin: 4px 0 0;
              font-size: 16px;
            }
            .header .meta {
              color: #6b7a8f;
              font-size: 14px;
              margin-top: 8px;
            }
            .login-sheet-table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 15px;
              font-size: 12px;
            }
            .login-sheet-table th {
              background: #0284c7;
              color: white;
              padding: 10px 12px;
              text-align: left;
              font-weight: 600;
            }
            .login-sheet-table td {
              padding: 8px 12px;
              border-bottom: 1px solid #e5e7eb;
            }
            .login-sheet-table tr:nth-child(even) {
              background: #f8fcff;
            }
            .login-sheet-table .password-cell {
              font-family: monospace;
              font-weight: bold;
              color: #92400e;
              background: #fef3c7;
              padding: 2px 8px;
              border-radius: 4px;
            }
            .footer {
              text-align: center;
              margin-top: 30px;
              padding-top: 20px;
              border-top: 2px solid #e5e7eb;
              font-size: 12px;
              color: #94a3b8;
            }
            .footer .note {
              color: #475569;
              font-size: 13px;
            }
            .no-print {
              text-align: center;
              margin-bottom: 20px;
              padding: 12px;
              background: #f1f5f9;
              border-radius: 8px;
            }
            .no-print button {
              padding: 10px 24px;
              background: #0284c7;
              color: white;
              border: none;
              border-radius: 6px;
              cursor: pointer;
              font-size: 14px;
              margin: 0 8px;
            }
            .no-print button:hover {
              background: #0369a1;
            }
            @media print {
              body { padding: 20px; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="no-print">
            <p style="font-size:14px; color:#475569;">💡 Use Ctrl+P (or Cmd+P) to save as PDF</p>
            <button onclick="window.print()">🖨️ Print / Save as PDF</button>
            <button onclick="window.close()">✕ Close</button>
          </div>

          <div class="header">
            <h1>${institutionName}</h1>
            <p class="subtitle">Student Login Credentials</p>
            <p class="meta">Class: <strong>${className}</strong> | Generated: ${currentDate}</p>
          </div>

          <table class="login-sheet-table">
            <thead>
              <tr>
                <th style="width:40px;">#</th>
                <th style="text-align:left;">Student ID</th>
                <th style="text-align:left;">Name</th>
                <th style="text-align:left;">Email</th>
                <th style="text-align:left;">Password</th>
              </tr>
            </thead>
            <tbody>
              ${loginSheetStudents.map((student, index) => `
                <tr>
                  <td>${index + 1}</td>
                  <td><strong>${student.student_id}</strong></td>
                  <td>${student.first_name} ${student.last_name}</td>
                  <td>${student.email}</td>
                  <td><span class="password-cell">${student.password}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div style="margin-top: 20px; padding: 12px 16px; background: #f8fcff; border-radius: 8px; border-left: 4px solid #0284c7;">
            <p style="margin: 4px 0; font-size: 13px; color: #475569;">
              📌 Students use their <strong>Email</strong> and <strong>Password</strong> to login.
            </p>
            <p style="margin: 4px 0; font-size: 13px; color: #475569;">
              🔒 Passwords can be reset by the admin if needed.
            </p>
            <p style="margin: 4px 0; font-size: 13px; color: #475569;">
              💡 Students can login at: <strong>${window.location.origin}/login</strong>
            </p>
          </div>

          <div class="footer">
            <p class="note">Generated by JUST CBT AI - ${new Date().toLocaleString()}</p>
            <p style="margin-top:4px; font-size:11px; color:#cbd5e1;">This document contains sensitive login credentials. Please distribute securely.</p>
          </div>
        </body>
      </html>
    `;

    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
      showMessage('error', 'Please allow popups to download PDF');
      return;
    }

    win.document.write(htmlContent);
    win.document.close();

    setTimeout(() => {
      win.print();
    }, 500);
  };

  // ============================================
  // STUDENT CREDENTIALS FUNCTIONS
  // ============================================

  const handleResetStudentPassword = async (studentId: string) => {
    if (!confirm('Are you sure you want to reset this student\'s password? They will need to use the new password to login.')) {
      return;
    }
    setFormLoading(true);
    try {
      const { data: student, error: studentError } = await supabase
        .from('students')
        .select('profile_id, first_name, last_name, student_id, email')
        .eq('id', studentId)
        .single();
      if (studentError) throw studentError;
      if (!student?.profile_id) {
        throw new Error('Student has no auth account. Please re-add the student.');
      }
      const newPassword = generateSecurePassword();
      const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(
        student.profile_id,
        { password: newPassword }
      );
      if (authError) {
        console.warn('Auth update error:', authError);
      }
      const { error: updateError } = await supabase
        .from('students')
        .update({ temp_password: newPassword })
        .eq('id', studentId);
      if (updateError) throw updateError;
      showMessage('success', `✅ Password reset for ${student.first_name} ${student.last_name}! New password: ${newPassword}`);
      await navigator.clipboard.writeText(newPassword);
      showMessage('info', '📋 New password copied to clipboard!');
      await loadStudents();
    } catch (error: any) {
      console.error('Error resetting password:', error);
      showMessage('error', `Failed to reset password: ${error.message}`);
    } finally {
      setFormLoading(false);
    }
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
      const assignments = [];
      for (const subjectId of bulkSubjectIds) {
        for (const classId of bulkClassIds) {
          assignments.push({
            teacher_id: bulkTeacherId,
            subject_id: subjectId,
            class_id: classId,
            academic_session_id: selectedSessionId,
          });
        }
      }
      const { error } = await supabase.from('teacher_subjects').insert(assignments);
      if (error) throw error;
      showMessage('success', `✅ Teacher assigned to ${bulkSubjectIds.length} subjects and ${bulkClassIds.length} classes successfully!`);
      setShowBulkAssignmentModal(false);
      setBulkTeacherId('');
      setBulkSubjectIds([]);
      setBulkClassIds([]);
      await loadTeacherSubjects();
      await loadStats();
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to assign teacher');
    } finally {
      setFormLoading(false);
    }
  };

  // ============================================
  // CSV IMPORT WITH SECURE PASSWORD GENERATION
  // ============================================
  
  const handleCSVImport = async () => {
    if (!csvFile) {
      showMessage('error', 'Please select a CSV file');
      return;
    }
  
    setFormLoading(true);
  
    try {
      const text = await csvFile.text();
      const lines = text.split('\n');
      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      
      const studentsData: any[] = [];
      let successCount = 0;
      let failCount = 0;
      const errors: string[] = [];
  
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const values = lines[i].split(',').map(v => v.trim());
        const student: any = {};
        headers.forEach((h, idx) => {
          student[h] = values[idx] || '';
        });
        studentsData.push(student);
      }
  
      if (studentsData.length === 0) {
        throw new Error('No valid student data found in CSV');
      }
  
      let institutionAbbr = 'SCH';
      const { data: instData } = await supabase
        .from('institutions')
        .select('abbreviation')
        .eq('id', institutionId)
        .single();
      if (instData?.abbreviation) {
        institutionAbbr = instData.abbreviation;
      }
  
      const { data: existingStudents } = await supabase
        .from('students')
        .select('id')
        .eq('institution_id', institutionId)
        .eq('student_type', isSecondary ? 'secondary' : 'university');
      
      let studentCount = existingStudents?.length || 0;
  
      for (const s of studentsData) {
        try {
          if (!s.first_name || !s.last_name) {
            failCount++;
            errors.push(`Missing first_name or last_name for row: ${JSON.stringify(s)}`);
            continue;
          }
  
          let classObj = null;
          if (isSecondary) {
            classObj = classes.find(c => c.name === s.class || c.name === s.class_name);
            if (!classObj) {
              failCount++;
              errors.push(`Class not found for ${s.first_name} ${s.last_name}: "${s.class || s.class_name}"`);
              continue;
            }
          }
  
          const classCode = classObj?.code || classObj?.name?.replace(/\s/g, '') || 'CLS';
          const number = String(studentCount + 1).padStart(4, '0');
          const studentId = `${institutionAbbr}-${classCode}-${number}`;
          
          const password = generateSecurePassword();
          
          const random = Math.floor(1000 + Math.random() * 9000);
          const email = `${s.first_name.toLowerCase()}.${s.last_name.toLowerCase()}.${random}@justcbt.com`;
  
          const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
            email: email,
            password: password,
            email_confirm: true,
            user_metadata: {
              first_name: s.first_name,
              last_name: s.last_name,
              role: 'student',
              student_id: studentId,
            },
          });
  
          let userId: string;
  
          if (authError) {
            console.log('🔄 Admin API failed, trying regular signup for:', email);
            const { data: fallbackData, error: fallbackError } = await supabase.auth.signUp({
              email: email,
              password: password,
              options: {
                data: {
                  first_name: s.first_name,
                  last_name: s.last_name,
                  role: 'student',
                  student_id: studentId,
                },
              },
            });
  
            if (fallbackError) {
              failCount++;
              errors.push(`Auth failed for ${s.first_name} ${s.last_name}: ${fallbackError.message}`);
              continue;
            }
  
            if (!fallbackData?.user?.id) {
              failCount++;
              errors.push(`No user returned for ${s.first_name} ${s.last_name}`);
              continue;
            }
  
            userId = fallbackData.user.id;
          } else {
            if (!authData?.user?.id) {
              failCount++;
              errors.push(`No user returned for ${s.first_name} ${s.last_name}`);
              continue;
            }
            userId = authData.user.id;
          }
  
          const { data: existingProfile } = await supabase
            .from('profiles')
            .select('id')
            .eq('id', userId)
            .maybeSingle();
  
          if (!existingProfile) {
            const { error: profileError } = await supabase
              .from('profiles')
              .insert({
                id: userId,
                institution_id: institutionId,
                role: 'student',
                first_name: s.first_name,
                last_name: s.last_name,
                email: email,
                is_active: true,
              });
  
            if (profileError) {
              failCount++;
              errors.push(`Profile creation failed for ${s.first_name} ${s.last_name}: ${profileError.message}`);
              continue;
            }
          }
  
          const studentData: any = {
            profile_id: userId,
            institution_id: institutionId,
            student_id: studentId,
            first_name: s.first_name,
            last_name: s.last_name,
            email: email,
            temp_password: password,
            gender: s.gender || 'Male',
            is_active: true,
            student_type: isSecondary ? 'secondary' : 'university',
          };
  
          if (isSecondary && classObj) {
            studentData.class_id = classObj.id;
            if (s.admission_number) studentData.admission_number = s.admission_number;
          } else {
            const dept = departments.find(d => d.name === s.department);
            const level = levels.find(l => l.name === s.level);
            if (dept) studentData.department_id = dept.id;
            if (level) studentData.level_id = level.id;
            if (s.matric_number) studentData.matric_number = s.matric_number;
          }
  
          const { error: studentError } = await supabase.from('students').insert(studentData);
          if (studentError) {
            failCount++;
            errors.push(`Student creation failed for ${s.first_name} ${s.last_name}: ${studentError.message}`);
            continue;
          }
  
          successCount++;
          studentCount++;
  
        } catch (err: any) {
          failCount++;
          errors.push(`Error for ${s.first_name || 'Unknown'}: ${err.message}`);
        }
      }
  
      let message = `✅ Imported ${successCount} students successfully`;
      if (failCount > 0) {
        message += `, ${failCount} failed`;
        console.error('Import errors:', errors.join('\n'));
        const errorPreview = errors.slice(0, 5).join('; ');
        if (errors.length > 5) {
          showMessage('warning', `${message}. Errors: ${errorPreview}... (${errors.length - 5} more)`);
        } else {
          showMessage('warning', `${message}. Errors: ${errorPreview}`);
        }
      } else {
        showMessage('success', message);
      }
  
      setShowCSVImportModal(false);
      setCsvFile(null);
      setCsvPreview([]);
      await loadStudents();
      await loadStats();
  
    } catch (error: any) {
      console.error('Error importing CSV:', error);
      showMessage('error', error.message || 'Failed to import CSV');
    } finally {
      setFormLoading(false);
    }
  };

  // ============================================
  // TEACHER ASSIGNMENT (Secondary) - Single
  // ============================================

  const handleAssignTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      const { error } = await supabase
        .from('teacher_subjects')
        .insert({
          teacher_id: assignmentTeacherId,
          subject_id: assignmentSubjectId,
          class_id: assignmentClassId,
          academic_session_id: selectedSessionId,
        });
      if (error) throw error;
      setAssignmentTeacherId('');
      setAssignmentSubjectId('');
      setAssignmentClassId('');
      setShowAssignmentModal(false);
      showMessage('success', '✅ Teacher assigned successfully');
      await loadTeacherSubjects();
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to assign teacher');
    } finally {
      setFormLoading(false);
    }
  };

  // ============================================
  // COURSE ASSIGNMENT (University)
  // ============================================

  const handleAssignCourseTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      const { error } = await supabase
        .from('teacher_courses')
        .insert({
          teacher_id: courseAssignmentTeacherId,
          course_id: courseAssignmentCourseId,
          academic_session_id: selectedSessionId,
        });
      if (error) throw error;
      setCourseAssignmentTeacherId('');
      setCourseAssignmentCourseId('');
      setShowCourseAssignmentModal(false);
      showMessage('success', '✅ Lecturer assigned to course successfully');
      await loadTeacherCourses();
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to assign lecturer');
    } finally {
      setFormLoading(false);
    }
  };

  // ============================================
  // STUDENT VERIFICATION (University)
  // ============================================

  const handleVerifyStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      const { data, error } = await supabase
        .from('students')
        .update({ is_active: true })
        .eq('matric_number', verificationMatric)
        .eq('email', verificationEmail)
        .select()
        .single();
      if (error) {
        console.error('Verification error:', error);
        throw new Error('Student not found. Please check matric number and email.');
      }
      if (!data) {
        throw new Error('Student not found. Please check matric number and email.');
      }
      showMessage('success', `✅ Student verified successfully!`);
      setVerificationEmail('');
      setVerificationMatric('');
      setShowStudentVerificationModal(false);
      await loadStudents();
      await loadStats();
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to verify student');
    } finally {
      setFormLoading(false);
    }
  };

  // ============================================
  // INVITATION MANAGEMENT
  // ============================================

  const handleGenerateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      const inviteCode = generateInviteCode();
      const fullLink = `${window.location.origin}/accept-invitation?token=${inviteCode}`;
      const { data, error } = await supabase
        .from('invite_links')
        .insert({
          institution_id: institutionId,
          invite_code: inviteCode,
          full_link: fullLink,
          created_by: user?.id,
          expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          status: 'active',
          role: inviteRole,
        })
        .select()
        .single();
      if (error) throw error;
      showMessage('success', `✅ Invitation generated successfully!`, fullLink, '📋 Copy invitation link');
      setInviteEmail('');
      setShowInviteModal(false);
      await loadInviteLinks();
      await loadStats();
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to generate invitation');
    } finally {
      setFormLoading(false);
    }
  };

  // ============================================
  // SET CURRENT SESSION
  // ============================================

  const handleSetCurrentSession = async (sessionId: string) => {
    try {
      await supabase
        .from('academic_sessions')
        .update({ is_current: false })
        .eq('institution_id', institutionId);
      await supabase
        .from('academic_sessions')
        .update({ is_current: true })
        .eq('id', sessionId);
      showMessage('success', '✅ Current session updated');
      await loadAcademicSessions();
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to update session');
    }
  };

  // ============================================
  // GENERATE INVITE CODE
  // ============================================

  const generateInviteCode = (): string => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  // ============================================
  // RENDER HELPERS
  // ============================================

  const getAvailableClasses = () => classes.map(c => ({ id: c.id, name: c.name }));
  const getAvailableTeachers = () => teachers.filter(t => t.is_active).map(t => ({ id: t.id, name: `${t.first_name} ${t.last_name}` }));
  const getAvailableSubjects = () => subjects.map(s => ({ id: s.id, name: s.name }));
  const getAvailableDepartments = () => departments.map(d => ({ id: d.id, name: d.name }));
  const getAvailableLevels = () => levels.map(l => ({ id: l.id, name: l.name }));
  const getAvailableCourses = () => courses.map(c => ({ id: c.id, name: `${c.code} - ${c.title}` }));

  // ============================================
  // RENDER
  // ============================================

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div className="institution-admin-dashboard">
      <div className="dashboard-container">
        {/* HEADER */}
        <div className="dashboard-header">
          <div className="dashboard-header-left">
            {logoPreview ? (
              <img src={logoPreview} alt="School Logo" className="school-logo-header" />
            ) : schoolSettings?.logo_url ? (
              <img src={schoolSettings.logo_url || ''} alt="School Logo" className="school-logo-header" />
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
          <div className="user-info">
            <span className="user-name">👤 {user?.user_metadata?.first_name || user?.email}</span>
            <span className="role-badge">Institution Admin</span>
            <button onClick={signOut} className="logout-btn">🚪 Logout</button>
          </div>
        </div>

        {/* MESSAGE */}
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

        {/* STATS */}
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon">👩‍🏫</div>
            <div className="stat-value">{stats.totalTeachers}</div>
            <div className="stat-label">Total {isSecondary ? 'Teachers' : 'Lecturers'}</div>
            <div className="stat-sub">Active: {stats.activeTeachers}</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">🎓</div>
            <div className="stat-value">{stats.totalStudents}</div>
            <div className="stat-label">Total Students</div>
            <div className="stat-sub">Active: {stats.activeStudents}</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">📚</div>
            <div className="stat-value">{stats.totalClasses || stats.totalDepartments}</div>
            <div className="stat-label">{isSecondary ? 'Classes' : 'Departments'}</div>
            <div className="stat-sub">{isSecondary ? 'This session' : 'Faculties'}</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">📖</div>
            <div className="stat-value">{stats.totalSubjects || stats.totalCourses}</div>
            <div className="stat-label">{isSecondary ? 'Subjects' : 'Courses'}</div>
            <div className="stat-sub">{isSecondary ? 'Offered' : 'Available'}</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">📨</div>
            <div className="stat-value">{stats.pendingInvitations}</div>
            <div className="stat-label">Pending Invitations</div>
            <div className="stat-sub">Awaiting response</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">📊</div>
            <div className="stat-value">{stats.teachersWithCompleteSubmissions}</div>
            <div className="stat-label">Teachers with Complete Submissions</div>
            <div className="stat-sub">All materials published</div>
          </div>
        </div>

        {/* TAB NAVIGATION */}
        <div className="tab-navigation">
          <button className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`} onClick={() => setActiveTab('overview')}>📊 Overview</button>
          <button className={`tab-btn ${activeTab === 'academic' ? 'active' : ''}`} onClick={() => setActiveTab('academic')}>📅 Academic</button>
          {isSecondary ? (
            <button className={`tab-btn ${activeTab === 'classes' ? 'active' : ''}`} onClick={() => setActiveTab('classes')}>📚 Classes</button>
          ) : (
            <>
              <button className={`tab-btn ${activeTab === 'departments' ? 'active' : ''}`} onClick={() => setActiveTab('departments')}>🏛️ Departments</button>
              <button className={`tab-btn ${activeTab === 'levels' ? 'active' : ''}`} onClick={() => setActiveTab('levels')}>📊 Levels</button>
              <button className={`tab-btn ${activeTab === 'courses' ? 'active' : ''}`} onClick={() => setActiveTab('courses')}>📖 Courses</button>
            </>
          )}
          <button className={`tab-btn ${activeTab === 'students' ? 'active' : ''}`} onClick={() => setActiveTab('students')}>🎓 Students</button>
          <button className={`tab-btn ${activeTab === 'teachers' ? 'active' : ''}`} onClick={() => setActiveTab('teachers')}>
            {isSecondary ? '👩‍🏫 Teachers' : '👨‍🏫 Lecturers'}
          </button>
          {isSecondary && (
            <button className={`tab-btn ${activeTab === 'subjects' ? 'active' : ''}`} onClick={() => setActiveTab('subjects')}>📖 Subjects</button>
          )}
          <button className={`tab-btn ${activeTab === 'invitations' ? 'active' : ''}`} onClick={() => setActiveTab('invitations')}>📨 Invitations</button>
          <button className={`tab-btn ${activeTab === 'credits' ? 'active' : ''}`} onClick={() => setActiveTab('credits')}>💰 Credits</button>
          <button className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`} onClick={() => setActiveTab('settings')}>⚙️ Settings</button>
          <button className={`tab-btn ${activeTab === 'credentials' ? 'active' : ''}`} onClick={() => setActiveTab('credentials')}>🔑 Credentials</button>
          <button className={`tab-btn ${activeTab === 'result-templates' ? 'active' : ''}`} onClick={() => setActiveTab('result-templates')}>📋 Result Templates</button>
          <button className={`tab-btn ${activeTab === 'result-view' ? 'active' : ''}`} onClick={() => setActiveTab('result-view')}>📊 Compile Results</button>
          <button className={`tab-btn ${activeTab === 'submissions' ? 'active' : ''}`} onClick={() => setActiveTab('submissions')}>📤 Submissions</button>
          <button className={`tab-btn ${activeTab === 'parents' ? 'active' : ''}`} onClick={() => setActiveTab('parents')}>👪 Parents</button>
        </div>

        {/* PARENTS TAB */}
        {activeTab === 'parents' && (
          <div className="dashboard-section full-width">
            <ParentManagement 
              institutionId={institutionId}
              classes={classes}
              students={students}
            />
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="dashboard-section">
            <h2>📊 Institution Overview</h2>
            <div className="overview-grid">
              <div className="info-card">
                <h4>🏛️ Institution Details</h4>
                <p><strong>Name:</strong> {institution?.name}</p>
                <p><strong>Type:</strong> {isSecondary ? '🏫 Secondary School' : '🎓 University'}</p>
                <p><strong>Abbreviation:</strong> {institution?.abbreviation || 'Not set'}</p>
                <p><strong>Status:</strong> <span className={`badge ${getStatusBadge(institution?.subscription_status || '')}`}>
                  {institution?.subscription_status || 'Inactive'}
                </span></p>
                <p><strong>Plan:</strong> {institution?.subscription_plan || 'Not set'}</p>
                <p><strong>Expires:</strong> {formatDate(institution?.subscription_expires_at)}</p>
              </div>
              <div className="info-card">
                <h4>📈 Quick Actions</h4>
                <button className="btn-primary" onClick={() => navigateToForm('session')}>📅 Create Session</button>
                {isSecondary ? (
                  <button className="btn-primary" onClick={() => navigateToForm('class')}>📚 Create Class</button>
                ) : (
                  <button className="btn-primary" onClick={() => navigateToForm('department')}>🏛️ Create Department</button>
                )}
                <button className="btn-primary" onClick={() => navigateToForm('student')}>🎓 Add Student</button>
                <button className="btn-primary" onClick={() => navigateToForm('teacher')}>
                  {isSecondary ? '👩‍🏫 Add Teacher' : '👨‍🏫 Add Lecturer'}
                </button>
                <button className="btn-secondary" onClick={() => { setActiveTab('students'); setShowCSVImportModal(true); }}>📥 Import Students (CSV)</button>
                {isSecondary && (
                  <button className="btn-secondary" onClick={() => setShowBulkAssignmentModal(true)}>
                    📋 Bulk Assign Teacher
                  </button>
                )}
                <button className="btn-secondary" onClick={() => setActiveTab('result-templates')}>
                  📋 Result Templates
                </button>
                <button className="btn-secondary" onClick={() => setActiveTab('submissions')}>
                  📤 View Teacher Submissions
                </button>
              </div>
            </div>
            {academicSessions.length > 0 && (
              <div className="current-session-info">
                <h4>📅 Current Academic Session</h4>
                {academicSessions.filter(s => s.is_current).map(s => (
                  <div key={s.id} className="session-badge">
                    <strong>{s.name}</strong>
                    {s.start_date && <span> | Start: {formatDate(s.start_date)}</span>}
                    {s.end_date && <span> | End: {formatDate(s.end_date)}</span>}
                  </div>
                ))}
                {academicSessions.filter(s => s.is_current).length === 0 && (
                  <p className="text-muted">No current session set. Please create one.</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* ACADEMIC SESSIONS TAB */}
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
                        <td>{!session.is_current && <button className="action-btn" onClick={() => handleSetCurrentSession(session.id)}>Set Current</button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* CLASSES TAB (Secondary) */}
        {activeTab === 'classes' && isSecondary && (
          <div className="dashboard-section">
            <div className="section-header-actions">
              <h2>📚 Classes</h2>
              <div className="header-actions-group">
                <select className="filter-select" value={selectedSessionId} onChange={(e) => setSelectedSessionId(e.target.value)}>
                  <option value="">Select Session</option>
                  {academicSessions.map(s => <option key={s.id} value={s.id}>{s.name} {s.is_current ? '(Current)' : ''}</option>)}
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
                {classes.map((cls) => (
                  <div key={cls.id} className="class-card">
                    <div className="class-card-header"><h3>{cls.name}</h3><span className="class-code">{cls.code}</span></div>
                    <div className="class-card-body">
                      <p><strong>Category:</strong> {cls.category}</p>
                      <p><strong>Students:</strong> {cls.student_count || 0}</p>
                      <p><strong>Session:</strong> {cls.session_name}</p>
                    </div>
                    <div className="class-card-actions">
                      <button className="btn-sm btn-primary" onClick={() => { setLoginSheetClassId(cls.id); generateLoginSheet(); }}>📋 Login Sheet</button>
                      <button className="btn-sm btn-secondary" onClick={() => { setSelectedClassFilter(cls.id); setActiveTab('students'); }}>View Students</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* DEPARTMENTS TAB (University) */}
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

        {/* LEVELS TAB (University) */}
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

        {/* COURSES TAB (University) */}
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

        {/* STUDENTS TAB */}
        {activeTab === 'students' && (
          <div className="dashboard-section">
            <div className="section-header-actions">
              <h2>🎓 Students</h2>
              <div className="header-actions-group">
                <button className="btn-primary" onClick={() => navigateToForm('student')}>+ Add Student</button>
                <button className="btn-secondary" onClick={() => setShowCSVImportModal(true)}>📥 Import CSV</button>
                {isSecondary && <button className="btn-secondary" onClick={() => { if (selectedClassFilter === 'all') showMessage('info', 'Please select a class first to generate login sheet'); else { setLoginSheetClassId(selectedClassFilter); generateLoginSheet(); } }}>📋 Login Sheet</button>}
                {isUniversity && <button className="btn-secondary" onClick={() => setShowStudentVerificationModal(true)}>✅ Verify Student</button>}
              </div>
            </div>
            <div className="filter-bar">
              <input type="text" placeholder="🔍 Search students..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="search-input" />
              {isSecondary && (
                <select value={selectedClassFilter} onChange={(e) => setSelectedClassFilter(e.target.value)} className="filter-select">
                  <option value="all">All Classes</option>
                  {getAvailableClasses().map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              )}
              {isUniversity && (
                <>
                  <select value={selectedDepartmentFilter} onChange={(e) => setSelectedDepartmentFilter(e.target.value)} className="filter-select">
                    <option value="all">All Departments</option>
                    {getAvailableDepartments().map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                  <select value={selectedLevelFilter} onChange={(e) => setSelectedLevelFilter(e.target.value)} className="filter-select">
                    <option value="all">All Levels</option>
                    {getAvailableLevels().map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                </>
              )}
              <span className="student-count">{filteredStudents.length} students</span>
            </div>
            {filteredStudents.length === 0 ? (
              <div className="empty-state"><div className="empty-state-icon">🎓</div><p>No students found. Add your first student or import CSV above.</p></div>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead><tr><th>{isSecondary ? 'Student ID' : 'Matric Number'}</th><th>Name</th><th>{isSecondary ? 'Class' : 'Department'}</th>{isUniversity && <th>Level</th>}<th>Gender</th><th>Email</th><th>Status</th><th>Actions</th></tr></thead>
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
                          <button 
                            className="btn-sm btn-secondary" 
                            onClick={() => handleResetStudentPassword(student.id)}
                            title="Reset Password"
                            style={{ marginLeft: '4px' }}
                          >
                            🔑 Reset
                          </button>
                        </td>
                        <td><span className={`badge ${student.is_active ? 'badge-success' : 'badge-danger'}`}>{student.is_active ? 'Active' : 'Inactive'}</span></td>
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

        {/* TEACHERS TAB */}
        {activeTab === 'teachers' && (
          <div className="dashboard-section">
            <div className="section-header-actions">
              <h2>{isSecondary ? '👩‍🏫 Teachers' : '👨‍🏫 Lecturers'}</h2>
              <div className="header-actions-group">
                <button className="btn-primary" onClick={() => navigateToForm('teacher')}>+ Generate Invite</button>
                {isSecondary && <button className="btn-secondary" onClick={() => setShowAssignmentModal(true)}>📋 Assign Subject</button>}
                {isSecondary && <button className="btn-secondary" onClick={() => setShowBulkAssignmentModal(true)}>📋 Bulk Assign</button>}
                {isUniversity && <button className="btn-secondary" onClick={() => setShowCourseAssignmentModal(true)}>📋 Assign Course</button>}
              </div>
            </div>
            {teachers.length === 0 ? (
              <div className="empty-state"><div className="empty-state-icon">{isSecondary ? '👩‍🏫' : '👨‍🏫'}</div><p>No {isSecondary ? 'teachers' : 'lecturers'} yet. Generate an invitation link above.</p></div>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead><tr><th>Name</th><th>Email</th><th>Staff ID</th><th>Status</th><th>Assigned</th><th>Workload</th><th>Actions</th></tr></thead>
                  <tbody>
                    {teachers.map((teacher) => {
                      const assignments = isSecondary ? teacherSubjects.filter(ts => ts.teacher_id === teacher.id) : teacherCourses.filter(tc => tc.teacher_id === teacher.id);
                      // Calculate workload
                      const classIds = [...new Set(assignments.map(a => (a as TeacherSubject).class_id || '').filter(Boolean))];
                      const subjectCount = [...new Set(assignments.map(a => (a as TeacherSubject).subject_id || '').filter(Boolean))].length;
                      const studentCount = students.filter(s => classIds.includes(s.class_id || '')).length;
                      return (
                        <tr key={teacher.id}>
                          <td>{teacher.first_name} {teacher.last_name}</td>
                          <td>{teacher.email}</td>
                          <td>{teacher.staff_id || 'N/A'}</td>
                          <td><span className={`badge ${teacher.is_active ? 'badge-success' : 'badge-danger'}`}>{teacher.is_active ? 'Active' : 'Inactive'}</span></td>
                          <td>
                            {assignments.slice(0, 3).map(a => {
                              if (isSecondary) {
                                const ts = a as TeacherSubject;
                                return <span key={ts.id} className="assignment-tag">{ts.subject_name} ({ts.class_name})</span>;
                              } else {
                                const tc = a as TeacherCourse;
                                return <span key={tc.id} className="assignment-tag">{tc.course_code} - {tc.course_title}</span>;
                              }
                            })}
                            {assignments.length > 3 && <span className="assignment-tag">+{assignments.length - 3} more</span>}
                            {assignments.length === 0 && <span className="text-muted">No assignments</span>}
                          </td>
                          <td>
                            <span className="workload-badge">
                              {classIds.length} {isSecondary ? 'classes' : 'courses'} | {subjectCount} subjects | {studentCount} students
                            </span>
                          </td>
                          <td>
                            <button className="action-btn" title="Edit Teacher">✏️</button>
                            <button className="action-btn danger" title="Remove Teacher">🚫</button>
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

        {/* SUBJECTS TAB (Secondary) */}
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
                    <div className="subject-card-header"><h3>{subject.name}</h3><span className="subject-code">{subject.code}</span></div>
                    {subject.description && <p className="subject-description">{subject.description}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* INVITATIONS TAB */}
        {activeTab === 'invitations' && (
          <div className="dashboard-section">
            <div className="section-header-actions">
              <h2>📨 Invitations</h2>
              <button className="btn-primary" onClick={() => setShowInviteModal(true)}>+ Generate Invite</button>
            </div>
            <div className="invitation-info">
              <div className="info-card">
                <h4>💡 How to share invitations</h4>
                <p>Generate an invitation link below and share it with the {isSecondary ? 'teacher' : 'lecturer'} via WhatsApp, email, or any other channel.</p>
                <p className="text-muted">The link expires in 7 days and is one-time use only.</p>
              </div>
            </div>
            {inviteLinks.filter(invite => invite.role !== 'institution_admin').length === 0 ? (
              <div className="empty-state"><div className="empty-state-icon">📨</div><p>No teacher/lecturer invitations generated yet.</p></div>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead><tr><th>Invite Code</th><th>Role</th><th>Status</th><th>Expires</th><th>Used</th><th>Actions</th></tr></thead>
                  <tbody>
                    {inviteLinks.filter(invite => invite.role !== 'institution_admin').map((invite) => {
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
                            {isActive && <button className="action-btn" onClick={() => copyToClipboard(link)} title="Copy Link">📋</button>}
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

        {/* CREDITS TAB */}
        {activeTab === 'credits' && (
          <div className="dashboard-section">
            <h2>💰 Credit Management</h2>
            <div className="credits-grid">
              <div className="info-card">
                <h4>💳 Credit Balance</h4>
                <div className="credit-balance-display"><span className="credit-amount">{creditBalance?.balance || 0}</span><span className="credit-label">Available Credits</span></div>
                <div className="credit-details">
                  <p><strong>Lifetime Earned:</strong> {creditBalance?.lifetime_earned || 0}</p>
                  <p><strong>Lifetime Used:</strong> {creditBalance?.lifetime_used || 0}</p>
                </div>
                <button className="btn-primary">🔄 Purchase More Credits</button>
              </div>
              <div className="info-card">
                <h4>📊 Credit Usage</h4>
                <div className="credit-usage-info">
                  <p><strong>10 MCQs</strong> = 1 Credit</p>
                  <p><strong>5 Theory Questions</strong> = 1 Credit</p>
                  <p><strong>Lesson Note</strong> = 1 Credit</p>
                  <p><strong>Lesson Plan</strong> = 1 Credit</p>
                  <p><strong>Export PDF</strong> = 0.5 Credit</p>
                </div>
              </div>
              <div className="info-card">
                <h4>📋 Recent Transactions</h4>
                {creditTransactions.length === 0 ? <p className="text-muted">No transactions yet.</p> : (
                  <div className="transaction-list">
                    {creditTransactions.slice(0, 10).map((tx) => (
                      <div key={tx.id} className="transaction-item">
                        <span className="tx-description">{tx.description}</span>
                        <span className={`tx-amount ${tx.amount > 0 ? 'positive' : 'negative'}`}>{tx.amount > 0 ? '+' : ''}{tx.amount}</span>
                        <span className="tx-date">{formatDate(tx.created_at)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* SETTINGS TAB */}
        {activeTab === 'settings' && (
          <div className="dashboard-section">
            <h2>⚙️ Institution Settings</h2>
            
            <div className="settings-grid">
              {/* School Settings Card */}
              <div className="info-card settings-card">
                <h4>🏫 School Settings</h4>
                <form onSubmit={handleSaveSchoolSettings}>
                  {/* Logo Upload */}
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
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleLogoChange}
                            style={{ display: 'none' }}
                          />
                        </label>
                        <div className="logo-limits-info">
                          <small className="form-hint">Recommended: 200x200px PNG or JPG</small>
                          <small className="form-hint">Max size: 1MB | Max dimensions: 400x400px</small>
                        </div>
                        {logoFile && (
                          <div className="logo-file-info">
                            <span className="file-name">📎 {logoFile.name}</span>
                            <span className="file-size">{(logoFile.size / 1024).toFixed(1)} KB</span>
                            {logoFile.size > 500 * 1024 && (
                              <span className="file-size-warning">⚠️ Large file</span>
                            )}
                          </div>
                        )}
                        {logoError && (
                          <div className="logo-error">{logoError}</div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label>School Name *</label>
                      <input
                        type="text"
                        value={schoolSettings.school_name}
                        onChange={(e) => setSchoolSettings(prev => ({ ...prev, school_name: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>Motto / Tagline</label>
                      <input
                        type="text"
                        value={schoolSettings.motto}
                        onChange={(e) => setSchoolSettings(prev => ({ ...prev, motto: e.target.value }))}
                        placeholder="e.g., The Roots to Grow, The Wings to Fly"
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Address</label>
                    <input
                      type="text"
                      value={schoolSettings.address}
                      onChange={(e) => setSchoolSettings(prev => ({ ...prev, address: e.target.value }))}
                      placeholder="Full school address"
                    />
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label>Phone Number</label>
                      <input
                        type="tel"
                        value={schoolSettings.phone}
                        onChange={(e) => setSchoolSettings(prev => ({ ...prev, phone: e.target.value }))}
                        placeholder="e.g., 0810444168"
                      />
                    </div>
                    <div className="form-group">
                      <label>Email</label>
                      <input
                        type="email"
                        value={schoolSettings.email}
                        onChange={(e) => setSchoolSettings(prev => ({ ...prev, email: e.target.value }))}
                        placeholder="school@email.com"
                      />
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label>Website</label>
                      <input
                        type="url"
                        value={schoolSettings.website}
                        onChange={(e) => setSchoolSettings(prev => ({ ...prev, website: e.target.value }))}
                        placeholder="https://www.school.com"
                      />
                    </div>
                    <div className="form-group">
                      <label>Established Year</label>
                      <input
                        type="number"
                        value={schoolSettings.established_year || ''}
                        onChange={(e) => setSchoolSettings(prev => ({ ...prev, established_year: parseInt(e.target.value) || null }))}
                        placeholder="e.g., 1995"
                        min="1900"
                        max={new Date().getFullYear()}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Currency Symbol</label>
                    <input
                      type="text"
                      value={schoolSettings.currency}
                      onChange={(e) => setSchoolSettings(prev => ({ ...prev, currency: e.target.value }))}
                      placeholder="₦"
                      maxLength={3}
                    />
                    <small className="form-hint">Used for any financial displays</small>
                  </div>

                  <button type="submit" className="btn-primary" disabled={settingsLoading}>
                    {settingsLoading ? 'Saving...' : '💾 Save Settings'}
                  </button>
                </form>
              </div>

              {/* Institution Profile Card */}
              <div className="info-card settings-card">
                <h4>✏️ Institution Profile</h4>
                <form>
                  <div className="form-group">
                    <label>Institution Name</label>
                    <input type="text" defaultValue={institution?.name || ''} />
                  </div>
                  <div className="form-group">
                    <label>Abbreviation (for Student IDs)</label>
                    <input type="text" defaultValue={institution?.abbreviation || ''} />
                    <small className="form-hint">Used in student IDs: {institution?.abbreviation || 'SCH'}-CLASS-0001</small>
                  </div>
                  <div className="form-group">
                    <label>Institution Type</label>
                    <select defaultValue={institution?.type || 'secondary'}>
                      <option value="secondary">🏫 Secondary School</option>
                      <option value="university">🎓 University</option>
                      <option value="polytechnic">🏛️ Polytechnic</option>
                      <option value="college">📚 College</option>
                    </select>
                  </div>
                  <button className="btn-primary">Save Changes</button>
                </form>
              </div>

              {/* Subscription Card */}
              <div className="info-card settings-card">
                <h4>📊 Subscription</h4>
                <p><strong>Plan:</strong> {institution?.subscription_plan || 'Not set'}</p>
                <p><strong>Status:</strong> <span className={`badge ${getStatusBadge(institution?.subscription_status || '')}`}>{institution?.subscription_status || 'Inactive'}</span></p>
                <p><strong>Expires:</strong> {formatDate(institution?.subscription_expires_at)}</p>
                <p><strong>{isSecondary ? 'Teacher' : 'Lecturer'} Limit:</strong> {institution?.max_lecturers}</p>
                <p><strong>Student Limit:</strong> {institution?.max_students}</p>
                <button className="btn-secondary">Upgrade Plan</button>
              </div>
            </div>

            {/* Preview Section */}
            <div className="settings-preview">
              <h4>👁️ Live Preview</h4>
              <div className="preview-card">
                <div className="preview-header">
                  {logoPreview || schoolSettings?.logo_url ? (
                    <img 
                      src={logoPreview || schoolSettings?.logo_url || ''} 
                      alt="School Logo" 
                      className="preview-logo" 
                    />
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

        {/* CREDENTIALS TAB */}
        {activeTab === 'credentials' && (
          <div className="dashboard-section full-width">
            <StudentCredentials />
          </div>
        )}

        {/* RESULT TEMPLATES TAB */}
        {activeTab === 'result-templates' && (
          <div className="dashboard-section full-width">
            <div className="tab-header" style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center',
              marginBottom: '16px'
            }}>
              <h2 style={{ margin: 0 }}>📋 Result Templates</h2>
            </div>
            <ResultTemplateConfig />
          </div>
        )}

        {/* RESULT VIEW TAB - Now uses CompileResults */}
        {activeTab === 'result-view' && (
          <div className="dashboard-section full-width">
            <CompileResults />
          </div>
        )}

        {/* SUBMISSIONS TAB - Teacher Submissions Tracking with Workload */}
        {activeTab === 'submissions' && (
          <div className="dashboard-section">
            <div className="section-header-actions">
              <h2>📤 Teacher Submissions & Workload</h2>
              <div className="header-actions-group">
                <select className="filter-select" value={selectedSessionId} onChange={(e) => setSelectedSessionId(e.target.value)}>
                  {academicSessions.map(s => <option key={s.id} value={s.id}>{s.name} {s.is_current ? '(Current)' : ''}</option>)}
                </select>
                <button className="btn-refresh" onClick={loadTeacherSubmissions} disabled={submissionsLoading}>
                  🔄 Refresh
                </button>
              </div>
            </div>

            <div className="submissions-stats">
              <div className="stat-card mini">
                <span className="stat-value">{stats.lessonNotesPublished}</span>
                <span className="stat-label">📖 Lesson Notes Published</span>
              </div>
              <div className="stat-card mini">
                <span className="stat-value">{stats.lessonPlansPublished}</span>
                <span className="stat-label">📋 Lesson Plans Published</span>
              </div>
              <div className="stat-card mini">
                <span className="stat-value">{stats.examsPublished}</span>
                <span className="stat-label">📝 Exams Published</span>
              </div>
              <div className="stat-card mini">
                <span className="stat-value">{stats.teachersWithCompleteSubmissions}</span>
                <span className="stat-label">✅ Complete Submissions</span>
              </div>
            </div>

            {submissionsLoading ? (
              <div className="loading-spinner">
                <div className="spinner"></div>
                <p>Loading submissions...</p>
              </div>
            ) : teacherSubmissions.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">📤</div>
                <p>No teacher submissions found</p>
              </div>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Teacher</th>
                      <th>📖 Lesson Notes</th>
                      <th>📋 Lesson Plans</th>
                      <th>📝 Exams</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>📚 Workload</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teacherSubmissions.map((teacher) => (
                      <tr key={teacher.teacher_id}>
                        <td><strong>{teacher.teacher_name}</strong></td>
                        <td>{teacher.lesson_notes_published}</td>
                        <td>{teacher.lesson_plans_published}</td>
                        <td>{teacher.exams_published}</td>
                        <td>{teacher.total}</td>
                        <td>
                          <span className={`submission-status ${teacher.status}`}>
                            {teacher.status === 'complete' && '✅ Complete'}
                            {teacher.status === 'partial' && '⏳ Partial'}
                            {teacher.status === 'none' && '⭕ None'}
                          </span>
                        </td>
                        <td>
                          <span className="workload-badge">
                            {(teacher as any).workload ? 
                              `📚 ${(teacher as any).workload.classCount || 0} ${isSecondary ? 'classes' : 'courses'} | 🎓 ${(teacher as any).workload.subjectCount || 0} ${isSecondary ? 'Subjects' : 'Courses'} | 🎓 ${(teacher as any).workload.studentCount || 0} Students` 
                              : '📚 N/A'}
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

        {/* ============================================================ */}
        {/* MODALS - Remaining modals */}
        {/* ============================================================ */}

        {/* BULK ASSIGNMENT MODAL */}
        {showBulkAssignmentModal && isSecondary && (
          <div className="modal-overlay" onClick={() => setShowBulkAssignmentModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header"><h3>📋 Bulk Assign Teacher</h3><button className="modal-close" onClick={() => setShowBulkAssignmentModal(false)}>✕</button></div>
              <form onSubmit={handleBulkAssignTeacher}>
                <div className="form-group"><label>Select Teacher *</label><select value={bulkTeacherId} onChange={(e) => setBulkTeacherId(e.target.value)} required><option value="">Select a teacher</option>{getAvailableTeachers().map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
                <div className="form-group"><label>Select Subjects *</label><select multiple value={bulkSubjectIds} onChange={(e) => setBulkSubjectIds(Array.from(e.target.selectedOptions, option => option.value))} required style={{ height: '100px' }}>{getAvailableSubjects().map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select><small className="form-hint">Hold Ctrl/Cmd to select multiple</small></div>
                <div className="form-group"><label>Select Classes *</label><select multiple value={bulkClassIds} onChange={(e) => setBulkClassIds(Array.from(e.target.selectedOptions, option => option.value))} required style={{ height: '100px' }}>{getAvailableClasses().map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select><small className="form-hint">Hold Ctrl/Cmd to select multiple</small></div>
                <div className="form-group"><small className="form-hint">📅 Session: {academicSessions.find(s => s.id === selectedSessionId)?.name || 'Not selected'}</small></div>
                <div className="modal-footer"><button type="button" className="btn-secondary" onClick={() => setShowBulkAssignmentModal(false)}>Cancel</button><button type="submit" className="btn-primary" disabled={formLoading || !bulkTeacherId || bulkSubjectIds.length === 0 || bulkClassIds.length === 0}>{formLoading ? 'Assigning...' : 'Assign Teacher'}</button></div>
              </form>
            </div>
          </div>
        )}

        {/* COURSE ASSIGNMENT MODAL */}
        {showCourseAssignmentModal && isUniversity && (
          <div className="modal-overlay" onClick={() => setShowCourseAssignmentModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header"><h3>📋 Assign Lecturer to Course</h3><button className="modal-close" onClick={() => setShowCourseAssignmentModal(false)}>✕</button></div>
              <form onSubmit={handleAssignCourseTeacher}>
                <div className="form-group"><label>Lecturer *</label><select value={courseAssignmentTeacherId} onChange={(e) => setCourseAssignmentTeacherId(e.target.value)} required><option value="">Select Lecturer</option>{getAvailableTeachers().map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
                <div className="form-group"><label>Course *</label><select value={courseAssignmentCourseId} onChange={(e) => setCourseAssignmentCourseId(e.target.value)} required><option value="">Select Course</option>{getAvailableCourses().map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
                <div className="form-group"><small className="form-hint">📅 Session: {academicSessions.find(s => s.id === selectedSessionId)?.name || 'Not selected'}</small></div>
                <div className="modal-footer"><button type="button" className="btn-secondary" onClick={() => setShowCourseAssignmentModal(false)}>Cancel</button><button type="submit" className="btn-primary" disabled={formLoading}>{formLoading ? 'Assigning...' : 'Assign Lecturer'}</button></div>
              </form>
            </div>
          </div>
        )}

        {/* INVITE MODAL */}
        {showInviteModal && (
          <div className="modal-overlay" onClick={() => setShowInviteModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header"><h3>📨 Generate Invitation</h3><button className="modal-close" onClick={() => setShowInviteModal(false)}>✕</button></div>
              <form onSubmit={handleGenerateInvite}>
                <div className="form-group"><label>Email (Optional)</label><input type="email" placeholder="teacher@email.com" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} /><small className="form-hint">Optional - just for your reference</small></div>
                <div className="form-group"><label>Role *</label><select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as any)} required><option value="teacher">👩‍🏫 Teacher</option><option value="lecturer">👨‍🏫 Lecturer</option><option value="institution_admin">🏛️ Institution Admin</option></select></div>
                <div className="form-group"><small className="form-hint">💡 After generating, copy the link and share it with the person via WhatsApp, email, or any other channel. The link expires in 7 days and is one-time use only.</small></div>
                <div className="modal-footer"><button type="button" className="btn-secondary" onClick={() => setShowInviteModal(false)}>Cancel</button><button type="submit" className="btn-primary" disabled={formLoading}>{formLoading ? 'Generating...' : 'Generate Invitation'}</button></div>
              </form>
            </div>
          </div>
        )}

        {/* CSV IMPORT MODAL */}
        {showCSVImportModal && (
          <div className="modal-overlay" onClick={() => setShowCSVImportModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header"><h3>📥 Import Students (CSV)</h3><button className="modal-close" onClick={() => setShowCSVImportModal(false)}>✕</button></div>
              <div className="modal-body">
                <div className="form-group"><label>CSV File *</label><input type="file" accept=".csv" onChange={(e) => { const file = e.target.files?.[0] || null; setCsvFile(file); if (file) { const reader = new FileReader(); reader.onload = (event) => { const text = event.target?.result as string; const lines = text.split('\n'); const headers = lines[0].split(',').map(h => h.trim()); const preview = lines.slice(1, 6).filter(l => l.trim()).map(line => { const values = line.split(',').map(v => v.trim()); const obj: any = {}; headers.forEach((h, idx) => { obj[h] = values[idx] || ''; }); return obj; }); setCsvPreview(preview); }; reader.readAsText(file); } }} required /><small className="form-hint">{isSecondary ? 'Required columns: first_name, last_name, class, gender (optional), date_of_birth (optional), parent_contact (optional)' : 'Required columns: first_name, last_name, email, department, level, gender (optional)'}</small></div>
                {csvPreview.length > 0 && (
                  <div className="csv-preview"><h4>Preview (first 5 rows)</h4><div className="table-container"><table className="data-table"><thead><tr>{Object.keys(csvPreview[0]).map(key => <th key={key}>{key}</th>)}</tr></thead><tbody>{csvPreview.map((row, idx) => <tr key={idx}>{Object.values(row).map((val: any, i) => <td key={i}>{val}</td>)}</tr>)}</tbody></table></div></div>
                )}
              </div>
              <div className="modal-footer"><button type="button" className="btn-secondary" onClick={() => setShowCSVImportModal(false)}>Cancel</button><button className="btn-primary" onClick={handleCSVImport} disabled={!csvFile || formLoading}>{formLoading ? 'Importing...' : 'Import Students'}</button></div>
            </div>
          </div>
        )}

        {/* LOGIN SHEET MODAL */}
        {showLoginSheetModal && isSecondary && (
          <div className="modal-overlay" onClick={() => setShowLoginSheetModal(false)}>
            <div className="modal-content login-sheet-modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3>📋 Login Sheet</h3>
                <button className="modal-close" onClick={() => setShowLoginSheetModal(false)}>✕</button>
              </div>
              
              <div className="login-sheet-header" style={{ padding: '16px 0' }}>
                <h2 style={{ margin: 0, color: '#082f49' }}>{institution?.name}</h2>
                <p style={{ margin: '4px 0', color: '#475569' }}>
                  Class: <strong>{classes.find(c => c.id === loginSheetClassId)?.name || 'N/A'}</strong>
                </p>
                <p style={{ margin: '4px 0', color: '#6b7a8f', fontSize: '13px' }}>
                  Generated: {new Date().toLocaleDateString('en-NG', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
                <hr style={{ margin: '12px 0', border: 'none', borderTop: '2px solid #e5e7eb' }} />
              </div>

              <div className="login-sheet-table-container" style={{ maxHeight: '500px', overflow: 'auto' }}>
                <table className="login-sheet-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead style={{ position: 'sticky', top: 0, background: '#0284c7', zIndex: 10 }}>
                    <tr>
                      <th style={{ padding: '10px 12px', color: 'white', textAlign: 'left' }}>#</th>
                      <th style={{ padding: '10px 12px', color: 'white', textAlign: 'left' }}>Student ID</th>
                      <th style={{ padding: '10px 12px', color: 'white', textAlign: 'left' }}>Name</th>
                      <th style={{ padding: '10px 12px', color: 'white', textAlign: 'left' }}>Email</th>
                      <th style={{ padding: '10px 12px', color: 'white', textAlign: 'left' }}>Password</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loginSheetStudents.map((student, index) => (
                      <tr key={student.student_id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                        <td style={{ padding: '8px 12px' }}>{index + 1}</td>
                        <td style={{ padding: '8px 12px' }}><strong>{student.student_id}</strong></td>
                        <td style={{ padding: '8px 12px' }}>{student.first_name} {student.last_name}</td>
                        <td style={{ padding: '8px 12px' }}>
                          <code style={{ fontSize: '0.8rem', background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>
                            {student.email}
                          </code>
                        </td>
                        <td style={{ padding: '8px 12px' }}>
                          <span style={{
                            fontFamily: 'monospace',
                            fontWeight: 'bold',
                            background: '#fef3c7',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            color: '#92400e'
                          }}>
                            {student.password}
                          </span>
                          <button 
                            className="btn-sm btn-secondary" 
                            onClick={() => {
                              const studentId = loginSheetStudents.find(s => s.email === student.email)?.student_id;
                              if (studentId) {
                                handleResetStudentPassword(studentId);
                              }
                            }}
                            style={{ marginLeft: '4px' }}
                          >
                            🔑 Reset
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="login-sheet-footer" style={{ 
                marginTop: '16px', 
                padding: '12px 16px', 
                background: '#f8fcff', 
                borderRadius: '8px',
                borderLeft: '4px solid #0284c7'
              }}>
                <p style={{ margin: '4px 0', fontSize: '13px', color: '#475569' }}>
                  📌 Students use their <strong>Email</strong> and <strong>Password</strong> to login.
                </p>
                <p style={{ margin: '4px 0', fontSize: '13px', color: '#475569' }}>
                  🔒 Passwords can be reset by the admin.
                </p>
                <p style={{ margin: '4px 0', fontSize: '13px', color: '#475569' }}>
                  💡 <strong>{loginSheetStudents.length}</strong> students in this class.
                </p>
              </div>

              <div className="modal-footer" style={{ 
                display: 'flex', 
                justifyContent: 'flex-end', 
                gap: '10px',
                paddingTop: '16px',
                borderTop: '1px solid #e5e7eb',
                marginTop: '16px'
              }}>
                <button 
                  className="btn-primary"
                  onClick={downloadLoginSheetPDF}
                >
                  📥 Download PDF
                </button>
                <button 
                  className="btn-secondary"
                  onClick={() => setShowLoginSheetModal(false)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STUDENT VERIFICATION MODAL */}
        {showStudentVerificationModal && isUniversity && (
          <div className="modal-overlay" onClick={() => setShowStudentVerificationModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header"><h3>✅ Verify Student</h3><button className="modal-close" onClick={() => setShowStudentVerificationModal(false)}>✕</button></div>
              <form onSubmit={handleVerifyStudent}>
                <div className="form-group"><label>Matric Number *</label><input type="text" placeholder="e.g., CSC/2026/001" value={verificationMatric} onChange={(e) => setVerificationMatric(e.target.value)} required /></div>
                <div className="form-group"><label>Email *</label><input type="email" placeholder="student@email.com" value={verificationEmail} onChange={(e) => setVerificationEmail(e.target.value)} required /><small className="form-hint">The email used during student registration</small></div>
                <div className="form-group"><small className="form-hint">💡 After verification, the student will be able to login with their email and password.</small></div>
                <div className="modal-footer"><button type="button" className="btn-secondary" onClick={() => setShowStudentVerificationModal(false)}>Cancel</button><button type="submit" className="btn-primary" disabled={formLoading}>{formLoading ? 'Verifying...' : 'Verify Student'}</button></div>
              </form>
            </div>
          </div>
        )}

        {/* ASSIGNMENT MODAL */}
        {showAssignmentModal && isSecondary && (
          <div className="modal-overlay" onClick={() => setShowAssignmentModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header"><h3>📋 Assign Teacher to Subject</h3><button className="modal-close" onClick={() => setShowAssignmentModal(false)}>✕</button></div>
              <form onSubmit={handleAssignTeacher}>
                <div className="form-group"><label>Teacher *</label><select value={assignmentTeacherId} onChange={(e) => setAssignmentTeacherId(e.target.value)} required><option value="">Select Teacher</option>{getAvailableTeachers().map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
                <div className="form-group"><label>Subject *</label><select value={assignmentSubjectId} onChange={(e) => setAssignmentSubjectId(e.target.value)} required><option value="">Select Subject</option>{getAvailableSubjects().map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
                <div className="form-group"><label>Class *</label><select value={assignmentClassId} onChange={(e) => setAssignmentClassId(e.target.value)} required><option value="">Select Class</option>{getAvailableClasses().map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
                <div className="form-group"><small className="form-hint">📅 Session: {academicSessions.find(s => s.id === selectedSessionId)?.name || 'Not selected'}</small></div>
                <div className="modal-footer"><button type="button" className="btn-secondary" onClick={() => setShowAssignmentModal(false)}>Cancel</button><button type="submit" className="btn-primary" disabled={formLoading}>{formLoading ? 'Assigning...' : 'Assign Teacher'}</button></div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};