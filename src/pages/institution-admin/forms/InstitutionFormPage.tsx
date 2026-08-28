/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, supabaseAdmin } from '../../../services/supabase/supabaseClient';
import { useAuth } from '../../../contexts/AuthContext';
import { FormPage } from '../../../components/common/FormPage';

type FormType = 'student' | 'class' | 'department' | 'level' | 'course' | 'subject' | 'teacher' | 'session';

interface InstitutionFormPageProps {
  type: FormType;
  institutionId?: string;
  onSuccess?: () => void;
  studentType?: 'secondary' | 'university';
  institutionAbbreviation?: string;
}

// ============================================
// PASSWORD WORD LISTS - NEUTRAL & INCLUSIVE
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

export const InstitutionFormPage = ({
  type,
  institutionId: propInstitutionId,
  onSuccess,
  studentType = 'secondary',
  institutionAbbreviation = 'SCH',
}: InstitutionFormPageProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [formLoading, setFormLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [institutionId, setInstitutionId] = useState<string | null>(propInstitutionId || null);
  const [loadingInstitution, setLoadingInstitution] = useState(true);
  const [isStudentCreated, setIsStudentCreated] = useState(false);
  
  // Fetched data states
  const [classes, setClasses] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [levels, setLevels] = useState<any[]>([]);
  const [academicSessions, setAcademicSessions] = useState<any[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [institutionAbbr, setInstitutionAbbr] = useState(institutionAbbreviation);

  const printRef = useRef<HTMLDivElement>(null);

  // Student form state
  const [studentFirstName, setStudentFirstName] = useState('');
  const [studentLastName, setStudentLastName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [studentGender, setStudentGender] = useState('Male');
  const [studentDob, setStudentDob] = useState('');
  const [studentParentContact, setStudentParentContact] = useState('');
  const [studentParentEmail, setStudentParentEmail] = useState('');
  const [studentClassId, setStudentClassId] = useState('');
  const [studentDepartmentId, setStudentDepartmentId] = useState('');
  const [studentLevelId, setStudentLevelId] = useState('');
  const [studentAdmissionNumber, setStudentAdmissionNumber] = useState('');
  const [studentMatricNumber, setStudentMatricNumber] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [showStudentCredentials, setShowStudentCredentials] = useState(false);
  const [generatedStudentId, setGeneratedStudentId] = useState('');

  // Class form state
  const [className, setClassName] = useState('');
  const [classCode, setClassCode] = useState('');
  const [classCategory, setClassCategory] = useState<'junior' | 'senior'>('junior');
  const [classStream, setClassStream] = useState('');
  const [classSessionId, setClassSessionId] = useState('');

  // Department form state
  const [departmentName, setDepartmentName] = useState('');
  const [departmentCode, setDepartmentCode] = useState('');
  const [departmentFaculty, setDepartmentFaculty] = useState('');

  // Level form state
  const [levelName, setLevelName] = useState('');
  const [levelCode, setLevelCode] = useState('');
  const [levelCategory, setLevelCategory] = useState<'undergraduate' | 'postgraduate'>('undergraduate');

  // Course form state
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [courseCredits, setCourseCredits] = useState(3);
  const [courseDepartmentId, setCourseDepartmentId] = useState('');
  const [courseLevelId, setCourseLevelId] = useState('');
  const [courseSemester, setCourseSemester] = useState<'first' | 'second'>('first');
  const [courseDescription, setCourseDescription] = useState('');

  // Subject form state
  const [subjectName, setSubjectName] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [subjectDescription, setSubjectDescription] = useState('');

  // Teacher form state
  const [teacherFirstName, setTeacherFirstName] = useState('');
  const [teacherLastName, setTeacherLastName] = useState('');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherStaffId, setTeacherStaffId] = useState('');

  // Session form state
  const [sessionName, setSessionName] = useState('');
  const [sessionStartDate, setSessionStartDate] = useState('');
  const [sessionEndDate, setSessionEndDate] = useState('');
  const [sessionIsCurrent, setSessionIsCurrent] = useState(false);

  // ============================================
  // GENERATE SECURE PASSWORD - Option 1: Adjective + Noun + Number
  // ============================================
  const generateSecurePassword = (): string => {
    const adjective = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
    const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
    const number = Math.floor(10 + Math.random() * 89); // 10-99
    return `${adjective}${noun}${number}`;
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
  // FETCH INSTITUTION ID
  // ============================================
  useEffect(() => {
    if (propInstitutionId) {
      setInstitutionId(propInstitutionId);
      setLoadingInstitution(false);
      return;
    }

    const fetchInstitutionId = async () => {
      if (!user?.id) {
        setLoadingInstitution(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('institution_id')
          .eq('id', user.id)
          .single();

        if (error) {
          console.error('❌ Error fetching institution:', error);
          setError('Failed to load institution. Please refresh and try again.');
          setLoadingInstitution(false);
          return;
        }

        if (data?.institution_id) {
          setInstitutionId(data.institution_id);
          console.log('🏛️ Institution ID loaded:', data.institution_id);
        } else {
          setError('No institution found for your account. Please contact support.');
        }
      } catch (err) {
        console.error('❌ Error fetching institution:', err);
        setError('Failed to load institution. Please refresh and try again.');
      } finally {
        setLoadingInstitution(false);
      }
    };

    fetchInstitutionId();
  }, [propInstitutionId, user]);

  // ============================================
  // FETCH INSTITUTION ABBREVIATION & DATA
  // ============================================
  useEffect(() => {
    const fetchInstitutionData = async () => {
      if (!institutionId) return;

      try {
        const { data, error } = await supabase
          .from('institutions')
          .select('abbreviation')
          .eq('id', institutionId)
          .single();

        if (error) {
          console.error('❌ Error fetching institution:', error);
        } else if (data?.abbreviation) {
          setInstitutionAbbr(data.abbreviation);
          console.log('📚 Institution abbreviation:', data.abbreviation);
        }
      } catch (err) {
        console.error('❌ Error fetching institution data:', err);
      }
    };

    fetchInstitutionData();
  }, [institutionId]);

  // ============================================
  // FETCH ALL FORM DATA
  // ============================================
  useEffect(() => {
    const fetchAllData = async () => {
      if (!institutionId) {
        setLoadingData(false);
        return;
      }

      setLoadingData(true);
      
      try {
        console.log('📚 Fetching form data for institution:', institutionId);

        const { data: classesData, error: classesError } = await supabase
          .from('classes')
          .select('id, name, code')
          .eq('institution_id', institutionId)
          .order('name', { ascending: true });

        if (!classesError) {
          setClasses(classesData || []);
          console.log('📚 Classes loaded:', classesData?.length || 0);
        }

        const { data: departmentsData, error: deptError } = await supabase
          .from('departments')
          .select('id, name, code')
          .eq('institution_id', institutionId)
          .order('name', { ascending: true });

        if (!deptError) {
          setDepartments(departmentsData || []);
          console.log('📚 Departments loaded:', departmentsData?.length || 0);
        }

        const { data: levelsData, error: levelsError } = await supabase
          .from('levels')
          .select('id, name, code')
          .eq('institution_id', institutionId)
          .order('name', { ascending: true });

        if (!levelsError) {
          setLevels(levelsData || []);
          console.log('📚 Levels loaded:', levelsData?.length || 0);
        }

        const { data: sessionsData, error: sessionsError } = await supabase
          .from('academic_sessions')
          .select('*')
          .eq('institution_id', institutionId)
          .order('created_at', { ascending: false });

        if (!sessionsError) {
          setAcademicSessions(sessionsData || []);
          console.log('📚 Academic sessions loaded:', sessionsData?.length || 0);
          
          if (sessionsData && sessionsData.length > 0 && !classSessionId) {
            const current = sessionsData.find((s: any) => s.is_current);
            setClassSessionId(current?.id || sessionsData[0]?.id || '');
          }
        }

      } catch (err) {
        console.error('❌ Error fetching form data:', err);
        setError('Failed to load form data. Please refresh and try again.');
      } finally {
        setLoadingData(false);
      }
    };

    fetchAllData();
  }, [institutionId]);

  // ============================================
  // HELPER FUNCTIONS
  // ============================================
  const generateStudentId = (classObj: any, count: number) => {
    const abbr = institutionAbbr || 'SCH';
    const classCode = classObj?.code || classObj?.name?.replace(/\s/g, '') || 'CLS';
    const number = String(count + 1).padStart(4, '0');
    return `${abbr}-${classCode}-${number}`;
  };

  const generateStudentEmail = (firstName: string, lastName: string) => {
    const random = Math.floor(1000 + Math.random() * 9000);
    return `${firstName.toLowerCase()}.${lastName.toLowerCase()}.${random}@justcbt.com`;
  };

  // ============================================
  // PDF DOWNLOAD FUNCTION
  // ============================================
  const downloadPDF = () => {
    if (!printRef.current) return;
    
    const printContent = printRef.current.innerHTML;
    
    const win = window.open('', '_blank', 'width=800,height=600');
    if (!win) {
      alert('Please allow popups to download PDF');
      return;
    }

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Student Credentials</title>
          <style>
            body {
              font-family: 'Times New Roman', Times, serif;
              padding: 40px;
              max-width: 600px;
              margin: 0 auto;
              color: #1a2332;
            }
            .credential-card {
              border: 2px solid #0284c7;
              border-radius: 12px;
              padding: 30px;
              margin-bottom: 20px;
              background: #f8fcff;
            }
            .header {
              text-align: center;
              border-bottom: 2px solid #0284c7;
              padding-bottom: 15px;
              margin-bottom: 20px;
            }
            .header h1 {
              color: #082f49;
              margin: 0;
              font-size: 24px;
            }
            .header p {
              color: #6b7a8f;
              margin: 4px 0 0;
            }
            .info-row {
              display: flex;
              justify-content: space-between;
              padding: 8px 0;
              border-bottom: 1px dashed #e5e7eb;
            }
            .info-row .label {
              font-weight: 600;
              color: #475569;
            }
            .info-row .value {
              font-weight: 700;
              color: #082f49;
            }
            .password-box {
              background: #fef3c7;
              padding: 12px 16px;
              border-radius: 8px;
              margin: 12px 0;
              border-left: 4px solid #f59e0b;
              font-family: monospace;
              font-size: 18px;
              text-align: center;
              letter-spacing: 1px;
              color: #92400e;
            }
            .footer {
              text-align: center;
              margin-top: 20px;
              padding-top: 15px;
              border-top: 2px solid #e5e7eb;
              font-size: 12px;
              color: #94a3b8;
            }
            .highlight {
              background: #dcfce7;
              padding: 2px 8px;
              border-radius: 4px;
              color: #166534;
            }
            @media print {
              body { padding: 20px; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="no-print" style="text-align:center; margin-bottom:20px; padding:10px; background:#f1f5f9; border-radius:8px;">
            <p style="font-size:14px; color:#475569;">💡 Use Ctrl+P (or Cmd+P) to save as PDF</p>
            <button onclick="window.print()" style="padding:8px 24px; background:#0284c7; color:white; border:none; border-radius:6px; cursor:pointer; font-size:14px;">
              🖨️ Print / Save as PDF
            </button>
          </div>
          ${printContent}
          <div class="footer">
            Generated by JUST CBT AI on ${new Date().toLocaleDateString()}
          </div>
        </body>
      </html>
    `);
    win.document.close();
  };

  // ============================================
  // NAVIGATE TO STUDENTS PAGE
  // ============================================
  const navigateToStudents = () => {
    navigate('/institution-admin/students');
  };

  // ============================================
  // SAVE HANDLERS
  // ============================================
  
  const handleSaveStudent = async () => {
    if (!institutionId) throw new Error('Institution ID not found');
    if (!studentFirstName || !studentLastName) {
      throw new Error('First name and last name are required');
    }

    let classObj = null;
    if (studentClassId) {
      classObj = classes.find(c => c.id === studentClassId);
      if (!classObj) {
        throw new Error('Selected class not found');
      }
    }

    // Generate student ID
    const { data: existingStudents, error: countError } = await supabase
      .from('students')
      .select('id')
      .eq('institution_id', institutionId)
      .eq('student_type', studentType);

    if (countError) {
      console.error('❌ Error counting students:', countError);
    }

    const studentCount = existingStudents?.length || 0;
    const studentId = generateStudentId(classObj, studentCount);

    // ✅ Using Option 1: Adjective + Noun + Number
    const password = generateSecurePassword();
    
    const email = studentEmail || generateStudentEmail(studentFirstName, studentLastName);
    
    let userId: string;
    
    console.log('📧 Creating student with email:', email);
    console.log('🆔 Student ID:', studentId);
    console.log('🔑 Password:', password);

    try {
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: email,
        password: password,
        email_confirm: true,
        user_metadata: {
          first_name: studentFirstName,
          last_name: studentLastName,
          role: 'student',
          student_id: studentId,
        },
      });

      if (authError) {
        console.log('🔄 Falling back to regular signup...');
        const { data: fallbackData, error: fallbackError } = await supabase.auth.signUp({
          email: email,
          password: password,
          options: {
            data: {
              first_name: studentFirstName,
              last_name: studentLastName,
              role: 'student',
              student_id: studentId,
            },
          },
        });

        if (fallbackError) throw new Error(`Failed to create account: ${fallbackError.message}`);
        if (!fallbackData?.user?.id) throw new Error('Failed to create account - no user returned');
        userId = fallbackData.user.id;
      } else {
        if (!authData?.user?.id) throw new Error('Failed to create account - no user returned');
        userId = authData.user.id;
      }
    } catch (err: any) {
      console.error('❌ Auth error:', err);
      throw new Error(`Auth error: ${err.message}`);
    }

    // Wait a moment for the user to be fully created
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Create profile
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
          first_name: studentFirstName,
          last_name: studentLastName,
          email: email,
          is_active: true,
        });

      if (profileError) throw new Error(`Profile error: ${profileError.message}`);
    }

    // Create student record
    const studentData: any = {
      profile_id: userId,
      institution_id: institutionId,
      student_id: studentId,
      first_name: studentFirstName,
      last_name: studentLastName,
      email: email,
      temp_password: password,
      gender: studentGender,
      is_active: true,
      student_type: studentType,
    };

    if (studentClassId) studentData.class_id = studentClassId;
    if (studentDob) studentData.date_of_birth = studentDob;
    if (studentParentContact) studentData.parent_contact = studentParentContact;
    if (studentParentEmail) studentData.parent_email = studentParentEmail;
    if (studentAdmissionNumber) studentData.admission_number = studentAdmissionNumber;
    if (studentMatricNumber) studentData.matric_number = studentMatricNumber;

    const { error: studentError } = await supabase.from('students').insert(studentData);
    if (studentError) throw new Error(`Student error: ${studentError.message}`);

    setGeneratedStudentId(studentId);
    setStudentPassword(password);
    setShowStudentCredentials(true);
    setIsStudentCreated(true);

    return { success: true, password, email, studentId };
  };

  const handleSaveClass = async () => {
    if (!institutionId) throw new Error('Institution ID not found');
    if (!className) throw new Error('Class name is required');

    const { error } = await supabase.from('classes').insert({
      institution_id: institutionId,
      name: className,
      code: classCode || className.toUpperCase().replace(/\s/g, '_'),
      category: classCategory,
      stream: classStream || null,
      session_id: classSessionId || null,
    });

    if (error) throw new Error(`Failed to create class: ${error.message}`);
    return { success: true };
  };

  const handleSaveDepartment = async () => {
    if (!institutionId) throw new Error('Institution ID not found');
    if (!departmentName) throw new Error('Department name is required');

    const { error } = await supabase.from('departments').insert({
      institution_id: institutionId,
      name: departmentName,
      code: departmentCode || departmentName.toUpperCase().replace(/\s/g, '_'),
      faculty: departmentFaculty || null,
    });

    if (error) throw new Error(`Failed to create department: ${error.message}`);
    return { success: true };
  };

  const handleSaveLevel = async () => {
    if (!institutionId) throw new Error('Institution ID not found');
    if (!levelName) throw new Error('Level name is required');

    const { error } = await supabase.from('levels').insert({
      institution_id: institutionId,
      name: levelName,
      code: levelCode || levelName.toUpperCase().replace(/\s/g, '_'),
      category: levelCategory,
    });

    if (error) throw new Error(`Failed to create level: ${error.message}`);
    return { success: true };
  };

  const handleSaveCourse = async () => {
    if (!institutionId) throw new Error('Institution ID not found');
    if (!courseCode || !courseTitle) throw new Error('Course code and title are required');

    const { error } = await supabase.from('courses').insert({
      institution_id: institutionId,
      code: courseCode,
      title: courseTitle,
      credits: courseCredits,
      department_id: courseDepartmentId || null,
      level_id: courseLevelId || null,
      semester: courseSemester,
      description: courseDescription || null,
    });

    if (error) throw new Error(`Failed to create course: ${error.message}`);
    return { success: true };
  };

  const handleSaveSubject = async () => {
    if (!institutionId) throw new Error('Institution ID not found');
    if (!subjectName) throw new Error('Subject name is required');

    const { error } = await supabase.from('subjects').insert({
      institution_id: institutionId,
      name: subjectName,
      code: subjectCode || subjectName.toUpperCase().replace(/\s/g, '_'),
      description: subjectDescription || null,
    });

    if (error) throw new Error(`Failed to create subject: ${error.message}`);
    return { success: true };
  };

  // ============================================
  // SIMPLIFIED: HANDLE SAVE TEACHER - ONLY GENERATES INVITATION
  // ============================================
  const handleSaveTeacher = async () => {
    if (!institutionId) throw new Error('Institution ID not found');
    if (!teacherFirstName || !teacherLastName) {
      throw new Error('First name and last name are required');
    }
  
    const email = teacherEmail || `${teacherFirstName.toLowerCase()}.${teacherLastName.toLowerCase()}@justcbt.com`;
    const staffId = teacherStaffId || `TCH-${Date.now().toString().slice(-6)}`;
  
    // Generate invitation code
    const inviteCode = generateInviteCode();
    const fullLink = `${window.location.origin}/accept-invitation?token=${inviteCode}`;
  
    // Create invitation link in the database
    // Only use columns that exist in your invite_links table
    const { data, error } = await supabase
      .from('invite_links')
      .insert({
        institution_id: institutionId,
        invite_code: inviteCode,
        full_link: fullLink,
        created_by: user?.id,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days
        status: 'active',
        role: 'teacher',
        // Don't use metadata - use actual columns if they exist
        // If you have these columns in your table, uncomment them:
        // first_name: teacherFirstName,
        // last_name: teacherLastName,
        // email: email,
        // staff_id: staffId,
      })
      .select()
      .single();
  
    if (error) {
      console.error('❌ Error creating invitation:', error);
      throw new Error(`Failed to create invitation: ${error.message}`);
    }
  
    return { 
      success: true, 
      link: fullLink, 
      inviteCode,
      email,
      firstName: teacherFirstName,
      lastName: teacherLastName,
      staffId
    };
  };

  const handleSaveSession = async () => {
    if (!institutionId) throw new Error('Institution ID not found');
    if (!sessionName) throw new Error('Session name is required');

    // If this session is marked as current, unmark others
    if (sessionIsCurrent) {
      const { error: updateError } = await supabase
        .from('academic_sessions')
        .update({ is_current: false })
        .eq('institution_id', institutionId);

      if (updateError) {
        console.error('❌ Error updating current sessions:', updateError);
      }
    }

    const { error } = await supabase.from('academic_sessions').insert({
      institution_id: institutionId,
      name: sessionName,
      start_date: sessionStartDate || null,
      end_date: sessionEndDate || null,
      is_current: sessionIsCurrent,
    });

    if (error) throw new Error(`Failed to create session: ${error.message}`);
    return { success: true };
  };

  // ============================================
  // MAIN SAVE HANDLER
  // ============================================
  const handleSave = async () => {
    // If student is already created, navigate to students page
    if (isStudentCreated && type === 'student') {
      navigateToStudents();
      return;
    }

    if (!institutionId) {
      setError('Institution ID not found. Please refresh the page and try again.');
      return;
    }

    setFormLoading(true);
    setError(null);
    setSuccessMessage(null);
    setShowStudentCredentials(false);

    try {
      let result = null;

      switch (type) {
        case 'student':
          result = await handleSaveStudent();
          break;
        case 'class':
          result = await handleSaveClass();
          break;
        case 'department':
          result = await handleSaveDepartment();
          break;
        case 'level':
          result = await handleSaveLevel();
          break;
        case 'course':
          result = await handleSaveCourse();
          break;
        case 'subject':
          result = await handleSaveSubject();
          break;
        case 'teacher':
          result = await handleSaveTeacher();
          break;
        case 'session':
          result = await handleSaveSession();
          break;
        default:
          throw new Error('Unknown form type');
      }

      if (result) {
        if (type === 'student' && result.password) {
          setSuccessMessage(
            `✅ Student "${studentFirstName} ${studentLastName}" added successfully!\n` +
            `🆔 Student ID: ${result.studentId}\n` +
            `📧 Email: ${result.email}\n` +
            `🔑 Password: ${result.password}`
          );
          await navigator.clipboard.writeText(
            `Student: ${studentFirstName} ${studentLastName}\n` +
            `Student ID: ${result.studentId}\n` +
            `Email: ${result.email}\n` +
            `Password: ${result.password}`
          );
          setSuccessMessage(prev => prev + '\n📋 Credentials copied to clipboard!');
          setIsStudentCreated(true);
        } else if (type === 'teacher' && result.link) {
          setSuccessMessage(
            `✅ Teacher invitation generated for "${result.firstName} ${result.lastName}"!\n` +
            `📧 Email: ${result.email}\n` +
            `🔗 Invitation Link: ${result.link}\n` +
            `📋 Staff ID: ${result.staffId}`
          );
          await navigator.clipboard.writeText(
            `Teacher: ${result.firstName} ${result.lastName}\n` +
            `Email: ${result.email}\n` +
            `Staff ID: ${result.staffId}\n` +
            `Invitation Link: ${result.link}`
          );
          setSuccessMessage(prev => prev + '\n📋 Invitation link copied to clipboard!');
        } else {
          setSuccessMessage(`✅ ${getTitle()} saved successfully!`);
        }
        
        if (onSuccess) onSuccess();
        
        // Navigate back for non-student and non-teacher forms
        if (type !== 'student' && type !== 'teacher') {
          setTimeout(() => navigate(-1), 2000);
        }
      }
    } catch (err: any) {
      console.error('❌ Error saving:', err);
      setError(err.message || 'Failed to save');
    } finally {
      setFormLoading(false);
    }
  };

  // ============================================
  // FORM TITLE & SUBTITLE
  // ============================================
  const getTitle = () => {
    switch (type) {
      case 'student': return '🎓 Add Student';
      case 'class': return '📚 Create Class';
      case 'department': return '🏛️ Create Department';
      case 'level': return '📊 Create Level';
      case 'course': return '📖 Create Course';
      case 'subject': return '📖 Add Subject';
      case 'teacher': return '👩‍🏫 Add Teacher';
      case 'session': return '📅 Create Academic Session';
      default: return 'Form';
    }
  };

  const getSubtitle = () => {
    switch (type) {
      case 'student': return 'Add a new student to your institution';
      case 'class': return 'Create a new class for students';
      case 'department': return 'Create a new department';
      case 'level': return 'Create a new academic level';
      case 'course': return 'Create a new course';
      case 'subject': return 'Add a new subject';
      case 'teacher': return 'Generate an invitation link for a new teacher';
      case 'session': return 'Create a new academic session';
      default: return '';
    }
  };

  const getMaxWidth = () => {
    switch (type) {
      case 'student': return 'xl';
      case 'course': return 'xl';
      case 'class': return 'lg';
      default: return 'md';
    }
  };

  const getSaveButtonLabel = () => {
    if (type === 'student' && isStudentCreated) {
      return '✅ Done';
    }
    if (type === 'teacher') {
      return '📨 Generate Invitation';
    }
    return 'Save';
  };

  // ============================================
  // RENDER FORM CONTENT
  // ============================================
  const renderFormContent = () => {
    switch (type) {
      case 'student':
        return renderStudentForm();
      case 'class':
        return renderClassForm();
      case 'department':
        return renderDepartmentForm();
      case 'level':
        return renderLevelForm();
      case 'course':
        return renderCourseForm();
      case 'subject':
        return renderSubjectForm();
      case 'teacher':
        return renderTeacherForm();
      case 'session':
        return renderSessionForm();
      default:
        return <p>Unknown form type</p>;
    }
  };

  // ============================================
  // RENDER STUDENT FORM
  // ============================================
  const renderStudentForm = () => {
    const isSecondary = studentType === 'secondary';

    // If student is created, show only credentials and done button
    if (isStudentCreated && showStudentCredentials) {
      return (
        <>
          <div className="form-hint success" style={{ 
            background: '#dcfce7', 
            borderLeftColor: '#22c55e',
            padding: '16px',
            borderRadius: '8px',
            border: '1px solid #86efac'
          }}>
            <strong style={{ fontSize: '1.1rem' }}>✅ Student Added Successfully!</strong>
          </div>

          {/* Hidden print content */}
          <div style={{ display: 'none' }}>
            <div ref={printRef}>
              <div className="credential-card">
                <div className="header">
                  <h1>🎓 Student Credentials</h1>
                  <p>{institutionAbbr || 'School'} - Student Login Details</p>
                </div>
                <div className="info-row">
                  <span className="label">Student Name</span>
                  <span className="value">{studentFirstName} {studentLastName}</span>
                </div>
                <div className="info-row">
                  <span className="label">Student ID</span>
                  <span className="value">{generatedStudentId}</span>
                </div>
                <div className="info-row">
                  <span className="label">Class</span>
                  <span className="value">{classes.find(c => c.id === studentClassId)?.name || 'N/A'}</span>
                </div>
                <div className="info-row">
                  <span className="label">Email</span>
                  <span className="value">{studentEmail || generateStudentEmail(studentFirstName, studentLastName)}</span>
                </div>
                <div className="info-row" style={{ borderBottom: 'none' }}>
                  <span className="label">Password</span>
                  <span className="password-box">{studentPassword}</span>
                </div>
                <div style={{ marginTop: '12px', fontSize: '13px', color: '#6b7a8f' }}>
                  <span className="highlight">🔑</span> Login at: <strong>{window.location.origin}/login</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Display credentials */}
          <div style={{ 
            background: '#f8fcff',
            border: '1px solid #0284c7',
            borderRadius: '8px',
            padding: '20px',
            marginTop: '16px'
          }}>
            <div style={{ display: 'grid', gap: '8px' }}>
              <div><strong>👤 Student:</strong> {studentFirstName} {studentLastName}</div>
              <div><strong>🆔 Student ID:</strong> {generatedStudentId}</div>
              <div><strong>📧 Email:</strong> {studentEmail || generateStudentEmail(studentFirstName, studentLastName)}</div>
              <div><strong>🔑 Password:</strong> <span style={{ 
                background: '#fef3c7', 
                padding: '2px 8px', 
                borderRadius: '4px',
                fontFamily: 'monospace',
                fontWeight: 'bold'
              }}>{studentPassword}</span></div>
            </div>
            
            <div style={{ marginTop: '16px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  const creds = 
                    `Student: ${studentFirstName} ${studentLastName}\n` +
                    `Student ID: ${generatedStudentId}\n` +
                    `Email: ${studentEmail || generateStudentEmail(studentFirstName, studentLastName)}\n` +
                    `Password: ${studentPassword}`;
                  navigator.clipboard.writeText(creds);
                  setSuccessMessage('📋 Credentials copied to clipboard!');
                }}
                style={{
                  padding: '8px 16px',
                  background: '#0284c7',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '0.9rem'
                }}
              >
                📋 Copy Credentials
              </button>
              <button
                type="button"
                onClick={downloadPDF}
                style={{
                  padding: '8px 16px',
                  background: '#7c3aed',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '0.9rem'
                }}
              >
                📥 Download PDF
              </button>
            </div>
          </div>
        </>
      );
    }

    // Show form for new student
    return (
      <>
        <div className="form-row">
          <div className="form-group">
            <label>First Name *</label>
            <input
              type="text"
              placeholder="First Name"
              value={studentFirstName}
              onChange={(e) => setStudentFirstName(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>Last Name *</label>
            <input
              type="text"
              placeholder="Last Name"
              value={studentLastName}
              onChange={(e) => setStudentLastName(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label>Class *</label>
          <select
            value={studentClassId}
            onChange={(e) => setStudentClassId(e.target.value)}
            required
          >
            <option value="">Select Class</option>
            {classes.length === 0 ? (
              <option value="" disabled>No classes available</option>
            ) : (
              classes.map((c: any) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))
            )}
          </select>
          {classes.length === 0 && (
            <small style={{ color: '#92400e' }}>⚠️ No classes found. Please create a class first.</small>
          )}
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Gender</label>
            <select value={studentGender} onChange={(e) => setStudentGender(e.target.value)}>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="form-group">
            <label>Date of Birth</label>
            <input type="date" value={studentDob} onChange={(e) => setStudentDob(e.target.value)} />
          </div>
        </div>

        {isSecondary ? (
          <div className="form-group">
            <label>Admission Number (Optional)</label>
            <input
              type="text"
              placeholder="e.g., 2023/001"
              value={studentAdmissionNumber}
              onChange={(e) => setStudentAdmissionNumber(e.target.value)}
            />
          </div>
        ) : (
          <div className="form-group">
            <label>Matric Number (Optional)</label>
            <input
              type="text"
              placeholder="e.g., CSC/2026/001"
              value={studentMatricNumber}
              onChange={(e) => setStudentMatricNumber(e.target.value)}
            />
          </div>
        )}

        <div className="form-row">
          <div className="form-group">
            <label>Parent Contact</label>
            <input
              type="text"
              placeholder="Phone number"
              value={studentParentContact}
              onChange={(e) => setStudentParentContact(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Parent Email</label>
            <input
              type="email"
              placeholder="parent@email.com"
              value={studentParentEmail}
              onChange={(e) => setStudentParentEmail(e.target.value)}
            />
          </div>
        </div>
      </>
    );
  };

  // ============================================
  // RENDER CLASS FORM
  // ============================================
  const renderClassForm = () => (
    <>
      <div className="form-group">
        <label>Class Name *</label>
        <input
          type="text"
          placeholder="e.g., SS 3A"
          value={className}
          onChange={(e) => setClassName(e.target.value)}
          required
        />
      </div>
      <div className="form-group">
        <label>Class Code</label>
        <input
          type="text"
          placeholder="e.g., SS3A"
          value={classCode}
          onChange={(e) => setClassCode(e.target.value)}
        />
        <small>Auto-generated if left empty</small>
      </div>
      <div className="form-row">
        <div className="form-group">
          <label>Category</label>
          <select value={classCategory} onChange={(e) => setClassCategory(e.target.value as 'junior' | 'senior')}>
            <option value="junior">Junior</option>
            <option value="senior">Senior</option>
          </select>
        </div>
        <div className="form-group">
          <label>Stream</label>
          <input
            type="text"
            placeholder="e.g., Science, Arts"
            value={classStream}
            onChange={(e) => setClassStream(e.target.value)}
          />
        </div>
      </div>
      <div className="form-group">
        <label>Academic Session</label>
        <select value={classSessionId} onChange={(e) => setClassSessionId(e.target.value)}>
          <option value="">Select Session</option>
          {academicSessions.map((s: any) => (
            <option key={s.id} value={s.id}>{s.name} {s.is_current ? '(Current)' : ''}</option>
          ))}
        </select>
      </div>
    </>
  );

  // ============================================
  // RENDER DEPARTMENT FORM
  // ============================================
  const renderDepartmentForm = () => (
    <>
      <div className="form-group">
        <label>Department Name *</label>
        <input
          type="text"
          placeholder="e.g., Computer Science"
          value={departmentName}
          onChange={(e) => setDepartmentName(e.target.value)}
          required
        />
      </div>
      <div className="form-group">
        <label>Department Code</label>
        <input
          type="text"
          placeholder="e.g., CSC"
          value={departmentCode}
          onChange={(e) => setDepartmentCode(e.target.value)}
        />
        <small>Auto-generated if left empty</small>
      </div>
      <div className="form-group">
        <label>Faculty</label>
        <input
          type="text"
          placeholder="e.g., Faculty of Science"
          value={departmentFaculty}
          onChange={(e) => setDepartmentFaculty(e.target.value)}
        />
      </div>
    </>
  );

  // ============================================
  // RENDER LEVEL FORM
  // ============================================
  const renderLevelForm = () => (
    <>
      <div className="form-group">
        <label>Level Name *</label>
        <input
          type="text"
          placeholder="e.g., 100 Level"
          value={levelName}
          onChange={(e) => setLevelName(e.target.value)}
          required
        />
      </div>
      <div className="form-group">
        <label>Level Code</label>
        <input
          type="text"
          placeholder="e.g., 100L"
          value={levelCode}
          onChange={(e) => setLevelCode(e.target.value)}
        />
        <small>Auto-generated if left empty</small>
      </div>
      <div className="form-group">
        <label>Category</label>
        <select value={levelCategory} onChange={(e) => setLevelCategory(e.target.value as 'undergraduate' | 'postgraduate')}>
          <option value="undergraduate">Undergraduate</option>
          <option value="postgraduate">Postgraduate</option>
        </select>
      </div>
    </>
  );

  // ============================================
  // RENDER COURSE FORM
  // ============================================
  const renderCourseForm = () => (
    <>
      <div className="form-row">
        <div className="form-group">
          <label>Course Code *</label>
          <input
            type="text"
            placeholder="e.g., CSC101"
            value={courseCode}
            onChange={(e) => setCourseCode(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label>Course Credits</label>
          <input
            type="number"
            min="1"
            max="6"
            value={courseCredits}
            onChange={(e) => setCourseCredits(parseInt(e.target.value) || 3)}
          />
        </div>
      </div>
      <div className="form-group">
        <label>Course Title *</label>
        <input
          type="text"
          placeholder="e.g., Introduction to Computer Science"
          value={courseTitle}
          onChange={(e) => setCourseTitle(e.target.value)}
          required
        />
      </div>
      <div className="form-row">
        <div className="form-group">
          <label>Department</label>
          <select value={courseDepartmentId} onChange={(e) => setCourseDepartmentId(e.target.value)}>
            <option value="">Select Department</option>
            {departments.map((d: any) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label>Level</label>
          <select value={courseLevelId} onChange={(e) => setCourseLevelId(e.target.value)}>
            <option value="">Select Level</option>
            {levels.map((l: any) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="form-group">
        <label>Semester</label>
        <select value={courseSemester} onChange={(e) => setCourseSemester(e.target.value as 'first' | 'second')}>
          <option value="first">First Semester</option>
          <option value="second">Second Semester</option>
        </select>
      </div>
      <div className="form-group">
        <label>Description</label>
        <textarea
          placeholder="Course description"
          value={courseDescription}
          onChange={(e) => setCourseDescription(e.target.value)}
          rows={3}
        />
      </div>
    </>
  );

  // ============================================
  // RENDER SUBJECT FORM
  // ============================================
  const renderSubjectForm = () => (
    <>
      <div className="form-group">
        <label>Subject Name *</label>
        <input
          type="text"
          placeholder="e.g., Mathematics"
          value={subjectName}
          onChange={(e) => setSubjectName(e.target.value)}
          required
        />
      </div>
      <div className="form-group">
        <label>Subject Code</label>
        <input
          type="text"
          placeholder="e.g., MAT101"
          value={subjectCode}
          onChange={(e) => setSubjectCode(e.target.value)}
        />
        <small>Auto-generated if left empty</small>
      </div>
      <div className="form-group">
        <label>Description</label>
        <textarea
          placeholder="Subject description"
          value={subjectDescription}
          onChange={(e) => setSubjectDescription(e.target.value)}
          rows={3}
        />
      </div>
    </>
  );

  // ============================================
  // RENDER TEACHER FORM
  // ============================================
  const renderTeacherForm = () => (
    <>
      <div className="form-row">
        <div className="form-group">
          <label>First Name *</label>
          <input
            type="text"
            placeholder="First Name"
            value={teacherFirstName}
            onChange={(e) => setTeacherFirstName(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label>Last Name *</label>
          <input
            type="text"
            placeholder="Last Name"
            value={teacherLastName}
            onChange={(e) => setTeacherLastName(e.target.value)}
            required
          />
        </div>
      </div>
      <div className="form-group">
        <label>Email</label>
        <input
          type="email"
          placeholder="teacher@email.com"
          value={teacherEmail}
          onChange={(e) => setTeacherEmail(e.target.value)}
        />
        <small>Auto-generated if left empty</small>
      </div>
      <div className="form-group">
        <label>Staff ID</label>
        <input
          type="text"
          placeholder="e.g., TCH-2024-001"
          value={teacherStaffId}
          onChange={(e) => setTeacherStaffId(e.target.value)}
        />
        <small>Auto-generated if left empty</small>
      </div>
      <div className="form-hint">
        💡 The teacher will receive an invitation link via the generated invitation.<br />
        💡 They will create their own account and password when they accept the invitation.
      </div>
    </>
  );

  // ============================================
  // RENDER SESSION FORM
  // ============================================
  const renderSessionForm = () => (
    <>
      <div className="form-group">
        <label>Session Name *</label>
        <input
          type="text"
          placeholder="e.g., 2024/2025 Academic Session"
          value={sessionName}
          onChange={(e) => setSessionName(e.target.value)}
          required
        />
      </div>
      <div className="form-row">
        <div className="form-group">
          <label>Start Date</label>
          <input
            type="date"
            value={sessionStartDate}
            onChange={(e) => setSessionStartDate(e.target.value)}
          />
        </div>
        <div className="form-group">
          <label>End Date</label>
          <input
            type="date"
            value={sessionEndDate}
            onChange={(e) => setSessionEndDate(e.target.value)}
          />
        </div>
      </div>
      <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <input
          type="checkbox"
          id="isCurrent"
          checked={sessionIsCurrent}
          onChange={(e) => setSessionIsCurrent(e.target.checked)}
          style={{ width: 'auto' }}
        />
        <label htmlFor="isCurrent" style={{ margin: 0 }}>Set as current session</label>
      </div>
    </>
  );

  // ============================================
  // MAIN RENDER
  // ============================================
  if (loadingInstitution || loadingData) {
    return (
      <div className="form-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', flexDirection: 'column', gap: '16px' }}>
        <div className="spinner"></div>
        <p style={{ color: '#475569' }}>
          {loadingInstitution ? 'Loading institution...' : 'Loading form data...'}
        </p>
      </div>
    );
  }

  if (!institutionId && !loadingInstitution) {
    return (
      <div className="form-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ textAlign: 'center', maxWidth: '400px' }}>
          <div style={{ fontSize: '4rem', marginBottom: '16px' }}>🏛️</div>
          <h2 style={{ color: '#991b1b', marginBottom: '8px' }}>Institution Not Found</h2>
          <p style={{ color: '#475569' }}>
            {error || 'Could not find your institution. Please contact support.'}
          </p>
          <button 
            className="btn-primary" 
            onClick={() => navigate(-1)}
            style={{ marginTop: '16px' }}
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <FormPage
      title={getTitle()}
      subtitle={getSubtitle()}
      onSave={handleSave}
      onSaveLabel={getSaveButtonLabel()}
      saveLoading={formLoading}
      maxWidth={getMaxWidth() as any}
    >
      {error && (
        <div className="form-hint danger">{error}</div>
      )}
      {successMessage && !isStudentCreated && (
        <div className="form-hint success" style={{ 
          background: '#dcfce7', 
          borderLeftColor: '#22c55e',
          padding: '12px 16px',
          borderRadius: '8px',
          border: '1px solid #86efac',
          whiteSpace: 'pre-wrap'
        }}>
          {successMessage}
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
        {renderFormContent()}
      </form>
    </FormPage>
  );
};