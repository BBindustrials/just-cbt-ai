/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabase/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import './CompileResults.css';

// ============================================
// INTERFACES
// ============================================

interface CompiledResult {
  student_id: string;
  student_name: string;
  student_id_number: string;
  class_name?: string;
  session_name?: string;
  term?: string;
  subjects: {
    subject_id: string;
    subject_name: string;
    total_ca: number;
    exam_score: number;
    total_score: number;
    grade: string;
  }[];
  total_score: number;
  average: number;
  position: number;
  class_average: number;
  grade: string;
  teacher_remarks: string;
  admin_remarks: string;
  status: string;
}

interface Template {
  id: string;
  name: string;
  grading_scale: any[];
  ca_config: any;
  gpa_enabled: boolean;
  theme: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    fontFamily: string;
    showSchoolLogo: boolean;
  };
  layout: {
    showSubjectPosition: boolean;
    showClassAverage: boolean;
    showAttendance: boolean;
    showConduct: boolean;
    remarksSection: 'teacher' | 'admin' | 'both';
  };
}

interface SchoolSettings {
  logo_url: string | null;
  school_name: string;
  motto: string;
  address: string;
  phone: string;
  email: string;
  website: string;
}

// ============================================
// CONSTANTS
// ============================================
const CREDIT_COST_PER_REMARK = 0.1;

export const CompileResults = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [compiling, setCompiling] = useState(false);
  const [sessions, setSessions] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [results, setResults] = useState<CompiledResult[]>([]);
  const [filteredResults, setFilteredResults] = useState<CompiledResult[]>([]);
  const [selectedSession, setSelectedSession] = useState('');
  const [selectedTerm, setSelectedTerm] = useState('first');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<CompiledResult | null>(null);
  const [showReportCard, setShowReportCard] = useState(false);
  const [showRemarkModal, setShowRemarkModal] = useState(false);
  const [adminRemark, setAdminRemark] = useState('');
  const [bulkRemark, setBulkRemark] = useState('');
  const [bulkCriteria, setBulkCriteria] = useState<'all' | 'excellent' | 'good' | 'average' | 'below' | 'fail'>('all');
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);
  const [institutionId, setInstitutionId] = useState<string | null>(null);
  const [template, setTemplate] = useState<Template | null>(null);
  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings | null>(null);
  const [generatingAI, setGeneratingAI] = useState(false);
  const [generatingPDF, setGeneratingPDF] = useState(false);
  const [creditBalance, setCreditBalance] = useState<number>(0);
  const [loadingBalance, setLoadingBalance] = useState(false);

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

  // Load credit balance
  useEffect(() => {
    if (institutionId) {
      loadCreditBalance();
    }
  }, [institutionId]);

  useEffect(() => {
    if (institutionId) {
      loadSessions();
      loadClasses();
      loadTemplate();
      loadSchoolSettings();
    }
  }, [institutionId]);

  useEffect(() => {
    if (selectedClass) {
      loadStudents();
    }
  }, [selectedClass]);

  useEffect(() => {
    if (selectedClass && selectedSession && selectedTerm) {
      loadResults();
    }
  }, [selectedClass, selectedSession, selectedTerm]);

  // ============================================
  // LOAD CREDIT BALANCE
  // ============================================
  const loadCreditBalance = async () => {
    if (!institutionId) return;
    setLoadingBalance(true);
    try {
      const { data, error } = await supabase
        .from('credits')
        .select('balance')
        .eq('institution_id', institutionId)
        .maybeSingle();
  
      if (error && error.code !== 'PGRST116') throw error;
      setCreditBalance(data?.balance || 0);
    } catch (error) {
      console.error('Error loading credit balance:', error);
    } finally {
      setLoadingBalance(false);
    }
  };


  // ============================================
  // DEDUCT CREDITS
  // ============================================
const deductCredits = async (amount: number, description: string): Promise<boolean> => {
  if (!institutionId || !user?.id) return false;

  try {
    const { data: creditData, error: fetchError } = await supabase
      .from('credits')
      .select('balance, lifetime_used')
      .eq('institution_id', institutionId)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!creditData) {
      setMessage({ 
        type: 'error', 
        text: `❌ No credit record found for your institution. Please contact the Platform Admin.` 
      });
      return false;
    }

    if (creditData.balance < amount) {
      setMessage({ 
        type: 'error', 
        text: `❌ Insufficient credits. You need ${amount} credits. Institution balance: ${creditData.balance}` 
      });
      return false;
    }

    const newBalance = creditData.balance - amount;
    const newLifetimeUsed = (creditData.lifetime_used || 0) + amount;

    const { error: updateError } = await supabase
      .from('credits')
      .update({
        balance: newBalance,
        lifetime_used: newLifetimeUsed,
        updated_at: new Date().toISOString(),
      })
      .eq('institution_id', institutionId);

    if (updateError) throw updateError;

    // Log the transaction
    await supabase
      .from('credit_transactions')
      .insert({
        institution_id: institutionId,
        user_id: user.id, // Still track WHO triggered it
        amount: -amount,
        balance_after: newBalance,
        type: 'usage',
        description,
      });

    setCreditBalance(newBalance);
    return true;
  } catch (error) {
    console.error('Error deducting credits:', error);
    setMessage({ type: 'error', text: 'Failed to deduct credits. Please try again.' });
    return false;
  }
};


  // ============================================
  // LOAD FUNCTIONS
  // ============================================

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
      const { data, error } = await supabase
        .from('classes')
        .select('id, name, code')
        .eq('institution_id', institutionId)
        .order('name', { ascending: true });

      if (error) throw error;
      setClasses(data || []);
      if (data && data.length > 0) {
        setSelectedClass(data[0].id);
      }
    } catch (error) {
      console.error('Error loading classes:', error);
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
            last_name,
            email
          )
        `)
        .eq('class_id', selectedClass)
        .eq('institution_id', institutionId)
        .eq('is_active', true)
        .order('student_id', { ascending: true });

      if (error) throw error;
      setStudents(data || []);
    } catch (error) {
      console.error('Error loading students:', error);
    }
  };

  const loadTemplate = async () => {
    try {
      if (!institutionId) return;
      
      const { data, error } = await supabase
        .from('result_templates')
        .select('*')
        .eq('institution_id', institutionId)
        .eq('is_default', true)
        .maybeSingle();

      if (error) {
        console.error('Error loading template:', error);
        return;
      }

      if (data) {
        setTemplate(data);
        console.log('✅ Template loaded for compilation:', data.name);
      }
    } catch (error) {
      console.error('Error loading template:', error);
    }
  };

  const loadSchoolSettings = async () => {
    try {
      if (!institutionId) return;
      
      const { data, error } = await supabase
        .from('school_settings')
        .select('*')
        .eq('institution_id', institutionId)
        .maybeSingle();

      if (error) {
        console.error('Error loading school settings:', error);
        return;
      }

      if (data) {
        setSchoolSettings(data);
        console.log('✅ School settings loaded for compilation:', data);
      }
    } catch (error) {
      console.error('Error loading school settings:', error);
    }
  };

  // ============================================
  // HELPER FUNCTIONS
  // ============================================

  const calculateGrade = (score: number): string => {
    if (!template?.grading_scale) {
      if (score >= 70) return 'A';
      if (score >= 60) return 'B';
      if (score >= 50) return 'C';
      if (score >= 40) return 'D';
      return 'F';
    }
    
    const scale = template.grading_scale;
    for (const level of scale) {
      if (score >= level.min && score <= level.max) {
        return level.grade;
      }
    }
    return 'F';
  };

  const generateRemark = (grade: string): string => {
    if (!template?.grading_scale) {
      const fallbackRemarks: Record<string, string> = {
        A: 'Excellent performance. Keep up the great work!',
        B: 'Good performance. Continue to strive for excellence.',
        C: 'Average performance. More effort needed to improve.',
        D: 'Below average. Significant improvement needed.',
        F: 'Failing. Urgent intervention needed.',
      };
      return fallbackRemarks[grade] || 'Performance needs improvement.';
    }

    const scale = template.grading_scale;
    for (const level of scale) {
      if (level.grade === grade) {
        return level.remark || `${grade} - ${level.label}`;
      }
    }
    return 'Performance needs improvement.';
  };

  const getGradeInfo = (grade: string): { label: string; color: string } => {
    const grades: Record<string, { label: string; color: string }> = {
      A: { label: 'Excellent', color: '#166534' },
      B: { label: 'Good', color: '#1a7a3a' },
      C: { label: 'Average', color: '#92400e' },
      D: { label: 'Below Average', color: '#991b1b' },
      F: { label: 'Fail', color: '#991b1b' },
    };
    return grades[grade] || { label: grade, color: '#475569' };
  };

  // ============================================
  // LOAD RESULTS
  // ============================================

  const loadResults = async () => {
    if (!selectedClass || !selectedSession) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      
      const { data: studentsData, error: studentsError } = await supabase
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
        .eq('is_active', true);

      if (studentsError) {
        console.error('Error loading students:', studentsError);
        setLoading(false);
        return;
      }

      if (!studentsData || studentsData.length === 0) {
        setResults([]);
        setFilteredResults([]);
        setLoading(false);
        return;
      }

      const studentIds = studentsData.map((s: any) => s.id);

      const { data: compiledData, error: compiledError } = await supabase
        .from('compiled_results')
        .select(`
          *,
          class:class_id (name),
          session:session_id (name)
        `)
        .in('student_id', studentIds)
        .eq('class_id', selectedClass)
        .eq('session_id', selectedSession)
        .eq('term', selectedTerm);

      if (compiledError) {
        console.error('Error loading compiled results:', compiledError);
      }

      const classInfo = classes.find(c => c.id === selectedClass);
      const sessionInfo = sessions.find(s => s.id === selectedSession);

      const finalResults = studentsData.map((student: any) => {
        const compiled = compiledData?.find((c: any) => c.student_id === student.id);
        const studentName = `${student.profile?.first_name || ''} ${student.profile?.last_name || ''}`.trim() || 'Unknown Student';
        
        return {
          student_id: student.id,
          student_name: studentName,
          student_id_number: student.student_id || '',
          class_name: classInfo?.name || compiled?.class?.name || '',
          session_name: sessionInfo?.name || compiled?.session?.name || '',
          term: selectedTerm,
          total_score: compiled?.total_score || 0,
          average: compiled?.average || 0,
          position: 0,
          class_average: 0,
          grade: compiled?.grade || 'F',
          teacher_remarks: compiled?.teacher_remarks || '',
          admin_remarks: compiled?.admin_remarks || '',
          status: compiled?.status || 'draft',
          subjects: compiled?.subjects || [],
        };
      });

      const sortedResults = finalResults.sort((a, b) => b.total_score - a.total_score);
      
      sortedResults.forEach((result, index) => {
        result.position = index + 1;
      });

      const totalScores = sortedResults.map((r: any) => r.total_score);
      const classAverage = totalScores.length > 0 
        ? Math.round(totalScores.reduce((a, b) => a + b, 0) / totalScores.length) 
        : 0;

      sortedResults.forEach(result => {
        result.class_average = classAverage;
      });

      setResults(sortedResults);
      setFilteredResults(sortedResults);
    } catch (error) {
      console.error('Error loading results:', error);
    } finally {
      setLoading(false);
    }
  };

  // ============================================
  // COMPILE RESULTS
  // ============================================

  const handleCompile = async () => {
    if (!selectedSession || !selectedClass) {
      setMessage({ type: 'error', text: 'Please select session and class' });
      return;
    }

    if (students.length === 0) {
      setMessage({ type: 'error', text: 'No students found in this class' });
      return;
    }

    setCompiling(true);
    setLoading(true);
    
    try {
      const { data: subjectData, error: subjectError } = await supabase
        .from('teacher_subjects')
        .select(`
          subject_id,
          subject:subject_id (
            id,
            name,
            code
          )
        `)
        .eq('class_id', selectedClass);

      if (subjectError) {
        console.error('Error loading subjects:', subjectError);
        setMessage({ type: 'error', text: 'Failed to load subjects' });
        setCompiling(false);
        setLoading(false);
        return;
      }

      const subjectList = subjectData
        ?.map((item: any) => item.subject)
        .filter(Boolean) || [];

      if (subjectList.length === 0) {
        setMessage({ type: 'error', text: 'No subjects found for this class' });
        setCompiling(false);
        setLoading(false);
        return;
      }

      const studentIds = students.map((s: any) => s.id);
      const subjectIds = subjectList.map((s: any) => s.id);

      const { data: compiledData, error: compiledError } = await supabase
        .from('compiled_results')
        .select('*')
        .in('student_id', studentIds)
        .in('subject_id', subjectIds)
        .eq('class_id', selectedClass)
        .eq('session_id', selectedSession)
        .eq('term', selectedTerm);

      if (compiledError) {
        console.error('Error fetching compiled results:', compiledError);
      }

      const studentScores: Record<string, Record<string, { ca: number; exam: number; total: number; grade: string }>> = {};

      students.forEach((student: any) => {
        studentScores[student.id] = {};
        subjectList.forEach((subject: any) => {
          studentScores[student.id][subject.id] = {
            ca: 0,
            exam: 0,
            total: 0,
            grade: 'F'
          };
        });
      });

      if (compiledData) {
        compiledData.forEach((item: any) => {
          if (studentScores[item.student_id] && studentScores[item.student_id][item.subject_id]) {
            studentScores[item.student_id][item.subject_id] = {
              ca: item.total_ca || 0,
              exam: item.exam_score || 0,
              total: item.total_score || 0,
              grade: item.grade || 'F'
            };
          }
        });
      }

      const classInfo = classes.find(c => c.id === selectedClass);
      const sessionInfo = sessions.find(s => s.id === selectedSession);

      const compiledResults: CompiledResult[] = students.map((student: any) => {
        const studentName = `${student.profile?.first_name || ''} ${student.profile?.last_name || ''}`.trim() || 'Unknown Student';
        const studentIdNumber = student.student_id || '';
        
        const subjectScores = subjectList.map((subject: any) => {
          const score = studentScores[student.id]?.[subject.id] || { ca: 0, exam: 0, total: 0, grade: 'F' };
          return {
            subject_id: subject.id,
            subject_name: subject.name,
            total_ca: score.ca || 0,
            exam_score: score.exam || 0,
            total_score: score.total || 0,
            grade: score.grade || 'F',
          };
        });

        const totalScore = subjectScores.reduce((sum, s) => sum + s.total_score, 0);
        const avgScore = subjectScores.length > 0 ? Math.round(totalScore / subjectScores.length) : 0;
        const grade = calculateGrade(avgScore);
        
        return {
          student_id: student.id,
          student_name: studentName,
          student_id_number: studentIdNumber,
          class_name: classInfo?.name || '',
          session_name: sessionInfo?.name || '',
          term: selectedTerm,
          subjects: subjectScores,
          total_score: totalScore,
          average: avgScore,
          position: 0,
          class_average: 0,
          grade: grade,
          teacher_remarks: generateRemark(grade),
          admin_remarks: '',
          status: 'compiled',
        };
      });

      const sorted = [...compiledResults].sort((a, b) => b.total_score - a.total_score);
      const totalScores = sorted.map(r => r.total_score);
      const classAvg = totalScores.length > 0 ? Math.round(totalScores.reduce((a, b) => a + b, 0) / totalScores.length) : 0;

      sorted.forEach((result, index) => {
        result.position = index + 1;
        result.class_average = classAvg;
        result.grade = calculateGrade(result.average);
        result.teacher_remarks = generateRemark(result.grade);
      });

      setResults(sorted);
      setFilteredResults(sorted);
      setMessage({ type: 'success', text: `✅ Compiled results for ${sorted.length} students` });
      console.log('📊 Compiled results:', sorted.length);
    } catch (error) {
      console.error('Error compiling results:', error);
      setMessage({ type: 'error', text: 'Failed to compile results. Please try again.' });
    } finally {
      setCompiling(false);
      setLoading(false);
    }
  };

  // ============================================
  // ADMIN REMARKS
  // ============================================

  const handleSaveAdminRemark = async () => {
    if (!selectedStudent) return;

    try {
      const { error } = await supabase
        .from('compiled_results')
        .update({
          admin_remarks: adminRemark,
          admin_remarks_updated_at: new Date().toISOString(),
        })
        .eq('student_id', selectedStudent.student_id)
        .eq('class_id', selectedClass)
        .eq('session_id', selectedSession)
        .eq('term', selectedTerm);

      if (error) throw error;

      setResults(prev => prev.map(r => 
        r.student_id === selectedStudent.student_id ? { ...r, admin_remarks: adminRemark } : r
      ));
      setFilteredResults(prev => prev.map(r => 
        r.student_id === selectedStudent.student_id ? { ...r, admin_remarks: adminRemark } : r
      ));
      setShowRemarkModal(false);
      setMessage({ type: 'success', text: '✅ Remark saved successfully!' });
    } catch (error) {
      console.error('Error saving remark:', error);
      setMessage({ type: 'error', text: 'Failed to save remark. Please try again.' });
    }
  };

  const handleBulkRemarks = async () => {
    if (!bulkRemark.trim()) {
      setMessage({ type: 'error', text: 'Please enter a remark' });
      return;
    }

    let targetStudents = [...results];
    if (bulkCriteria !== 'all') {
      targetStudents = targetStudents.filter(s => {
        const avg = s.average || 0;
        switch (bulkCriteria) {
          case 'excellent': return avg >= 70;
          case 'good': return avg >= 60 && avg < 70;
          case 'average': return avg >= 50 && avg < 60;
          case 'below': return avg >= 40 && avg < 50;
          case 'fail': return avg < 40;
          default: return true;
        }
      });
    }

    if (targetStudents.length === 0) {
      setMessage({ type: 'error', text: 'No students match the selected criteria' });
      return;
    }

    if (!confirm(`Apply this remark to ${targetStudents.length} students?`)) return;

    try {
      let successCount = 0;
      for (const student of targetStudents) {
        const { error } = await supabase
          .from('compiled_results')
          .update({
            admin_remarks: bulkRemark,
            admin_remarks_updated_at: new Date().toISOString(),
          })
          .eq('student_id', student.student_id)
          .eq('class_id', selectedClass)
          .eq('session_id', selectedSession)
          .eq('term', selectedTerm);

        if (!error) successCount++;
      }

      const updatedIds = targetStudents.map(s => s.student_id);
      setResults(prev => prev.map(r => 
        updatedIds.includes(r.student_id) ? { ...r, admin_remarks: bulkRemark } : r
      ));
      setFilteredResults(prev => prev.map(r => 
        updatedIds.includes(r.student_id) ? { ...r, admin_remarks: bulkRemark } : r
      ));

      setMessage({ type: 'success', text: `✅ Bulk remarks applied to ${successCount} students!` });
      setBulkRemark('');
    } catch (error) {
      console.error('Error applying bulk remarks:', error);
      setMessage({ type: 'error', text: 'Failed to apply bulk remarks. Please try again.' });
    }
  };

  // ============================================
  // AI GENERATE REMARK (WITH CREDIT DEDUCTION)
  // ============================================

  const handleAIGenerateRemark = async (student: CompiledResult) => {
    // 1. Check if user has enough credits
    if (creditBalance < CREDIT_COST_PER_REMARK) {
      setMessage({ 
        type: 'error', 
        text: `❌ Insufficient credits. You need at least ${CREDIT_COST_PER_REMARK} credits to generate a remark. Your balance: ${creditBalance}` 
      });
      return;
    }

    setGeneratingAI(true);
    try {
      const apiKey = (import.meta as any).env?.VITE_OPENROUTER_API_KEY || '';
      
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          messages: [
            {
              role: 'system',
              content: 'You are a professional school administrator. Generate a brief, constructive remark for a student based on their performance.'
            },
            {
              role: 'user',
              content: `
                Student: ${student.student_name}
                Class: ${student.class_name || 'N/A'}
                Total Score: ${student.total_score}
                Average: ${student.average}%
                Grade: ${student.grade}
                Position: ${student.position}
                Teacher's Remark: ${student.teacher_remarks || 'N/A'}
                
                Generate a brief (2-3 sentences) administrative remark for this student.
              `
            }
          ],
          temperature: 0.7,
          max_tokens: 150,
        }),
      });

      const data = await response.json();
      const remark = data.choices?.[0]?.message?.content || '';

      if (!remark) {
        throw new Error('AI returned an empty response');
      }

      // 2. Deduct credits ONLY after successful AI generation
      const success = await deductCredits(
        CREDIT_COST_PER_REMARK, 
        `AI remark for ${student.student_name} (${student.student_id_number})`
      );

      if (!success) {
        setGeneratingAI(false);
        return;
      }

      setAdminRemark(remark);
      setSelectedStudent(student);
      setShowRemarkModal(true);
      setMessage({ 
        type: 'success', 
        text: `✅ AI remark generated! ${CREDIT_COST_PER_REMARK} credits deducted. Remaining: ${(creditBalance - CREDIT_COST_PER_REMARK).toFixed(2)}` 
      });
    } catch (error) {
      console.error('Error generating AI remark:', error);
      setMessage({ type: 'error', text: 'Failed to generate AI remark. Please try again.' });
    } finally {
      setGeneratingAI(false);
    }
  };

  // ============================================
  // VIEW REPORT CARD
  // ============================================

  const handleViewReportCard = (student: CompiledResult) => {
    setSelectedStudent(student);
    setShowReportCard(true);
  };

  // ============================================
  // PUBLISH ALL
  // ============================================

  const handlePublishAll = async () => {
    if (!confirm('Publish all results for this class?')) return;
    try {
      const { error } = await supabase
        .from('compiled_results')
        .update({ status: 'published', published_at: new Date().toISOString() })
        .eq('class_id', selectedClass)
        .eq('session_id', selectedSession)
        .eq('term', selectedTerm);

      if (error) throw error;
      setMessage({ type: 'success', text: '✅ All results published successfully!' });
      loadResults();
    } catch (error) {
      console.error('Error publishing results:', error);
      setMessage({ type: 'error', text: 'Failed to publish results.' });
    }
  };

  // ============================================
  // RENDER
  // ============================================

  if (loading && !compiling) {
    return (
      <div className="compilation-loading">
        <div className="spinner"></div>
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <div className="compilation-container">
      <div className="compilation-header">
        <h1>📊 Compile Results</h1>
        <p>Compile and review student results with administrative remarks</p>
        <div className="header-badges">
          {template && (
            <span className="template-badge">📋 Template: {template.name}</span>
          )}
          <span className="credit-badge" title="AI Credits Remaining">
            🪙 {loadingBalance ? '...' : creditBalance.toFixed(2)} credits
          </span>
        </div>
      </div>

      {message && (
        <div className={`alert alert-${message.type}`}>
          {message.text}
          <button className="alert-close" onClick={() => setMessage(null)}>✕</button>
        </div>
      )}

      {/* Filters */}
      <div className="compilation-controls">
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

        <button 
          className="btn-compile" 
          onClick={handleCompile}
          disabled={compiling || !selectedClass || !selectedSession || students.length === 0}
        >
          {compiling ? '⏳ Compiling...' : '📊 Compile Results'}
        </button>
      </div>

      <div className="compilation-info">
        <span>👨‍🎓 Students: {students.length}</span>
        <span className={results.length > 0 ? 'has-results' : 'no-results'}>
          {results.length > 0 ? `✅ ${results.length} students compiled` : 
           students.length === 0 ? '⚠️ No students found' :
           '⏳ Ready to compile'}
        </span>
      </div>

      {/* Bulk Remark Section */}
      {results.length > 0 && (
        <div className="bulk-remark-section">
          <h4>📝 Bulk Remarks</h4>
          <div className="bulk-remark-controls">
            <select value={bulkCriteria} onChange={(e) => setBulkCriteria(e.target.value as any)}>
              <option value="all">All Students</option>
              <option value="excellent">Excellent (70%+)</option>
              <option value="good">Good (60-69%)</option>
              <option value="average">Average (50-59%)</option>
              <option value="below">Below Average (40-49%)</option>
              <option value="fail">Fail (&lt;40%)</option>
            </select>
            <input
              type="text"
              placeholder="Enter remark for all students in this category..."
              value={bulkRemark}
              onChange={(e) => setBulkRemark(e.target.value)}
            />
            <button className="btn-apply-bulk" onClick={handleBulkRemarks}>
              📋 Apply to All
            </button>
          </div>
        </div>
      )}

      {/* Results Table */}
      {results.length > 0 && (
        <>
          <div className="compilation-actions">
            <button className="btn-publish-all" onClick={handlePublishAll}>📢 Publish All</button>
            <span className="result-count">{results.length} students</span>
          </div>

          <div className="results-table-container">
            <table className="results-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Student Name</th>
                  <th>Student ID</th>
                  <th>Total Score</th>
                  <th>Average</th>
                  <th>Position</th>
                  <th>Grade</th>
                  <th>Teacher's Remark</th>
                  <th>Admin's Remark</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredResults.map((result, index) => {
                  const gradeInfo = getGradeInfo(result.grade);
                  return (
                    <tr key={result.student_id}>
                      <td>{index + 1}</td>
                      <td className="student-name">{result.student_name}</td>
                      <td>{result.student_id_number}</td>
                      <td className="total-score">{result.total_score}</td>
                      <td className="average">{result.average}%</td>
                      <td className="position">{result.position}/{results.length}</td>
                      <td>
                        <span className={`grade-badge`} style={{
                          backgroundColor: gradeInfo.color + '20',
                          color: gradeInfo.color,
                          padding: '2px 10px',
                          borderRadius: '12px',
                          border: `1px solid ${gradeInfo.color}30`
                        }}>
                          {result.grade}
                        </span>
                      </td>
                      <td className="remark-cell">{result.teacher_remarks || 'N/A'}</td>
                      <td className="remark-cell admin-remark">{result.admin_remarks || 'Pending'}</td>
                      <td>
                        <button 
                          className="btn-add-remark"
                          onClick={() => {
                            setSelectedStudent(result);
                            setAdminRemark(result.admin_remarks || '');
                            setShowRemarkModal(true);
                          }}
                          title="Add Admin Remark"
                        >
                          ✏️
                        </button>
                        <button 
                          className="btn-ai-remark"
                          onClick={() => handleAIGenerateRemark(result)}
                          disabled={generatingAI || creditBalance < CREDIT_COST_PER_REMARK}
                          title={`Generate AI Remark (Cost: ${CREDIT_COST_PER_REMARK} credit)`}
                        >
                          🤖
                        </button>
                        <button 
                          className="btn-view-report"
                          onClick={() => handleViewReportCard(result)}
                          title="View Report Card"
                        >
                          📄
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {students.length > 0 && results.length === 0 && !compiling && (
        <div className="empty-state">
          <div className="empty-icon">📊</div>
          <p>Click "Compile Results" to generate the report</p>
          <p className="empty-sub">This will aggregate all subject scores for each student</p>
        </div>
      )}

      {students.length === 0 && !compiling && (
        <div className="empty-state">
          <div className="empty-icon">👨‍🎓</div>
          <p>No students found in this class</p>
          <p className="empty-sub">Please select a different class or contact your administrator</p>
        </div>
      )}

      {/* Remark Modal */}
      {showRemarkModal && selectedStudent && (
        <div className="modal-overlay" onClick={() => setShowRemarkModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>✏️ Admin Remark - {selectedStudent.student_name}</h3>
              <button className="modal-close" onClick={() => setShowRemarkModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="student-info">
                <p><strong>Class:</strong> {selectedStudent.class_name || 'N/A'}</p>
                <p><strong>Total Score:</strong> {selectedStudent.total_score}</p>
                <p><strong>Average:</strong> {selectedStudent.average}%</p>
                <p><strong>Grade:</strong> {selectedStudent.grade}</p>
                <p><strong>Position:</strong> {selectedStudent.position}</p>
                <p><strong>Teacher's Remark:</strong> {selectedStudent.teacher_remarks || 'N/A'}</p>
              </div>
              <div className="remark-input">
                <label>Admin Remark</label>
                <textarea
                  value={adminRemark}
                  onChange={(e) => setAdminRemark(e.target.value)}
                  placeholder="Enter your remark for this student..."
                  rows={4}
                />
              </div>
              <button 
                className="btn-ai-generate"
                onClick={() => handleAIGenerateRemark(selectedStudent)}
                disabled={generatingAI || creditBalance < CREDIT_COST_PER_REMARK}
              >
                🤖 Generate AI Remark ({CREDIT_COST_PER_REMARK} credit)
              </button>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowRemarkModal(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleSaveAdminRemark}>💾 Save Remark</button>
            </div>
          </div>
        </div>
      )}

      {/* Report Card Modal */}
      {showReportCard && selectedStudent && (
        <ReportCardModal 
          student={selectedStudent}
          onClose={() => setShowReportCard(false)}
          session={sessions.find(s => s.id === selectedSession)}
          term={selectedTerm}
          classInfo={classes.find(c => c.id === selectedClass)}
          template={template}
          schoolSettings={schoolSettings}
          generatingPDF={generatingPDF}
          setGeneratingPDF={setGeneratingPDF}
        />
      )}
    </div>
  );
};

// ============================================
// REPORT CARD MODAL
// ============================================

interface ReportCardModalProps {
  student: CompiledResult;
  onClose: () => void;
  session: any;
  term: string;
  classInfo: any;
  template: Template | null;
  schoolSettings: SchoolSettings | null;
  generatingPDF: boolean;
  setGeneratingPDF: (value: boolean) => void;
}

const ReportCardModal = ({ 
  student, 
  onClose, 
  session, 
  term, 
  classInfo, 
  template, 
  schoolSettings,
  generatingPDF,
  setGeneratingPDF
}: ReportCardModalProps) => {
  const primaryColor = template?.theme?.primaryColor || '#1a365d';

  const handlePDFExport = async () => {
    setGeneratingPDF(true);
    try {
      const reportContent = buildReportCardHTML(student, session, term, classInfo, template, schoolSettings);
      
      const printWindow = window.open('', '_blank', 'width=800,height=600');
      if (!printWindow) {
        alert('Please allow popups to download PDF');
        setGeneratingPDF(false);
        return;
      }
      
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Report Card - ${student.student_name}</title>
            <style>
              * { margin: 0; padding: 0; box-sizing: border-box; }
              body { 
                font-family: 'Times New Roman', Times, serif; 
                padding: 20px; 
                background: white;
                max-width: 210mm;
                margin: 0 auto;
              }
              .report-card {
                max-width: 800px;
                margin: 0 auto;
                padding: 20px;
                background: white;
              }
              .report-header {
                border-bottom: 3px solid ${primaryColor};
                padding-bottom: 12px;
                margin-bottom: 16px;
              }
              .report-header-content {
                display: flex;
                align-items: center;
                gap: 16px;
              }
              .report-logo {
                width: 60px;
                height: 60px;
                object-fit: contain;
              }
              .report-school-info h1 {
                font-size: 20px;
                color: ${primaryColor};
                margin: 0;
              }
              .report-motto {
                font-style: italic;
                font-size: 12px;
                color: ${primaryColor};
                margin: 2px 0;
              }
              .report-address {
                font-size: 10px;
                color: #475569;
              }
              .report-contact {
                font-size: 10px;
                color: #6b7a8f;
              }
              .report-title {
                background: ${primaryColor};
                color: white;
                padding: 6px 12px;
                border-radius: 4px;
                text-align: center;
                font-weight: 700;
                font-size: 14px;
                margin-top: 8px;
              }
              .student-info-section {
                padding: 8px 12px;
                background: #f8fafc;
                border-radius: 6px;
                margin-bottom: 12px;
                border: 1px solid #e5e7eb;
              }
              .info-grid {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 2px 20px;
              }
              .info-row {
                display: flex;
                justify-content: space-between;
                font-size: 11px;
                padding: 2px 0;
                border-bottom: 1px dashed #f1f5f9;
              }
              .info-row:last-child { border-bottom: none; }
              .info-label { color: #6b7a8f; font-weight: 600; }
              .info-value { font-weight: 500; }
              .performance-summary {
                display: grid;
                grid-template-columns: repeat(5, 1fr);
                gap: 6px;
                padding: 8px 12px;
                background: ${primaryColor}10;
                border-radius: 6px;
                margin-bottom: 12px;
                border: 1px solid ${primaryColor}30;
              }
              .perf-item { text-align: center; }
              .perf-label { font-size: 8px; color: #6b7a8f; text-transform: uppercase; letter-spacing: 0.5px; display: block; }
              .perf-value { font-size: 14px; font-weight: 700; display: block; }
              .results-table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 12px; }
              .results-table th { 
                background: ${primaryColor}; 
                color: white; 
                padding: 4px 8px; 
                text-align: left;
                font-size: 10px;
              }
              .results-table td { padding: 3px 8px; border-bottom: 1px solid #e5e7eb; }
              .results-table tfoot td { font-weight: 700; padding: 4px 8px; background: #f8fafc; }
              .remarks-section {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 8px;
                margin-top: 8px;
              }
              .remark-block {
                padding: 6px 10px;
                background: #f8fafc;
                border-radius: 4px;
                border-left: 3px solid ${primaryColor};
              }
              .remark-block h4 { font-size: 10px; color: ${primaryColor}; margin: 0 0 2px 0; }
              .remark-block p { font-size: 9px; margin: 0; line-height: 1.4; font-style: italic; }
              .footer { margin-top: 8px; padding-top: 6px; border-top: 1px solid #e5e7eb; font-size: 8px; color: #6b7a8f; text-align: center; }
              
              @media print {
                body { padding: 0; }
                .report-card { padding: 10px; }
              }
            </style>
          </head>
          <body>
            ${reportContent}
            <script>
              window.onload = function() {
                setTimeout(function() {
                  window.print();
                }, 500);
              }
            <\/script>
          </body>
        </html>
      `);
      printWindow.document.close();
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setGeneratingPDF(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="report-card-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>📄 Report Card</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="report-card-content">
          <div
            className="report-card-preview"
            dangerouslySetInnerHTML={{
              __html: buildReportCardHTML(student, session, term, classInfo, template, schoolSettings),
            }}
          />

          <div className="modal-footer">
            <button className="btn-secondary" onClick={onClose}>Close</button>
            <button 
              className="btn-primary" 
              onClick={handlePDFExport} 
              disabled={generatingPDF}
            >
              {generatingPDF ? '⏳ Generating...' : '📥 Download PDF'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================
// BUILD REPORT CARD HTML
// ============================================
//
// Renders one of three layouts depending on `term`:
//   - 'first'  → single-column score sheet (Term 1 only)
//   - 'second' → single-column score sheet (Term 2 only)
//   - 'third'  → 3-term cumulative table with T1 | T2 | T3 | Avg | Grade
//
// `historicalTerms` is optional. When present, it must contain the
// T1 and T2 totals per subject so the third-term card can render them.
// Pass it from CompileResults when you want a full session report.
//
// Example:
//   buildReportCardHTML(student, session, 'third', classInfo, template, settings, {
//     term1: { 'math-uuid': 78, 'eng-uuid': 65, ... },
//     term2: { 'math-uuid': 82, 'eng-uuid': 70, ... },
//   })
//
// ============================================

interface HistoricalTerms {
  term1?: Record<string, number>; // subject_id -> total_score
  term2?: Record<string, number>;
}

const buildReportCardHTML = (
  student: CompiledResult,
  session: any,
  term: string,
  classInfo: any,
  template: Template | null,
  schoolSettings: SchoolSettings | null,
  historicalTerms?: HistoricalTerms
): string => {
  const primaryColor = template?.theme?.primaryColor || '#1a365d';
  const fontFamily = template?.theme?.fontFamily || 'Times New Roman';
  const numCAs = template?.ca_config?.numberOfCAs || 3;
  const caWeights = template?.ca_config?.caWeights || [];
  const examSplitEnabled = template?.ca_config?.examSplitEnabled || false;
  const examMcqWeight = template?.ca_config?.examMcqWeight || 0;
  const examTheoryWeight = template?.ca_config?.examTheoryWeight || 0;

  const isThirdTerm = term === 'third';
  const termLabel =
    term === 'first' ? 'First Term'
    : term === 'second' ? 'Second Term'
    : term === 'third' ? 'Third Term'
    : term;

  // ------------------------------------------------------------------
  // Grade / performance helpers
  // ------------------------------------------------------------------
  const gradeFromScore = (score: number): string => {
    if (template?.grading_scale && template.grading_scale.length > 0) {
      for (const level of template.grading_scale) {
        if (score >= level.min && score <= level.max) return level.grade;
      }
      return 'F';
    }
    if (score >= 70) return 'A';
    if (score >= 60) return 'B';
    if (score >= 50) return 'C';
    if (score >= 40) return 'D';
    return 'F';
  };

  const gradeColor = (grade: string): string => {
    if (grade === 'A') return '#166534';
    if (grade === 'B') return '#1a7a3a';
    if (grade === 'C') return '#92400e';
    if (grade === 'D') return '#991b1b';
    return '#991b1b';
  };

  const getPerformanceLabel = (average: number): { label: string; color: string } => {
    if (average >= 70) return { label: 'Excellent', color: '#166534' };
    if (average >= 60) return { label: 'Good', color: '#1a7a3a' };
    if (average >= 50) return { label: 'Average', color: '#92400e' };
    if (average >= 40) return { label: 'Below Average', color: '#991b1b' };
    return { label: 'Fail', color: '#991b1b' };
  };

  const perf = getPerformanceLabel(student.average);

  // ------------------------------------------------------------------
  // Compute per-subject session averages for third term
  // ------------------------------------------------------------------
  const subjectSessionAverages: Record<string, number> = {};
  if (isThirdTerm) {
    student.subjects.forEach((s) => {
      const t1 = historicalTerms?.term1?.[s.subject_id];
      const t2 = historicalTerms?.term2?.[s.subject_id];
      const t3 = s.total_score;
      const present = [t1, t2, t3].filter((v) => typeof v === 'number') as number[];
      subjectSessionAverages[s.subject_id] =
        present.length > 0
          ? Math.round(present.reduce((a, b) => a + b, 0) / present.length)
          : 0;
    });
  }

  const sessionAverageOverall = isThirdTerm
    ? Math.round(
        Object.values(subjectSessionAverages).reduce((a, b) => a + b, 0) /
          Math.max(1, Object.values(subjectSessionAverages).length)
      )
    : student.average;

  const sessionGradeOverall = isThirdTerm
    ? gradeFromScore(sessionAverageOverall)
    : student.grade;

  // ------------------------------------------------------------------
  // Build header block
  // ------------------------------------------------------------------
  const header = `
    <div class="report-header">
      <div class="report-header-content">
        ${schoolSettings?.logo_url ? `<img src="${schoolSettings.logo_url}" alt="School Logo" class="report-logo" />` : ''}
        <div class="report-school-info">
          <h1>${schoolSettings?.school_name || 'School'}</h1>
          ${schoolSettings?.motto ? `<p class="report-motto">${schoolSettings.motto}</p>` : ''}
          ${schoolSettings?.address ? `<p class="report-address">${schoolSettings.address}</p>` : ''}
          <div class="report-contact">
            ${schoolSettings?.phone ? `<span>📞 ${schoolSettings.phone}</span>` : ''}
            ${schoolSettings?.email ? `<span>✉️ ${schoolSettings.email}</span>` : ''}
          </div>
        </div>
      </div>
      <div class="report-title">${session?.name || 'N/A'} — ${termLabel}${isThirdTerm ? ' (Cumulative)' : ''}</div>
    </div>
  `;

  // ------------------------------------------------------------------
  // Build student info block
  // ------------------------------------------------------------------
  const studentInfo = `
    <div class="student-info-section">
      <div class="info-grid">
        <div class="info-row"><span class="info-label">Name of Student</span><span class="info-value"><strong>${student.student_name}</strong></span></div>
        <div class="info-row"><span class="info-label">Reg. No.</span><span class="info-value">${student.student_id_number}</span></div>
        <div class="info-row"><span class="info-label">Class</span><span class="info-value">${classInfo?.name || 'N/A'}</span></div>
        <div class="info-row"><span class="info-label">Session</span><span class="info-value">${session?.name || 'N/A'}</span></div>
        <div class="info-row"><span class="info-label">Term</span><span class="info-value">${termLabel}</span></div>
      </div>
    </div>
  `;

  // ------------------------------------------------------------------
  // Build performance summary strip
  // ------------------------------------------------------------------
  const performanceSummary = `
    <div class="performance-summary">
      <div class="perf-item"><span class="perf-label">${isThirdTerm ? 'Session Total' : 'Total Score'}</span><span class="perf-value" style="color:${primaryColor}">${student.total_score}</span></div>
      <div class="perf-item"><span class="perf-label">${isThirdTerm ? 'Session Avg' : 'Average'}</span><span class="perf-value" style="color:${primaryColor}">${sessionAverageOverall}%</span></div>
      <div class="perf-item"><span class="perf-label">Position</span><span class="perf-value" style="color:${primaryColor}">${student.position}</span></div>
      <div class="perf-item"><span class="perf-label">Grade</span><span class="perf-value" style="color:${gradeColor(sessionGradeOverall)}">${sessionGradeOverall}</span></div>
      <div class="perf-item"><span class="perf-label">Performance</span><span class="perf-value" style="color:${perf.color}">${perf.label}</span></div>
    </div>
  `;

  // ------------------------------------------------------------------
  // Build the results table — different for 1st/2nd vs. 3rd term
  // ------------------------------------------------------------------
  let resultsTable = '';

  if (isThirdTerm) {
    // ---------- THREE-TERM CUMULATIVE TABLE ----------
    resultsTable = `
      <table class="results-table">
        <thead>
          <tr>
            <th>Subject</th>
            <th style="text-align:center;">Term 1</th>
            <th style="text-align:center;">Term 2</th>
            <th style="text-align:center;">Term 3</th>
            <th style="text-align:center;">Session Avg</th>
            <th style="text-align:center;">Grade</th>
            ${template?.layout?.showSubjectPosition ? '<th style="text-align:center;">Pos</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${student.subjects.map((subject: any, idx: number) => {
            const t1 = historicalTerms?.term1?.[subject.subject_id];
            const t2 = historicalTerms?.term2?.[subject.subject_id];
            const t3 = subject.total_score;
            const avg = subjectSessionAverages[subject.subject_id] ?? 0;
            const g = gradeFromScore(avg);
            const gc = gradeColor(g);

            const cell = (v: number | undefined) =>
              typeof v === 'number' ? v.toString() : '<span class="missing">—</span>';

            return `
              <tr>
                <td>${subject.subject_name}</td>
                <td style="text-align:center;">${cell(t1)}</td>
                <td style="text-align:center;">${cell(t2)}</td>
                <td style="text-align:center;">${cell(t3)}</td>
                <td style="text-align:center;font-weight:700;color:${primaryColor}">${avg}</td>
                <td style="text-align:center;"><span style="color:${gc};font-weight:bold;">${g}</span></td>
                ${template?.layout?.showSubjectPosition ? `<td style="text-align:center;">${idx + 1}</td>` : ''}
              </tr>
            `;
          }).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td><strong>SESSION SUMMARY</strong></td>
            <td colspan="3"></td>
            <td style="text-align:center;font-weight:700;color:${primaryColor}">${sessionAverageOverall}%</td>
            <td style="text-align:center;font-weight:700;color:${gradeColor(sessionGradeOverall)}">${sessionGradeOverall}</td>
            ${template?.layout?.showSubjectPosition ? `<td style="text-align:center;">${student.position}</td>` : ''}
          </tr>
        </tfoot>
      </table>
    `;
  } else {
    // ---------- SINGLE-TERM TABLE (Term 1 or Term 2) ----------
    resultsTable = `
      <table class="results-table">
        <thead>
          <tr>
            <th>Subject</th>
            ${Array.from({ length: numCAs }, (_, i) => `<th style="text-align:center;font-size:9px;">CA${i + 1}</th>`).join('')}
            <th style="text-align:center;">Total CA</th>
            ${examSplitEnabled ? `<th style="text-align:center;">MCQ</th><th style="text-align:center;">Theory</th>` : `<th style="text-align:center;">Exam</th>`}
            <th style="text-align:center;">Total</th>
            <th style="text-align:center;">Grade</th>
            ${template?.layout?.showSubjectPosition ? '<th style="text-align:center;">Pos</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${student.subjects.map((subject: any, idx: number) => {
            const gc = gradeColor(subject.grade);
            return `
              <tr>
                <td>${subject.subject_name}</td>
                ${Array.from({ length: numCAs }, (_, i) =>
                  `<td style="text-align:center;">${Math.round(((subject.total_ca || 0) * (caWeights[i] || 0)) / 100)}</td>`
                ).join('')}
                <td style="text-align:center;font-weight:600;">${subject.total_ca}</td>
                ${examSplitEnabled
                  ? `
                    <td style="text-align:center;">${Math.round((subject.exam_score * (examMcqWeight || 50)) / 100)}</td>
                    <td style="text-align:center;">${Math.round((subject.exam_score * (examTheoryWeight || 50)) / 100)}</td>
                  `
                  : `<td style="text-align:center;">${subject.exam_score}</td>`}
                <td style="text-align:center;font-weight:700;color:${primaryColor}">${subject.total_score}</td>
                <td style="text-align:center;"><span style="color:${gc};font-weight:bold;">${subject.grade}</span></td>
                ${template?.layout?.showSubjectPosition ? `<td style="text-align:center;">${idx + 1}</td>` : ''}
              </tr>
            `;
          }).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td><strong>SUMMARY</strong></td>
            ${Array.from({ length: numCAs }, () => '<td></td>').join('')}
            <td style="text-align:center;color:${primaryColor}">${student.total_score}</td>
            ${examSplitEnabled ? '<td></td><td></td>' : '<td></td>'}
            <td style="text-align:center;color:${primaryColor}">${student.average}%</td>
            <td style="text-align:center;color:${primaryColor}">${student.grade}</td>
            ${template?.layout?.showSubjectPosition ? `<td style="text-align:center;">${student.position}</td>` : ''}
          </tr>
          ${template?.layout?.showClassAverage
            ? `
              <tr>
                <td><span style="font-weight:600;">Class Average</span></td>
                ${Array.from({ length: numCAs }, () => '<td></td>').join('')}
                <td></td>
                ${examSplitEnabled ? '<td></td><td></td>' : '<td></td>'}
                <td style="text-align:center;font-weight:600;">${student.class_average}%</td>
                <td></td>
                ${template?.layout?.showSubjectPosition ? '<td></td>' : ''}
              </tr>
            `
            : ''}
        </tfoot>
      </table>
    `;
  }

  // ------------------------------------------------------------------
  // Remarks
  // ------------------------------------------------------------------
  const remarksSection = `
    <div class="remarks-section">
      <div class="remark-block">
        <h4>👨‍🏫 Teacher's Comment</h4>
        <p>${student.teacher_remarks || '—'}</p>
      </div>
      <div class="remark-block">
        <h4>👨‍🎓 Admin's Comment</h4>
        <p>${student.admin_remarks || 'Pending approval'}</p>
      </div>
    </div>
  `;

  // ------------------------------------------------------------------
  // Footer
  // ------------------------------------------------------------------
  const footer = `
    <div class="footer">
      Generated: ${new Date().toLocaleDateString()} · Template: ${template?.name || 'Default'}
      ${isThirdTerm ? ` · Terms combined: ${[historicalTerms?.term1 && 'T1', historicalTerms?.term2 && 'T2', 'T3'].filter(Boolean).join(' + ')}` : ''}
    </div>
  `;

  return `
    <div class="report-card" style="font-family: ${fontFamily};">
      ${header}
      ${studentInfo}
      ${performanceSummary}
      ${resultsTable}
      ${remarksSection}
      ${footer}
    </div>
  `;
};