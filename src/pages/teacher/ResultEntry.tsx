/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import './ResultEntry.css';

interface Student {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  profile_id: string;
}

interface Subject {
  id: string;
  name: string;
  code: string;
  class_id: string;
}

interface CAConfig {
  numberOfCAs: number;
  totalCAWeight: number;
  examWeight: number;
  caWeights: number[];
  distributionType: 'uniform' | 'custom';
  examSplitEnabled?: boolean;
  examMcqWeight?: number;
  examTheoryWeight?: number;
}

interface Template {
  id: string;
  name: string;
  grading_scale: any[];
  ca_config: CAConfig;
  gpa_enabled: boolean;
}

interface StudentScore {
  student_id: string;
  student_name: string;
  ca_scores: (number | null)[];
  total_ca: number;
  exam_score: number | null;
  mcq_score: number | null;
  theory_score: number | null;
  total: number | null;
  grade: string | null;
}

interface Assignment {
  id: string;
  title: string;
  exam_type: 'mcq' | 'theory' | 'mixed';
  total_questions: number;
  student_scores: {
    student_id: string;
    score: number;
    total_possible: number;
    percentage: number;
  }[];
  students_with_scores?: number;
}

export const ResultEntry = () => {
  const { userProfile, user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sessions, setSessions] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [scores, setScores] = useState<Record<string, StudentScore>>({});
  const [selectedSession, setSelectedSession] = useState('');
  const [selectedTerm, setSelectedTerm] = useState('first');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [caConfig, setCAConfig] = useState<CAConfig | null>(null);
  const [template, setTemplate] = useState<Template | null>(null);
  const [isPublished, setIsPublished] = useState(false);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);
  const [institutionId, setInstitutionId] = useState<string | null>(null);
  
  // Import Assignment Modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [importAssignments, setImportAssignments] = useState<Assignment[]>([]);
  const [selectedImportAssignment, setSelectedImportAssignment] = useState<string>('');
  const [selectedImportColumn, setSelectedImportColumn] = useState<string>('');
  const [importLoading, setImportLoading] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadingAttempted = useRef(false);
  const initialLoadComplete = useRef(false);

  // Get institution ID from user profile
  useEffect(() => {
    const getInstitution = async () => {
      if (!user?.id) return;
      
      try {
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('institution_id')
          .eq('id', user.id)
          .single();
          
        if (error) throw error;
        if (profile?.institution_id) {
          setInstitutionId(profile.institution_id);
        }
      } catch (error) {
        console.error('Error getting institution:', error);
      }
    };
    
    getInstitution();
  }, [user]);

  // Load sessions once institution is available
  useEffect(() => {
    if (institutionId) {
      loadSessions();
      loadClasses();
      loadTemplate();
    }
  }, [institutionId]);

  // Load subjects and students when class is selected
  useEffect(() => {
    if (selectedClass) {
      // Reset subject selection when class changes
      setSelectedSubject('');
      loadSubjects();
      loadStudents();
    }
  }, [selectedClass]);
  
  // When subject changes, reload scores for that subject
  useEffect(() => {
    if (selectedSubject && selectedClass && selectedSession && selectedTerm) {
      console.log('🔄 Loading scores for subject:', selectedSubject);
      
      // Re-initialize scores with fresh data
      if (students.length > 0) {
        // Reset published status
        setIsPublished(false);
        // Load existing scores
        loadExistingScores();
      }
    }
  }, [selectedSubject]);
  
  // When session or term changes, reload scores
  useEffect(() => {
    if (selectedSession && selectedTerm && selectedClass && selectedSubject && students.length > 0) {
      console.log('🔄 Session/Term changed, reloading scores');
      loadExistingScores();
    }
  }, [selectedSession, selectedTerm]);

  // Load existing scores when all filters are selected and students are loaded
  useEffect(() => {
    if (selectedClass && selectedSubject && selectedSession && selectedTerm && students.length > 0 && !initialLoadComplete.current) {
      console.log('✅ Initial load complete, loading scores...');
      initialLoadComplete.current = true;
      loadExistingScores();
    }
  }, [selectedClass, selectedSubject, selectedSession, selectedTerm, students]);

  const loadSessions = async () => {
    try {
      const { data, error } = await supabase
        .from('academic_sessions')
        .select('*')
        .eq('institution_id', institutionId)
        .order('name', { ascending: false });

      if (error) throw error;
      setSessions(data || []);
      if (data && data.length > 0) {
        setSelectedSession(data[0].id);
      }
    } catch (error) {
      console.error('Error loading sessions:', error);
    }
  };

  const loadClasses = async () => {
    try {
      console.log('📚 Loading classes for teacher:', user?.id);
      
      // Get teacher's assigned classes from teacher_subjects
      const { data: assignments, error: assignmentsError } = await supabase
        .from('teacher_subjects')
        .select(`
          class_id,
          classes:class_id (
            id,
            name,
            code
          )
        `)
        .eq('teacher_id', user?.id);

      if (assignmentsError) {
        console.error('❌ Error loading assignments:', assignmentsError);
        setLoading(false);
        return;
      }

      console.log('📚 Raw assignments:', assignments);

      // Extract unique classes from assignments
      const classMap = new Map();
      assignments?.forEach((item: any) => {
        if (item.class_id && item.classes) {
          classMap.set(item.class_id, {
            id: item.classes.id,
            name: item.classes.name,
            code: item.classes.code
          });
        }
      });

      const classList = Array.from(classMap.values());
      console.log('📚 Classes loaded:', classList);
      setClasses(classList);
      
      // Auto-select first class
      if (classList.length > 0) {
        setSelectedClass(classList[0].id);
      } else {
        console.warn('⚠️ No classes found for this teacher');
      }
      setLoading(false);
    } catch (error) {
      console.error('❌ Error loading classes:', error);
      setLoading(false);
    }
  };

  const loadSubjects = async () => {
    if (!selectedClass || !user?.id) {
      console.log('⚠️ No class selected or user ID missing');
      return;
    }

    try {
      console.log('📚 Loading subjects for class:', selectedClass);
      console.log('👤 Teacher ID:', user?.id);
      
      const { data: assignments, error: assignmentsError } = await supabase
        .from('teacher_subjects')
        .select(`
          subject_id,
          subjects:subject_id (
            id,
            name,
            code
          )
        `)
        .eq('teacher_id', user?.id)
        .eq('class_id', selectedClass);

      if (assignmentsError) {
        console.error('❌ Error loading subjects:', assignmentsError);
        setSubjects([]);
        return;
      }

      console.log('📚 Raw subject assignments:', assignments);

      const subjectList = assignments
        ?.map((item: any) => item.subjects)
        .filter(Boolean) || [];

      console.log('📚 Subjects loaded:', subjectList);
      setSubjects(subjectList);

      if (subjectList.length > 0) {
        // Only auto-select if no subject is currently selected
        if (!selectedSubject) {
          setSelectedSubject(subjectList[0].id);
        }
      } else {
        console.warn('⚠️ No subjects found for this class');
        setSelectedSubject('');
        setMessage({ type: 'warning', text: 'No subjects found for this class. Please check your subject assignments.' });
      }
    } catch (error) {
      console.error('❌ Error loading subjects:', error);
      setSubjects([]);
    }
  };

  const loadStudents = async () => {
    try {
      const { data, error } = await supabase
        .from('students')
        .select(`
          id,
          student_id,
          profile:profile_id (
            first_name,
            last_name
          )
        `)
        .eq('class_id', selectedClass)
        .eq('institution_id', institutionId)
        .eq('is_active', true)
        .order('student_id', { ascending: true });

      if (error) throw error;
      const formattedStudents = data?.map((s: any) => ({
        id: s.id,
        student_id: s.student_id,
        first_name: s.profile?.first_name || '',
        last_name: s.profile?.last_name || '',
        profile_id: s.profile_id,
      })) || [];
      setStudents(formattedStudents);
      
      if (formattedStudents.length > 0) {
        initializeScores(formattedStudents);
      }
    } catch (error) {
      console.error('Error loading students:', error);
    }
  };

  const initializeScores = (studentsList: Student[]) => {
    const numCAs = caConfig?.numberOfCAs || 3;
    const scoresMap: Record<string, StudentScore> = {};
    
    studentsList.forEach(student => {
      scoresMap[student.id] = {
        student_id: student.id,
        student_name: `${student.first_name} ${student.last_name}`,
        ca_scores: Array(numCAs).fill(null),
        total_ca: 0,
        exam_score: null,
        mcq_score: null,
        theory_score: null,
        total: null,
        grade: null,
      };
    });
    
    setScores(scoresMap);
  };

  const loadTemplate = async () => {
    try {
      if (!institutionId) {
        console.log('❌ No institution ID, cannot load template');
        setFallbackConfig();
        return;
      }
      
      console.log('📋 Loading template for institution:', institutionId);
      
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.log('❌ User not authenticated');
        setFallbackConfig();
        return;
      }
      
      console.log('👤 Current user:', user.id);
      
      let templates = [];
      let templateData = null;
      
      try {
        const { data, error } = await supabase
          .from('result_templates')
          .select('*')
          .eq('institution_id', institutionId);

        if (error) {
          console.error('❌ Query error:', error);
        } else {
          templates = data || [];
          console.log('📚 Direct query found:', templates.length, 'templates');
        }
      } catch (e) {
        console.error('❌ Direct query exception:', e);
      }

      if (templates.length > 0) {
        console.log('📚 All templates found:', templates);
        
        templateData = templates.find(t => t.is_default === true);
        
        if (!templateData) {
          console.log('⚠️ No default template found, using first available');
          templateData = templates[0];
        }
      }

      if (templateData) {
        console.log('✅ Template loaded:', templateData.name);
        console.log('📊 Grading scale:', templateData.grading_scale);
        console.log('📝 CA Config:', templateData.ca_config);
        
        setTemplate(templateData);
        setCAConfig(templateData.ca_config);
        
        if (students.length > 0) {
          const numCAs = templateData.ca_config?.numberOfCAs || 3;
          setScores(prev => {
            const updated = { ...prev };
            students.forEach(student => {
              if (updated[student.id]) {
                const currentScores = updated[student.id].ca_scores || [];
                const newScores = Array(numCAs).fill(null);
                for (let i = 0; i < Math.min(currentScores.length, numCAs); i++) {
                  newScores[i] = currentScores[i] !== undefined ? currentScores[i] : null;
                }
                updated[student.id].ca_scores = newScores;
                updated[student.id].total_ca = 0;
                updated[student.id].total = null;
                updated[student.id].grade = null;
                updated[student.id].mcq_score = null;
                updated[student.id].theory_score = null;
              }
            });
            return updated;
          });
        }
        return;
      }

      console.log('⚠️ No templates found at all, using fallback config');
      setFallbackConfig();
      
    } catch (error) {
      console.error('❌ Error loading template:', error);
      setFallbackConfig();
    }
  };

  const setFallbackConfig = () => {
    setCAConfig({
      numberOfCAs: 3,
      totalCAWeight: 40,
      examWeight: 60,
      distributionType: 'uniform',
      caWeights: [13.33, 13.33, 13.34],
      examSplitEnabled: false,
      examMcqWeight: 0,
      examTheoryWeight: 0,
    });
  };

  const loadExistingScores = async () => {
    if (!selectedClass || !selectedSubject || students.length === 0) {
      console.log('⚠️ Cannot load scores: missing required data');
      return;
    }
    
    try {
      console.log('📊 Loading existing scores for:', {
        class: selectedClass,
        subject: selectedSubject,
        session: selectedSession,
        term: selectedTerm
      });

      const { data, error } = await supabase
        .from('compiled_results')
        .select('*')
        .eq('class_id', selectedClass)
        .eq('subject_id', selectedSubject)
        .eq('session_id', selectedSession)
        .eq('term', selectedTerm);

      if (error) throw error;

      console.log('📊 Found scores:', data?.length || 0);

      const published = data?.some(r => r.status === 'published');
      setIsPublished(published || false);

      if (data && data.length > 0) {
        setScores(prev => {
          const updated = { ...prev };
          const numCAs = caConfig?.numberOfCAs || 3;
          
          students.forEach(student => {
            const existing = data.find(r => r.student_id === student.id);
            if (existing && updated[student.id]) {
              let caScores = existing.ca_scores || [];
              if (!Array.isArray(caScores)) {
                caScores = Array(numCAs).fill(null);
              }
              while (caScores.length < numCAs) {
                caScores.push(null);
              }
              
              updated[student.id] = {
                ...updated[student.id],
                ca_scores: caScores.slice(0, numCAs),
                total_ca: existing.total_ca || 0,
                exam_score: existing.exam_score || null,
                mcq_score: existing.mcq_score || null,
                theory_score: existing.theory_score || null,
                total: existing.total_score || null,
                grade: existing.grade || null,
              };
            }
          });
          
          console.log('✅ Scores loaded successfully');
          return updated;
        });
      } else {
        console.log('📊 No existing scores found, showing blank slate');
        // Reset to empty scores
        initializeScores(students);
      }
    } catch (error) {
      console.error('Error loading existing scores:', error);
    }
  };

  // ============================================
  // LOAD ASSIGNMENTS FOR IMPORT - FIXED
  // ============================================
  const loadAssignmentsForImport = async () => {
    if (!selectedClass) {
      setMessage({ type: 'error', text: 'Please select a class first' });
      return;
    }
  
    setImportLoading(true);
    try {
      // Get exams assigned to this class
      const { data: classExams, error: classExamsError } = await supabase
        .from('exam_class_assignments')
        .select('exam_id')
        .eq('class_id', selectedClass);
  
      if (classExamsError) throw classExamsError;
  
      const examIds = classExams?.map(e => e.exam_id) || [];
      
      if (examIds.length === 0) {
        setImportAssignments([]);
        setImportLoading(false);
        return;
      }
  
      // Get exam details
      const { data: exams, error: examsError } = await supabase
        .from('exams')
        .select('id, title, exam_type, total_questions, status')
        .in('id', examIds)
        .in('status', ['published', 'graded']);
  
      if (examsError) throw examsError;
  
      if (!exams || exams.length === 0) {
        setImportAssignments([]);
        setImportLoading(false);
        return;
      }
  
      // Get student IDs for this class (from students table)
      const studentIds = students.map(s => s.id);
      
      // Get the profile_ids for these students (to match with exam_assignments)
      const { data: studentProfiles, error: profilesError } = await supabase
        .from('students')
        .select('id, profile_id')
        .in('id', studentIds);
  
      if (profilesError) throw profilesError;
  
      // Create a map of student_id (from students table) to profile_id (from profiles table)
      const profileToStudentMap = new Map();
      studentProfiles?.forEach((sp: any) => {
        profileToStudentMap.set(sp.profile_id, sp.id);
      });
  
      // Get the profile_ids to query exam_assignments
      const profileIds = studentProfiles?.map(sp => sp.profile_id).filter(Boolean) || [];
  
      if (profileIds.length === 0) {
        console.log('⚠️ No profile IDs found for students');
        setImportAssignments([]);
        setImportLoading(false);
        return;
      }
  
      // Get exam assignments for these students using profile_id (which is student_id in exam_assignments)
      const { data: examAssignments, error: assignError } = await supabase
        .from('exam_assignments')
        .select('id, student_id, final_score, status, exam_id')
        .in('exam_id', examIds)
        .in('student_id', profileIds)
        .eq('status', 'graded');
  
      if (assignError) throw assignError;
  
      console.log('📊 Exam assignments found:', examAssignments);
  
      // Build a map of student scores by exam_id using student_id (from students table)
      const scoresByExam = new Map();
      examAssignments?.forEach((ea: any) => {
        const studentId = profileToStudentMap.get(ea.student_id);
        if (!studentId) {
          console.log(`⚠️ No student found for profile: ${ea.student_id}`);
          return;
        }
        
        if (!scoresByExam.has(ea.exam_id)) {
          scoresByExam.set(ea.exam_id, new Map());
        }
        scoresByExam.get(ea.exam_id).set(studentId, {
          final_score: ea.final_score,
          status: ea.status
        });
      });
  
      // Build assignments with scores
      const assignmentsWithScores = exams.map((exam: any) => {
        const examScores = scoresByExam.get(exam.id) || new Map();
        
        const studentScores = students.map((student: Student) => {
          const scoreData = examScores.get(student.id);
          
          let score = 0;
          let percentage = 0;
          
          if (scoreData) {
            const finalScore = parseFloat(scoreData.final_score) || 0;
            score = finalScore;
            percentage = finalScore;
          }
  
          return {
            student_id: student.id,
            score: score,
            total_possible: 100,
            percentage: percentage,
          };
        });
  
        const studentsWithScores = studentScores.filter(s => s.score > 0).length;
  
        return {
          id: exam.id,
          title: exam.title,
          exam_type: exam.exam_type || 'mcq',
          total_questions: exam.total_questions || 0,
          student_scores: studentScores,
          students_with_scores: studentsWithScores,
        };
      });
  
      console.log('📚 Assignments with scores:', assignmentsWithScores);
      setImportAssignments(assignmentsWithScores);
    } catch (error) {
      console.error('Error loading assignments for import:', error);
      setMessage({ type: 'error', text: `Failed to load assignments: ${error}` });
    } finally {
      setImportLoading(false);
    }
  };

  // ============================================
  // IMPORT SCORES FROM ASSIGNMENT - FIXED
  // ============================================
  const handleImportScores = async () => {
    if (!selectedImportAssignment) {
      setMessage({ type: 'error', text: 'Please select an assignment' });
      return;
    }

    if (!selectedImportColumn) {
      setMessage({ type: 'error', text: 'Please select a column to import into' });
      return;
    }

    const assignment = importAssignments.find(a => a.id === selectedImportAssignment);
    if (!assignment) {
      setMessage({ type: 'error', text: 'Assignment not found' });
      return;
    }

    setImportLoading(true);
    try {
      const isExam = selectedImportColumn === 'exam';
      const isMcq = selectedImportColumn === 'mcq';
      const isTheory = selectedImportColumn === 'theory';
      const caIndex = selectedImportColumn.startsWith('ca') ? parseInt(selectedImportColumn.replace('ca', '')) - 1 : -1;

      // Calculate the max possible score for the column
      let maxScore = 100;
      if (isExam) {
        maxScore = caConfig?.examWeight || 60;
      } else if (isMcq) {
        maxScore = caConfig?.examMcqWeight || 0;
      } else if (isTheory) {
        maxScore = caConfig?.examTheoryWeight || 0;
      } else if (caIndex >= 0 && caIndex < (caConfig?.numberOfCAs || 3)) {
        maxScore = Math.round(caConfig?.caWeights?.[caIndex] || 0);
      }

      setScores(prev => {
        const updated = { ...prev };
        
        assignment.student_scores.forEach((studentScore) => {
          const studentId = studentScore.student_id;
          if (updated[studentId]) {
            const percentage = studentScore.percentage || 0;
            const scaledScore = (percentage / 100) * maxScore;
            const roundedScore = Math.round(scaledScore * 100) / 100;
            
            console.log(`📊 Importing ${studentId}: ${percentage}% -> ${roundedScore} (max: ${maxScore})`);
            
            if (isExam) {
              updated[studentId].exam_score = roundedScore;
            } else if (isMcq) {
              updated[studentId].mcq_score = roundedScore;
            } else if (isTheory) {
              updated[studentId].theory_score = roundedScore;
            } else if (caIndex >= 0 && caIndex < (caConfig?.numberOfCAs || 3)) {
              updated[studentId].ca_scores[caIndex] = roundedScore;
            }

            // Recalculate totals
            const student = updated[studentId];
            let totalCA = 0;
            let hasCA = false;
            student.ca_scores.forEach((score: number | null) => {
              if (score !== null) {
                totalCA += score;
                hasCA = true;
              }
            });
            student.total_ca = hasCA ? Math.round(totalCA) : 0;

            if (caConfig?.examSplitEnabled) {
              const mcqScore = student.mcq_score || 0;
              const theoryScore = student.theory_score || 0;
              const examTotal = mcqScore + theoryScore;
              if (student.total_ca !== 0 || examTotal !== 0) {
                student.total = student.total_ca + examTotal;
                student.grade = calculateGrade(student.total);
              } else {
                student.total = null;
                student.grade = null;
              }
            } else {
              const examScore = student.exam_score || 0;
              if (student.total_ca !== 0 || examScore !== 0) {
                student.total = student.total_ca + examScore;
                student.grade = calculateGrade(student.total);
              } else {
                student.total = null;
                student.grade = null;
              }
            }
          }
        });

        return updated;
      });

      setMessage({ 
        type: 'success', 
        text: `✅ Successfully imported scores from "${assignment.title}" (${assignment.students_with_scores || 0} students)` 
      });
      setShowImportModal(false);
      setSelectedImportAssignment('');
      setSelectedImportColumn('');
      
    } catch (error: any) {
      console.error('Error importing scores:', error);
      setMessage({ type: 'error', text: `Failed to import: ${error.message}` });
    } finally {
      setImportLoading(false);
    }
  };

  // ============================================
  // GET MAX SCORE FOR A FIELD
  // ============================================
  const getMaxScore = (field: 'ca' | 'exam' | 'mcq' | 'theory', index?: number): number => {
    if (field === 'ca' && index !== undefined) {
      const weight = caConfig?.caWeights?.[index];
      if (weight !== undefined) {
        return Math.round(weight);
      }
      return 0;
    } else if (field === 'exam') {
      return caConfig?.examWeight || 60;
    } else if (field === 'mcq') {
      return caConfig?.examMcqWeight || 0;
    } else if (field === 'theory') {
      return caConfig?.examTheoryWeight || 0;
    }
    return 100;
  };

  // ============================================
  // HANDLE SCORE CHANGE WITH VALIDATION
  // ============================================
  const handleScoreChange = (studentId: string, field: 'ca' | 'exam' | 'mcq' | 'theory', index: number | null, value: string) => {
    if (value === '') {
      setScores(prev => {
        const updated = { ...prev };
        const student = updated[studentId];
        if (!student) return prev;
        
        if (field === 'ca' && index !== null) {
          student.ca_scores[index] = null;
          const totalCA = student.ca_scores.reduce((sum: number, score: number | null) => sum + (score || 0), 0);
          student.total_ca = Math.round(totalCA);
        } else if (field === 'exam') {
          student.exam_score = null;
        } else if (field === 'mcq') {
          student.mcq_score = null;
        } else if (field === 'theory') {
          student.theory_score = null;
        }
        
        student.total = null;
        student.grade = null;
        
        return updated;
      });
      return;
    }

    const numValue = parseFloat(value);
    if (isNaN(numValue)) return;

    let maxValue: number;
    let fieldName: string;
    
    if (field === 'ca' && index !== null) {
      maxValue = getMaxScore('ca', index);
      fieldName = `CA${index + 1}`;
    } else if (field === 'exam') {
      maxValue = getMaxScore('exam');
      fieldName = 'Exam';
    } else if (field === 'mcq') {
      maxValue = getMaxScore('mcq');
      fieldName = 'MCQ';
    } else if (field === 'theory') {
      maxValue = getMaxScore('theory');
      fieldName = 'Theory';
    } else {
      return;
    }

    if (numValue < 0) {
      setMessage({ type: 'error', text: 'Score cannot be negative' });
      return;
    }

    if (numValue > maxValue) {
      setMessage({ 
        type: 'error', 
        text: `Maximum score for ${fieldName} is ${maxValue}` 
      });
      setScores(prev => {
        const updated = { ...prev };
        const student = updated[studentId];
        if (!student) return prev;
        
        if (field === 'ca' && index !== null) {
          student.ca_scores[index] = maxValue;
          const totalCA = student.ca_scores.reduce((sum: number, score: number | null) => sum + (score || 0), 0);
          student.total_ca = Math.round(totalCA);
        } else if (field === 'exam') {
          student.exam_score = maxValue;
        } else if (field === 'mcq') {
          student.mcq_score = maxValue;
        } else if (field === 'theory') {
          student.theory_score = maxValue;
        }
        
        if (student.total_ca !== undefined) {
          const examTotal = caConfig?.examSplitEnabled 
            ? (student.mcq_score || 0) + (student.theory_score || 0)
            : (student.exam_score || 0);
          const total = student.total_ca + examTotal;
          student.total = total;
          student.grade = calculateGrade(total);
        }
        
        return updated;
      });
      return;
    }

    setScores(prev => {
      const updated = { ...prev };
      const student = updated[studentId];
      if (!student) return prev;
      
      if (field === 'ca' && index !== null) {
        student.ca_scores[index] = numValue;
        const totalCA = student.ca_scores.reduce((sum: number, score: number | null) => sum + (score || 0), 0);
        student.total_ca = Math.round(totalCA);
      } else if (field === 'exam') {
        student.exam_score = numValue;
      } else if (field === 'mcq') {
        student.mcq_score = numValue;
      } else if (field === 'theory') {
        student.theory_score = numValue;
      }

      if (student.total_ca !== undefined) {
        const examTotal = caConfig?.examSplitEnabled 
          ? (student.mcq_score || 0) + (student.theory_score || 0)
          : (student.exam_score || 0);
        const total = student.total_ca + examTotal;
        student.total = total;
        student.grade = calculateGrade(total);
      }

      return updated;
    });
  };

  const calculateGrade = (score: number): string => {
    if (!template?.grading_scale) return 'F';
    const scale = template.grading_scale;
    for (const level of scale) {
      if (score >= level.min && score <= level.max) {
        return level.grade;
      }
    }
    return 'F';
  };

  const handleSaveDraft = async () => {
    await saveResults('draft');
  };

  const handlePublish = async () => {
    if (!confirm('Publishing results will make them available to the admin for review and compilation. Are you sure?')) return;
    await saveResults('published');
  };

  // ============================================
  // SAVE RESULTS - FIXED to match compiled_results schema
  // ============================================
  const saveResults = async (status: string) => {
    if (!selectedClass || !selectedSubject) {
      setMessage({ type: 'error', text: 'Please select class and subject' });
      return;
    }

    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      const results = Object.entries(scores).map(([studentId, score]) => {
        // Calculate total score
        const examTotal = caConfig?.examSplitEnabled 
          ? (score.mcq_score || 0) + (score.theory_score || 0)
          : (score.exam_score || 0);
        const totalScore = (score.total_ca || 0) + examTotal;

        return {
          student_id: studentId,
          class_id: selectedClass,
          subject_id: selectedSubject,
          session_id: selectedSession,
          term: selectedTerm,
          ca_scores: score.ca_scores || [],
          total_ca: score.total_ca || 0,
          exam_score: score.exam_score || 0,
          mcq_score: score.mcq_score || 0,
          theory_score: score.theory_score || 0,
          total_score: Math.round(totalScore),
          grade: score.grade || 'F',
          status: status,
          teacher_remarks: null,
          reviewed_by: null,
          updated_at: new Date().toISOString(),
          published_at: status === 'published' ? new Date().toISOString() : null,
        };
      });

      console.log('📊 Saving results with status:', status);
      console.log('📊 Results:', results);

      for (const result of results) {
        const { error } = await supabase
          .from('compiled_results')
          .upsert(result, {
            onConflict: 'student_id,class_id,subject_id,session_id,term'
          });

        if (error) {
          console.error('❌ Error saving result:', error);
          throw new Error(`Failed to save result: ${error.message}`);
        }
      }

      if (status === 'published') {
        setIsPublished(true);
        setMessage({ type: 'success', text: '✅ Results published successfully! Admin can now review and compile them.' });
      } else {
        setMessage({ type: 'success', text: '💾 Results saved as draft!' });
      }
      
      // Reload scores after saving to ensure consistency
      await loadExistingScores();
      
    } catch (error: any) {
      console.error('❌ Error saving results:', error);
      setMessage({ type: 'error', text: `Failed to save: ${error.message}` });
    } finally {
      setSaving(false);
    }
  };

  const handleBulkUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = e.target?.result as string;
        const rows = text.split('\n').filter(row => row.trim());
        if (rows.length < 2) {
          setMessage({ type: 'error', text: 'CSV file is empty or invalid' });
          return;
        }

        const headers = rows[0].split(',').map(h => h.trim().toLowerCase());
        const studentCol = headers.findIndex(h => h.includes('student'));
        const caCols = headers.filter(h => h.includes('ca'));
        const examCol = headers.findIndex(h => h.includes('exam'));
        const mcqCol = headers.findIndex(h => h.includes('mcq'));
        const theoryCol = headers.findIndex(h => h.includes('theory'));

        if (studentCol === -1) {
          setMessage({ type: 'error', text: 'CSV must have a Student column' });
          return;
        }

        const newScores = { ...scores };
        const numCAs = caConfig?.numberOfCAs || 3;

        for (let i = 1; i < rows.length; i++) {
          const cols = rows[i].split(',').map(c => c.trim());
          const studentId = cols[studentCol];
          const student = students.find(s => s.student_id === studentId || s.id === studentId);
          
          if (student && newScores[student.id]) {
            caCols.forEach((col, idx) => {
              if (idx < numCAs) {
                const val = parseFloat(cols[headers.indexOf(col)]);
                const maxVal = getMaxScore('ca', idx);
                if (!isNaN(val)) {
                  newScores[student.id].ca_scores[idx] = Math.min(val, maxVal);
                }
              }
            });
            
            if (examCol !== -1) {
              const examVal = parseFloat(cols[examCol]);
              const maxExam = getMaxScore('exam');
              if (!isNaN(examVal)) {
                newScores[student.id].exam_score = Math.min(examVal, maxExam);
              }
            }

            if (mcqCol !== -1) {
              const mcqVal = parseFloat(cols[mcqCol]);
              const maxMcq = getMaxScore('mcq');
              if (!isNaN(mcqVal)) {
                newScores[student.id].mcq_score = Math.min(mcqVal, maxMcq);
              }
            }

            if (theoryCol !== -1) {
              const theoryVal = parseFloat(cols[theoryCol]);
              const maxTheory = getMaxScore('theory');
              if (!isNaN(theoryVal)) {
                newScores[student.id].theory_score = Math.min(theoryVal, maxTheory);
              }
            }

            const studentScore = newScores[student.id];
            studentScore.total_ca = studentScore.ca_scores.reduce((sum: number, s: number | null) => sum + (s || 0), 0);
            
            const examTotal = caConfig?.examSplitEnabled 
              ? (studentScore.mcq_score || 0) + (studentScore.theory_score || 0)
              : (studentScore.exam_score || 0);
            
            if (studentScore.total_ca !== 0 || examTotal !== 0) {
              studentScore.total = studentScore.total_ca + examTotal;
              studentScore.grade = calculateGrade(studentScore.total);
            }
          }
        }

        setScores(newScores);
        setMessage({ type: 'success', text: `✅ Successfully imported data!` });
      } catch (error) {
        console.error('Error parsing CSV:', error);
        setMessage({ type: 'error', text: 'Failed to parse CSV file. Please check the format.' });
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const downloadTemplate = () => {
    const numCAs = caConfig?.numberOfCAs || 3;
    const headers = ['Student ID', 'Student Name'];
    
    for (let i = 0; i < numCAs; i++) {
      headers.push(`CA${i+1}`);
    }
    headers.push('Total CA');
    
    if (caConfig?.examSplitEnabled) {
      headers.push('MCQ');
      headers.push('Theory');
    } else {
      headers.push('Exam');
    }
    headers.push('Total');
    
    const csv = [headers.join(',')];
    students.forEach(student => {
      const row = [student.student_id, `${student.first_name} ${student.last_name}`];
      for (let i = 0; i < numCAs; i++) {
        row.push('');
      }
      row.push('');
      if (caConfig?.examSplitEnabled) {
        row.push('');
        row.push('');
      } else {
        row.push('');
      }
      row.push('');
      csv.push(row.join(','));
    });
    
    const blob = new Blob([csv.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `result_template_${selectedSubject}_${selectedClass}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const refreshTemplate = async () => {
    setMessage({ type: 'info', text: '🔄 Refreshing template...' });
    await loadTemplate();
    setMessage({ type: 'success', text: '✅ Template refreshed!' });
  };

  const openImportModal = async () => {
    setShowImportModal(true);
    await loadAssignmentsForImport();
  };

  if (loading || !institutionId) {
    return (
      <div className="result-entry-loading">
        <div className="spinner"></div>
        <p>Loading...</p>
      </div>
    );
  }

  const currentSubject = subjects.find(s => s.id === selectedSubject);
  const isExamSplit = caConfig?.examSplitEnabled || false;

  return (
    <div className="result-entry-container">
      <div className="entry-header">
        <h1>📝 Enter Results</h1>
        <p>Enter student scores for your class subjects</p>
      </div>

      {message && (
        <div className={`alert alert-${message.type}`}>
          {message.text}
          <button className="alert-close" onClick={() => setMessage(null)}>✕</button>
        </div>
      )}

      <div className="filter-bar">
        <div className="filter-group">
          <label>Session</label>
          <select 
            value={selectedSession} 
            onChange={(e) => setSelectedSession(e.target.value)}
          >
            <option value="">Select Session</option>
            {sessions.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label>Term</label>
          <select 
            value={selectedTerm} 
            onChange={(e) => setSelectedTerm(e.target.value)}
          >
            <option value="first">First Term</option>
            <option value="second">Second Term</option>
            <option value="third">Third Term</option>
          </select>
        </div>

        <div className="filter-group">
          <label>Class</label>
          <select 
            value={selectedClass} 
            onChange={(e) => setSelectedClass(e.target.value)}
          >
            <option value="">Select Class</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label>Subject</label>
          <select 
            value={selectedSubject} 
            onChange={(e) => setSelectedSubject(e.target.value)}
          >
            <option value="">Select Subject</option>
            {subjects.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      {caConfig && (
        <div className="ca-config-info">
          <div className="config-details">
            <span>📊 CA: {caConfig.numberOfCAs} tests</span>
            <span>📝 Total CA: {caConfig.totalCAWeight}%</span>
            <span>📖 Exam: {caConfig.examWeight}%</span>
            {caConfig.examSplitEnabled && (
              <span>📊 MCQ: {caConfig.examMcqWeight}% | Theory: {caConfig.examTheoryWeight}%</span>
            )}
            <span>📋 Distribution: {caConfig.distributionType}</span>
          </div>
          <div className="ca-weights">
            {caConfig.caWeights.map((weight, idx) => (
              <span key={idx} className="ca-weight-badge">
                CA{idx+1}: Max {Math.round(weight)}
              </span>
            ))}
            <span className="ca-weight-badge exam-weight">
              {isExamSplit ? 'MCQ: Max ' + caConfig.examMcqWeight : 'Exam: Max ' + caConfig.examWeight}
            </span>
            {isExamSplit && (
              <span className="ca-weight-badge theory-weight">
                Theory: Max {caConfig.examTheoryWeight}
              </span>
            )}
          </div>
          <div className="template-info">
            <span className="template-badge">📋 Template: {template?.name || 'Default'}</span>
            <button 
              className="btn-refresh" 
              onClick={refreshTemplate}
              disabled={loading}
              title="Refresh template configuration"
            >
              🔄
            </button>
            <button 
              className="btn-import-assignment"
              onClick={openImportModal}
              title="Import scores from assignment"
            >
              📥 Import from Assignment
            </button>
          </div>
        </div>
      )}

      <div className="status-bar">
        <div className="status-info">
          <span className={`status-badge ${isPublished ? 'published' : 'draft'}`}>
            {isPublished ? '📢 Published' : '📝 Draft'}
          </span>
          <span>Students: {students.length}</span>
          <span>Subject: {currentSubject?.name || 'Select Subject'}</span>
        </div>
        <div className="status-actions">
          <button 
            className="btn-template" 
            onClick={downloadTemplate}
            disabled={students.length === 0}
          >
            📥 Download Template
          </button>
          <button 
            className="btn-upload"
            onClick={() => fileInputRef.current?.click()}
            disabled={students.length === 0}
          >
            📤 Bulk Upload
          </button>
          <input 
            type="file" 
            ref={fileInputRef} 
            accept=".csv" 
            onChange={handleBulkUpload} 
            style={{ display: 'none' }} 
          />
        </div>
      </div>

      <div className="score-grid-container">
        {students.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">👨‍🎓</div>
            <p>No students found in this class</p>
            <p className="empty-sub">Please select a different class or contact your administrator</p>
          </div>
        ) : (
          <div className="score-grid">
            <table>
              <thead>
                <tr>
                  <th className="col-sn">#</th>
                  <th className="col-student">Student Name</th>
                  <th className="col-id">Student ID</th>
                  {caConfig?.caWeights.map((_, idx) => (
                    <th key={idx} className="col-ca">
                      CA{idx+1}
                      <span className="ca-weight">(Max: {Math.round(caConfig.caWeights[idx])})</span>
                    </th>
                  ))}
                  <th className="col-total-ca">Total CA ({caConfig?.totalCAWeight}%)</th>
                  {isExamSplit ? (
                    <>
                      <th className="col-mcq">
                        MCQ
                        <span className="exam-weight">(Max: {caConfig?.examMcqWeight || 0})</span>
                      </th>
                      <th className="col-theory">
                        Theory
                        <span className="exam-weight">(Max: {caConfig?.examTheoryWeight || 0})</span>
                      </th>
                    </>
                  ) : (
                    <th className="col-exam">
                      Exam
                      <span className="exam-weight">(Max: {caConfig?.examWeight || 60})</span>
                    </th>
                  )}
                  <th className="col-total">Total</th>
                  <th className="col-grade">Grade</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student, idx) => {
                  const score = scores[student.id];
                  if (!score) return null;
                  
                  return (
                    <tr key={student.id} className={isPublished ? 'published-row' : ''}>
                      <td className="col-sn">{idx + 1}</td>
                      <td className="col-student">
                        <span className="student-name">
                          {student.first_name} {student.last_name}
                        </span>
                      </td>
                      <td className="col-id">{student.student_id}</td>
                      {caConfig?.caWeights.map((_, caIdx) => {
                        const maxScore = getMaxScore('ca', caIdx);
                        const value = score.ca_scores[caIdx];
                        return (
                          <td key={caIdx} className="col-ca">
                            <input
                              type="number"
                              min="0"
                              max={maxScore}
                              value={value !== null && value !== undefined ? value : ''}
                              onChange={(e) => handleScoreChange(student.id, 'ca', caIdx, e.target.value)}
                              disabled={isPublished}
                              className="score-input ca-input"
                              placeholder={`0-${maxScore}`}
                              title={`Maximum score: ${maxScore}`}
                            />
                          </td>
                        );
                      })}
                      <td className="col-total-ca">
                        <span className="total-ca-value">{score.total_ca || 0}</span>
                      </td>
                      {isExamSplit ? (
                        <>
                          <td className="col-mcq">
                            <input
                              type="number"
                              min="0"
                              max={getMaxScore('mcq')}
                              value={score.mcq_score !== null && score.mcq_score !== undefined ? score.mcq_score : ''}
                              onChange={(e) => handleScoreChange(student.id, 'mcq', null, e.target.value)}
                              disabled={isPublished}
                              className="score-input mcq-input"
                              placeholder={`0-${getMaxScore('mcq')}`}
                              title={`Maximum score: ${getMaxScore('mcq')}`}
                            />
                          </td>
                          <td className="col-theory">
                            <input
                              type="number"
                              min="0"
                              max={getMaxScore('theory')}
                              value={score.theory_score !== null && score.theory_score !== undefined ? score.theory_score : ''}
                              onChange={(e) => handleScoreChange(student.id, 'theory', null, e.target.value)}
                              disabled={isPublished}
                              className="score-input theory-input"
                              placeholder={`0-${getMaxScore('theory')}`}
                              title={`Maximum score: ${getMaxScore('theory')}`}
                            />
                          </td>
                        </>
                      ) : (
                        <td className="col-exam">
                          <input
                            type="number"
                            min="0"
                            max={getMaxScore('exam')}
                            value={score.exam_score !== null && score.exam_score !== undefined ? score.exam_score : ''}
                            onChange={(e) => handleScoreChange(student.id, 'exam', null, e.target.value)}
                            disabled={isPublished}
                            className="score-input exam-input"
                            placeholder={`0-${getMaxScore('exam')}`}
                            title={`Maximum score: ${getMaxScore('exam')}`}
                          />
                        </td>
                      )}
                      <td className="col-total">
                        <span className={`total-value ${score.total !== null ? 'has-score' : ''}`}>
                          {score.total !== null ? score.total : '-'}
                        </span>
                      </td>
                      <td className="col-grade">
                        <span className={`grade-badge ${score.grade ? score.grade.toLowerCase() : ''}`}>
                          {score.grade || '-'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {students.length > 0 && (
        <div className="action-bar">
          <div className="action-left">
            <span className="student-count">{students.length} students</span>
          </div>
          <div className="action-right">
            <button 
              className="btn-draft" 
              onClick={handleSaveDraft}
              disabled={saving || isPublished}
            >
              💾 Save Draft
            </button>
            <button 
              className="btn-publish" 
              onClick={handlePublish}
              disabled={saving || isPublished}
            >
              📢 Publish Results
            </button>
          </div>
        </div>
      )}

      {/* Import Assignment Modal */}
      {showImportModal && (
        <div className="modal-overlay" onClick={() => setShowImportModal(false)}>
          <div className="modal-content import-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>📥 Import Scores from Assignment</h2>
              <button className="modal-close" onClick={() => setShowImportModal(false)}>✕</button>
            </div>

            <div className="modal-body">
              <div className="form-group">
                <label>Select Assignment</label>
                <select 
                  value={selectedImportAssignment} 
                  onChange={(e) => setSelectedImportAssignment(e.target.value)}
                  disabled={importLoading}
                >
                  <option value="">-- Select an assignment --</option>
                  {importAssignments.map((assignment) => (
                    <option key={assignment.id} value={assignment.id}>
                      {assignment.title} ({assignment.exam_type.toUpperCase()}) - {assignment.students_with_scores || 0} students with scores
                    </option>
                  ))}
                </select>
                {importAssignments.length === 0 && !importLoading && (
                  <small className="form-hint warning">No published assignments found for this class</small>
                )}
              </div>

              <div className="form-group">
                <label>Import into Column</label>
                <select 
                  value={selectedImportColumn} 
                  onChange={(e) => setSelectedImportColumn(e.target.value)}
                  disabled={importLoading || !selectedImportAssignment}
                >
                  <option value="">-- Select column --</option>
                  {caConfig?.caWeights.map((_, idx) => (
                    <option key={idx} value={`ca${idx + 1}`}>CA {idx + 1}</option>
                  ))}
                  {isExamSplit ? (
                    <>
                      <option value="mcq">MCQ</option>
                      <option value="theory">Theory</option>
                    </>
                  ) : (
                    <option value="exam">Exam</option>
                  )}
                </select>
              </div>

              {selectedImportAssignment && selectedImportColumn && (
                <div className="import-preview">
                  <h4>Preview</h4>
                  <p>This will import scores from <strong>{importAssignments.find(a => a.id === selectedImportAssignment)?.title}</strong> into <strong>{selectedImportColumn.toUpperCase()}</strong></p>
                  <div className="preview-stats">
                    <span>Total Students: {students.length}</span>
                    <span>Students with scores: {importAssignments.find(a => a.id === selectedImportAssignment)?.students_with_scores || 0}</span>
                  </div>
                </div>
              )}

              {importLoading && (
                <div className="loading-spinner">
                  <div className="spinner"></div>
                  <p>Loading assignments...</p>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowImportModal(false)}>Cancel</button>
              <button 
                className="btn-primary" 
                onClick={handleImportScores}
                disabled={!selectedImportAssignment || !selectedImportColumn || importLoading}
              >
                📥 Import Scores
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};