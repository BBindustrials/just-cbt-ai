/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../../services/supabase/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { MarkdownRenderer } from '../../components/common/MarkdownRenderer';
import './ExamManager.css';

interface Exam {
  id: string;
  title: string;
  description: string;
  course_code: string;
  exam_type: 'quiz' | 'Assignment' | 'test' | 'practice' | 'Exam';
  total_questions: number;
  mcq_count: number;
  theory_count: number;
  time_limit_minutes: number;
  grading_mode: 'auto' | 'manual' | 'hybrid';
  shuffle_questions: boolean;
  shuffle_options: boolean;
  multiple_versions: boolean;
  status: 'draft' | 'published' | 'active' | 'closed' | 'archived';
  exam_window_start: string;
  exam_window_end: string;
  created_at: string;
  exam_category?: 'mcq' | 'theory';
  credit_cost_per_student?: number;
}

interface Question {
  id: string;
  question_text: string;
  question_type: 'MCQ' | 'Theory';
  difficulty: string;
  topic: string;
  marks: number;
  option_a?: string;
  option_b?: string;
  option_c?: string;
  option_d?: string;
  correct_answer?: string;
  explanation?: string;
  model_answer?: string;
}

interface ExamManagerProps {
  institutionId: string;
  subjects: string[];
  creditBalance: number;
  onCreditChange: () => void;
}

const CREDIT_COST_PER_THEORY_STUDENT = 1; // 1 credit per student for theory

export const ExamManager: React.FC<ExamManagerProps> = ({
  institutionId,
  creditBalance,
  onCreditChange,
}) => {
  const { user } = useAuth();

  // ============ STATE ============
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [previewQuestions, setPreviewQuestions] = useState<Question[]>([]);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(
    null
  );

  // Available questions for selection
  const [availableQuestions, setAvailableQuestions] = useState<Question[]>([]);
  const [filteredAvailableQuestions, setFilteredAvailableQuestions] = useState<
    Question[]
  >([]);
  const [selectedQuestions, setSelectedQuestions] = useState<
    { question: Question; customMarks: number }[]
  >([]);
  const [questionFilter, setQuestionFilter] = useState({
    search: '',
    type: 'all',
    difficulty: 'all',
    topic: 'all',
  });

  // Exam form state
  // NOTE: time_limit_minutes is stored as a STRING so the input can be
  // fully cleared by the user. It is parsed to a number when needed.
  const [examForm, setExamForm] = useState({
    title: '',
    description: '',
    course_code: '',
    exam_type: 'quiz' as 'quiz' | 'Assignment' | 'test' | 'practice' | 'Exam',
    time_limit_minutes: '60',
    grading_mode: 'auto' as 'auto' | 'manual' | 'hybrid',
    shuffle_questions: true,
    shuffle_options: true,
    multiple_versions: false,
    exam_window_start: '',
    exam_window_end: '',
    exam_category: 'mcq' as 'mcq' | 'theory',
  });

  // Selected classes/courses for exam
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [availableClasses, setAvailableClasses] = useState<
    { id: string; name: string }[]
  >([]);
  const [classStudents, setClassStudents] = useState<
    { classId: string; count: number }[]
  >([]);

  // Credit cost calculation
  const [creditCost, setCreditCost] = useState<{
    total: number;
    perStudent: number;
    studentsCount: number;
  }>({
    total: 0,
    perStudent: 0,
    studentsCount: 0,
  });

  // Ref to prevent duplicate loading
  const loadingRef = useRef(false);

  // ============================================
  // LOAD DATA
  // ============================================

  const loadExams = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('exams')
        .select('*')
        .eq('institution_id', institutionId)
        .eq('created_by', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setExams(data || []);
    } catch (error: any) {
      console.error('Error loading exams:', error);
      showMessage('error', `Failed to load exams: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }, [institutionId, user?.id]);

  const loadQuestions = useCallback(async () => {
    if (!institutionId || !user?.id) return;
    try {
      const { data: mcqData, error: mcqError } = await supabase
        .from('mcq_questions')
        .select('*')
        .eq('institution_id', institutionId)
        .eq('created_by', user.id)
        .eq('is_approved', true);

      if (mcqError) throw mcqError;

      const { data: theoryData, error: theoryError } = await supabase
        .from('theory_questions')
        .select('*')
        .eq('institution_id', institutionId)
        .eq('created_by', user.id)
        .eq('is_approved', true);

      if (theoryError) throw theoryError;

      const allQuestions: Question[] = [
        ...(mcqData || []).map((q: any) => ({
          ...q,
          question_type: 'MCQ' as const,
        })),
        ...(theoryData || []).map((q: any) => ({
          ...q,
          question_type: 'Theory' as const,
        })),
      ];

      setAvailableQuestions(allQuestions);
      filterQuestionsByCategory(allQuestions, examForm.exam_category);
    } catch (error: any) {
      console.error('Error loading questions:', error);
      showMessage('error', `Failed to load questions: ${error.message}`);
    }
  }, [institutionId, user?.id]);

  const filterQuestionsByCategory = (
    questions: Question[],
    category: 'mcq' | 'theory'
  ) => {
    let filtered = questions;
    if (category === 'mcq') {
      filtered = questions.filter((q) => q.question_type === 'MCQ');
    } else if (category === 'theory') {
      filtered = questions.filter((q) => q.question_type === 'Theory');
    }
    setFilteredAvailableQuestions(filtered);
  };

  useEffect(() => {
    if (availableQuestions.length > 0) {
      filterQuestionsByCategory(availableQuestions, examForm.exam_category);
    }
  }, [examForm.exam_category, availableQuestions]);

  const loadClasses = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('classes')
        .select('id, name')
        .eq('institution_id', institutionId)
        .order('name', { ascending: true });

      if (error) throw error;
      setAvailableClasses(data || []);
    } catch (error: any) {
      console.error('Error loading classes:', error);
    }
  }, [institutionId]);

  const loadClassStudents = useCallback(async () => {
    if (!institutionId || selectedClasses.length === 0) {
      setClassStudents([]);
      setCreditCost({ total: 0, perStudent: 0, studentsCount: 0 });
      return;
    }

    try {
      const { data, error } = await supabase
        .from('students')
        .select('class_id, id')
        .eq('institution_id', institutionId)
        .eq('is_active', true)
        .in('class_id', selectedClasses);

      if (error) throw error;

      const counts: Record<string, number> = {};
      (data || []).forEach((s: any) => {
        if (s.class_id) {
          counts[s.class_id] = (counts[s.class_id] || 0) + 1;
        }
      });

      const classCounts = selectedClasses.map((classId) => ({
        classId,
        count: counts[classId] || 0,
      }));

      setClassStudents(classCounts);

      const totalStudents = classCounts.reduce((sum, c) => sum + c.count, 0);
      const theoryCount = selectedQuestions.filter(
        (item) => item.question.question_type === 'Theory'
      ).length;
      const isTheoryExam = examForm.exam_category === 'theory';
      const perStudent =
        isTheoryExam && theoryCount > 0 ? CREDIT_COST_PER_THEORY_STUDENT : 0;
      const total = totalStudents * perStudent;

      setCreditCost({
        total,
        perStudent,
        studentsCount: totalStudents,
      });
    } catch (error: any) {
      console.error('Error loading class students:', error);
    }
  }, [
    institutionId,
    selectedClasses,
    selectedQuestions,
    examForm.exam_category,
  ]);

  useEffect(() => {
    loadExams();
    loadQuestions();
    loadClasses();
  }, [institutionId]);

  useEffect(() => {
    loadClassStudents();
  }, [selectedClasses, selectedQuestions, examForm.exam_category]);

  // ============================================
  // HELPERS
  // ============================================

  const showMessage = (type: string, text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  const getStatusBadge = (status: string) => {
    // Deep-blue theme statuses
    const badges: Record<string, string> = {
      draft: 'status-draft',
      published: 'status-published',
      active: 'status-active',
      closed: 'status-closed',
      archived: 'status-archived',
    };
    return badges[status] || 'status-draft';
  };

  const getExamTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      quiz: '📝 Quiz',
      Assignment: '📊 Assignment',
      test: '🧪 Test',
      practice: '📚 Practice',
      Exam: '📝 Exam',
    };
    return labels[type] || type;
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      draft: '📝 Draft',
      published: '📤 Published',
      active: '✅ Active',
      closed: '🔒 Closed',
      archived: '📦 Archived',
    };
    return labels[status] || status;
  };

  const getExamCategoryLabel = (category: string) => {
    const labels: Record<string, string> = {
      mcq: '📝 MCQ (FREE)',
      theory: '📄 Theory (AI Credits)',
    };
    return labels[category] || category;
  };

  const getExamCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      mcq: 'badge-success',
      theory: 'badge-warning',
    };
    return colors[category] || 'badge-secondary';
  };

  // ============================================
  // CREDIT DEDUCTION (Institution-based)
  // ============================================
  const deductInstitutionCredits = async (
    amount: number,
    description: string
  ): Promise<boolean> => {
    if (!institutionId || !user?.id) return false;
    if (amount <= 0) return true;

    try {
      const { data: creditData, error: fetchError } = await supabase
        .from('credits')
        .select('balance, lifetime_used')
        .eq('institution_id', institutionId)
        .maybeSingle();

      if (fetchError) throw fetchError;
      if (!creditData) {
        showMessage('error', 'No credit record found for your institution.');
        return false;
      }

      if (creditData.balance < amount) {
        showMessage(
          'error',
          `❌ Insufficient credits. Need ${amount}, have ${creditData.balance}.`
        );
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

      await supabase.from('credit_transactions').insert({
        institution_id: institutionId,
        user_id: user.id,
        amount: -amount,
        balance_after: newBalance,
        type: 'usage',
        description,
      });

      onCreditChange();
      return true;
    } catch (error) {
      console.error('Error deducting credits:', error);
      showMessage('error', 'Failed to deduct credits.');
      return false;
    }
  };

  // ============================================
  // PUBLISH EXAM
  // ============================================

  const handlePublishExam = async (examId: string) => {
    if (
      !confirm(
        'Are you sure you want to publish this exam? Students will be able to access it once published.'
      )
    ) {
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase
        .from('exams')
        .update({
          status: 'published',
          published_at: new Date().toISOString(),
        })
        .eq('id', examId);

      if (error) throw error;

      showMessage(
        'success',
        '✅ Exam published successfully! Students can now access it.'
      );
      await loadExams();
    } catch (error: any) {
      console.error('Error publishing exam:', error);
      showMessage('error', `Failed to publish exam: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ============================================
  // DELETE EXAM
  // ============================================

  const handleDeleteExam = async (examId: string, examTitle: string) => {
    if (
      !confirm(
        `Are you sure you want to delete "${examTitle}"? This action cannot be undone.`
      )
    ) {
      return;
    }

    setLoading(true);
    try {
      const { error: questionsError } = await supabase
        .from('exam_questions')
        .delete()
        .eq('exam_id', examId);

      if (questionsError) throw questionsError;

      const { error: classError } = await supabase
        .from('exam_class_assignments')
        .delete()
        .eq('exam_id', examId);

      if (classError) throw classError;

      const { error } = await supabase.from('exams').delete().eq('id', examId);

      if (error) throw error;

      showMessage('success', '✅ Exam deleted successfully.');
      await loadExams();
    } catch (error: any) {
      console.error('Error deleting exam:', error);
      showMessage('error', `Failed to delete exam: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ============================================
  // DUPLICATE EXAM
  // ============================================

  const handleDuplicateExam = async (examId: string) => {
    setLoading(true);
    try {
      const { data: examData, error: examError } = await supabase
        .from('exams')
        .select('*')
        .eq('id', examId)
        .single();

      if (examError) throw examError;

      const { data: questionsData, error: questionsError } = await supabase
        .from('exam_questions')
        .select('question_id, question_type, marks, order_index')
        .eq('exam_id', examId);

      if (questionsError) throw questionsError;

      const { data: newExam, error: createError } = await supabase
        .from('exams')
        .insert({
          institution_id: institutionId,
          created_by: user?.id,
          title: `${examData.title} (Copy)`,
          description: examData.description,
          course_code: examData.course_code,
          exam_type: examData.exam_type,
          total_questions: examData.total_questions,
          mcq_count: examData.mcq_count,
          theory_count: examData.theory_count,
          time_limit_minutes: examData.time_limit_minutes,
          grading_mode: examData.grading_mode,
          shuffle_questions: examData.shuffle_questions,
          shuffle_options: examData.shuffle_options,
          multiple_versions: examData.multiple_versions,
          status: 'draft',
          exam_category: examData.exam_category || 'mcq',
          credit_cost_per_student: examData.credit_cost_per_student || 0,
        })
        .select()
        .single();

      if (createError) throw createError;

      if (questionsData && questionsData.length > 0) {
        const newQuestions = questionsData.map((q: any) => ({
          exam_id: newExam.id,
          question_id: q.question_id,
          question_type: q.question_type,
          marks: q.marks,
          order_index: q.order_index,
        }));

        const { error: insertError } = await supabase
          .from('exam_questions')
          .insert(newQuestions);

        if (insertError) throw insertError;
      }

      showMessage('success', '✅ Exam duplicated successfully!');
      await loadExams();
    } catch (error: any) {
      console.error('Error duplicating exam:', error);
      showMessage('error', `Failed to duplicate exam: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ============================================
  // CLOSE EXAM
  // ============================================

  const handleCloseExam = async (examId: string) => {
    if (
      !confirm(
        'Are you sure you want to close this exam? Students will no longer be able to access it.'
      )
    ) {
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase
        .from('exams')
        .update({
          status: 'closed',
          closed_at: new Date().toISOString(),
        })
        .eq('id', examId);

      if (error) throw error;

      showMessage('success', '✅ Exam closed successfully.');
      await loadExams();
    } catch (error: any) {
      console.error('Error closing exam:', error);
      showMessage('error', `Failed to close exam: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ============================================
  // EDIT EXAM
  // ============================================

  const handleEditExam = async (exam: Exam) => {
    if (loadingRef.current) return;
    loadingRef.current = true;

    setEditingExam(exam);
    setLoading(true);
    try {
      let questionsData: any[] = [];
      let rpcError = null;

      try {
        const { data, error } = await supabase.rpc(
          'get_exam_questions_with_details',
          {
            exam_id_param: exam.id,
          }
        );

        if (error) {
          rpcError = error;
          console.warn('RPC failed, using fallback:', error);
        } else {
          questionsData = data || [];
        }
      } catch (err) {
        rpcError = err;
        console.warn('RPC error, using fallback:', err);
      }

      if (rpcError || questionsData.length === 0) {
        const { data: fallbackData, error: fallbackError } = await supabase
          .from('exam_questions')
          .select('*')
          .eq('exam_id', exam.id)
          .order('order_index', { ascending: true });

        if (fallbackError) throw fallbackError;

        const processedData = await Promise.all(
          (fallbackData || []).map(async (eq: any) => {
            let qData = null;
            if (eq.question_type === 'MCQ') {
              const { data } = await supabase
                .from('mcq_questions')
                .select('*')
                .eq('id', eq.question_id)
                .maybeSingle();
              qData = data;
            } else {
              const { data } = await supabase
                .from('theory_questions')
                .select('*')
                .eq('id', eq.question_id)
                .maybeSingle();
              qData = data;
            }
            return {
              id: eq.question_id,
              question_text: qData?.question_text || '',
              question_type: eq.question_type === 'MCQ' ? 'MCQ' : 'Theory',
              difficulty: qData?.difficulty || 'Medium',
              topic: qData?.topic || '',
              marks: eq.marks || 1,
              option_a: qData?.option_a,
              option_b: qData?.option_b,
              option_c: qData?.option_c,
              option_d: qData?.option_d,
              correct_answer: qData?.correct_answer,
              explanation: qData?.explanation,
              model_answer: qData?.model_answer,
            };
          })
        );

        questionsData = processedData;
      }

      const { data: classAssignments, error: classError } = await supabase
        .from('exam_class_assignments')
        .select('class_id')
        .eq('exam_id', exam.id);

      if (classError) {
        console.warn('Error loading class assignments:', classError);
      }

      const assignedClassIds = [
        ...new Set((classAssignments || []).map((ca: any) => ca.class_id)),
      ];

      setExamForm({
        title: exam.title,
        description: exam.description || '',
        course_code: exam.course_code || '',
        exam_type: exam.exam_type,
        // Store as string so it can be freely edited/cleared
        time_limit_minutes: String(exam.time_limit_minutes ?? 60),
        grading_mode: exam.grading_mode,
        shuffle_questions: exam.shuffle_questions,
        shuffle_options: exam.shuffle_options,
        multiple_versions: exam.multiple_versions,
        exam_window_start: exam.exam_window_start || '',
        exam_window_end: exam.exam_window_end || '',
        exam_category: exam.exam_category || 'mcq',
      });

      setSelectedClasses(assignedClassIds);

      const uniqueQuestionMap = new Map<
        string,
        { question: Question; mark: number }
      >();
      questionsData.forEach((q: any) => {
        const questionId = q.question_id || q.id;
        if (questionId && !uniqueQuestionMap.has(questionId)) {
          uniqueQuestionMap.set(questionId, {
            question: {
              id: questionId,
              question_text: q.question_text || '',
              question_type: q.question_type === 'MCQ' ? 'MCQ' : 'Theory',
              difficulty: q.difficulty || 'Medium',
              topic: q.topic || '',
              marks: q.marks || 1,
              option_a: q.option_a,
              option_b: q.option_b,
              option_c: q.option_c,
              option_d: q.option_d,
              correct_answer: q.correct_answer,
              explanation: q.explanation,
              model_answer: q.model_answer,
            },
            mark: q.marks || 1,
          });
        }
      });

      const selectedQuestionsList = Array.from(
        uniqueQuestionMap.values()
      ).map((item) => ({
        question: item.question,
        customMarks: item.mark,
      }));

      setSelectedQuestions(selectedQuestionsList);
      setShowEditModal(true);
    } catch (error: any) {
      console.error('Error loading exam for edit:', error);
      showMessage(
        'error',
        `Failed to load exam for editing: ${error.message}`
      );
    } finally {
      setLoading(false);
      loadingRef.current = false;
    }
  };

  // ============================================
  // UPDATE EXAM
  // ============================================

  const handleUpdateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExam) return;
    if (!examForm.title) {
      showMessage('error', 'Please enter an exam title');
      return;
    }
    if (selectedQuestions.length === 0) {
      showMessage('error', 'Please select at least one question');
      return;
    }

    setLoading(true);
    try {
      const uniqueQuestionMap = new Map<
        string,
        { question: Question; customMarks: number }
      >();
      selectedQuestions.forEach((item) => {
        if (item.question.id && !uniqueQuestionMap.has(item.question.id)) {
          uniqueQuestionMap.set(item.question.id, item);
        }
      });

      const uniqueQuestions = Array.from(uniqueQuestionMap.values());

      const questionIds = uniqueQuestions.map((item) => item.question.id);
      const questionTypes = uniqueQuestions.map((item) =>
        item.question.question_type === 'MCQ' ? 'MCQ' : 'THEORY'
      );
      const marks = uniqueQuestions.map((item) => item.customMarks || 1);
      const uniqueClassIds = [...new Set(selectedClasses)];

      const theoryCount = uniqueQuestions.filter(
        (item) => item.question.question_type === 'Theory'
      ).length;
      const totalStudents = creditCost.studentsCount;
      const isTheoryExam = examForm.exam_category === 'theory';
      const creditCostPerStudent =
        isTheoryExam && theoryCount > 0 ? CREDIT_COST_PER_THEORY_STUDENT : 0;
      const totalCreditCost = totalStudents * creditCostPerStudent;

      // Parse time_limit_minutes safely; fall back to 60 if empty/invalid
      const parsedTimeLimit =
        parseInt(examForm.time_limit_minutes as any, 10) || 60;

      const { data: _data, error } = await supabase.rpc(
        'update_exam_with_details',
        {
          p_exam_id: editingExam.id,
          p_title: examForm.title,
          p_description: examForm.description || null,
          p_course_code: examForm.course_code || null,
          p_exam_type: examForm.exam_type,
          p_time_limit_minutes: parsedTimeLimit,
          p_grading_mode: examForm.grading_mode,
          p_shuffle_questions: examForm.shuffle_questions,
          p_shuffle_options: examForm.shuffle_options,
          p_multiple_versions: examForm.multiple_versions,
          p_exam_window_start: examForm.exam_window_start || null,
          p_exam_window_end: examForm.exam_window_end || null,
          p_question_ids: questionIds,
          p_question_types: questionTypes,
          p_marks: marks,
          p_class_ids: uniqueClassIds,
          p_assigned_by: user?.id,
          p_exam_category: examForm.exam_category,
          p_credit_cost: totalCreditCost,
        }
      );

      if (error) {
        console.error('RPC Error:', error);
        throw error;
      }

      showMessage(
        'success',
        `✅ Exam "${examForm.title}" updated successfully! (${uniqueQuestions.length} questions)`
      );
      setShowEditModal(false);
      setEditingExam(null);
      resetForm();
      await loadExams();
    } catch (error: any) {
      console.error('Error updating exam:', error);
      showMessage('error', `Failed to update exam: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ============================================
  // EXAM PREVIEW
  // ============================================

  const handlePreviewExam = async (exam: Exam) => {
    setSelectedExam(exam);
    setLoading(true);
    try {
      let questionsData: any[] = [];

      try {
        const { data, error } = await supabase.rpc(
          'get_exam_questions_with_details',
          {
            exam_id_param: exam.id,
          }
        );

        if (error) {
          const { data: fallbackData, error: fallbackError } = await supabase
            .from('exam_questions')
            .select('*')
            .eq('exam_id', exam.id)
            .order('order_index', { ascending: true });

          if (fallbackError) throw fallbackError;

          const processedData = await Promise.all(
            (fallbackData || []).map(async (eq: any) => {
              let qData = null;
              if (eq.question_type === 'MCQ') {
                const { data } = await supabase
                  .from('mcq_questions')
                  .select('*')
                  .eq('id', eq.question_id)
                  .maybeSingle();
                qData = data;
              } else {
                const { data } = await supabase
                  .from('theory_questions')
                  .select('*')
                  .eq('id', eq.question_id)
                  .maybeSingle();
                qData = data;
              }
              return {
                ...eq,
                question_text: qData?.question_text || '',
                option_a: qData?.option_a,
                option_b: qData?.option_b,
                option_c: qData?.option_c,
                option_d: qData?.option_d,
                correct_answer: qData?.correct_answer,
                explanation: qData?.explanation,
                model_answer: qData?.model_answer,
                difficulty: qData?.difficulty || 'Medium',
                topic: qData?.topic || '',
              };
            })
          );
          questionsData = processedData;
        } else {
          questionsData = data || [];
        }
      } catch (err) {
        console.warn('Preview error, using empty data:', err);
        questionsData = [];
      }

      const uniqueQuestionMap = new Map<string, any>();
      questionsData.forEach((q: any) => {
        const id = q.question_id || q.id;
        if (id && !uniqueQuestionMap.has(id)) {
          uniqueQuestionMap.set(id, q);
        }
      });

      setPreviewQuestions(Array.from(uniqueQuestionMap.values()));
      setShowPreviewModal(true);
    } catch (error: any) {
      console.error('Error loading exam preview:', error);
      showMessage('error', `Failed to load exam preview: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ============================================
  // CREATE EXAM
  // ============================================

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examForm.title) {
      showMessage('error', 'Please enter an exam title');
      return;
    }
    if (selectedQuestions.length === 0) {
      showMessage('error', 'Please select at least one question');
      return;
    }

    const theoryCount = selectedQuestions.filter(
      (item) => item.question.question_type === 'Theory'
    ).length;
    const isTheoryExam = examForm.exam_category === 'theory';
    const totalStudents = creditCost.studentsCount;
    const creditCostPerStudent =
      isTheoryExam && theoryCount > 0 ? CREDIT_COST_PER_THEORY_STUDENT : 0;
    const totalCreditCost = totalStudents * creditCostPerStudent;

    if (totalCreditCost > 0) {
      if (creditBalance < totalCreditCost) {
        showMessage(
          'error',
          `Insufficient credits! This exam requires ${totalCreditCost} credits. You have ${creditBalance}.`
        );
        return;
      }
    }

    setLoading(true);
    try {
      const uniqueQuestionMap = new Map<
        string,
        { question: Question; customMarks: number }
      >();
      selectedQuestions.forEach((item) => {
        if (item.question.id && !uniqueQuestionMap.has(item.question.id)) {
          uniqueQuestionMap.set(item.question.id, item);
        }
      });

      const uniqueQuestions = Array.from(uniqueQuestionMap.values());
      const mcqCount = uniqueQuestions.filter(
        (item) => item.question.question_type === 'MCQ'
      ).length;
      const theoryCountFinal = uniqueQuestions.filter(
        (item) => item.question.question_type === 'Theory'
      ).length;
      const totalStudentsFinal = creditCost.studentsCount;
      const creditCostPerStudentFinal =
        examForm.exam_category === 'theory' && theoryCountFinal > 0
          ? CREDIT_COST_PER_THEORY_STUDENT
          : 0;
      const totalCreditCostFinal =
        totalStudentsFinal * creditCostPerStudentFinal;

      // Parse time_limit_minutes safely; fall back to 60 if empty/invalid
      const parsedTimeLimit =
        parseInt(examForm.time_limit_minutes as any, 10) || 60;

      const { data: exam, error: examError } = await supabase
        .from('exams')
        .insert({
          institution_id: institutionId,
          created_by: user?.id,
          title: examForm.title,
          description: examForm.description || null,
          course_code: examForm.course_code || null,
          exam_type: examForm.exam_type,
          total_questions: uniqueQuestions.length,
          mcq_count: mcqCount,
          theory_count: theoryCountFinal,
          time_limit_minutes: parsedTimeLimit,
          grading_mode: examForm.grading_mode,
          shuffle_questions: examForm.shuffle_questions,
          shuffle_options: examForm.shuffle_options,
          multiple_versions: examForm.multiple_versions,
          status: 'draft',
          exam_window_start: examForm.exam_window_start || null,
          exam_window_end: examForm.exam_window_end || null,
          exam_category: examForm.exam_category,
          credit_cost_per_student: creditCostPerStudentFinal,
        })
        .select()
        .single();

      if (examError) throw examError;

      if (uniqueQuestions.length > 0) {
        const examQuestions = uniqueQuestions.map((item, index) => ({
          exam_id: exam.id,
          question_id: item.question.id,
          question_type:
            item.question.question_type === 'MCQ' ? 'MCQ' : 'THEORY',
          marks: item.customMarks || 1,
          order_index: index,
        }));

        const { error: questionsError } = await supabase
          .from('exam_questions')
          .insert(examQuestions);

        if (questionsError) throw questionsError;
      }

      if (selectedClasses.length > 0) {
        const uniqueClassIds = [...new Set(selectedClasses)];
        const classAssignments = uniqueClassIds.map((classId) => ({
          exam_id: exam.id,
          class_id: classId,
          assigned_by: user?.id,
          assigned_at: new Date().toISOString(),
        }));

        const { error: assignError } = await supabase
          .from('exam_class_assignments')
          .insert(classAssignments);

        if (assignError) {
          console.warn('Error assigning to classes:', assignError);
        }
      }

      if (totalCreditCostFinal > 0) {
        const deducted = await deductInstitutionCredits(
          totalCreditCostFinal,
          `Theory exam "${examForm.title}" assigned to ${totalStudentsFinal} students × ${creditCostPerStudentFinal} credit each`
        );

        if (!deducted) {
          showMessage(
            'warning',
            'Exam created, but credit deduction failed. Please contact support.'
          );
        } else {
          showMessage(
            'success',
            `✅ Exam created! ${totalCreditCostFinal} credits deducted.`
          );
        }
      } else {
        showMessage(
          'success',
          `✅ Exam "${examForm.title}" created successfully! (FREE)`
        );
      }

      setShowCreateModal(false);
      resetForm();
      await loadExams();
    } catch (error: any) {
      console.error('Error creating exam:', error);
      showMessage('error', `Failed to create exam: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setExamForm({
      title: '',
      description: '',
      course_code: '',
      exam_type: 'quiz',
      time_limit_minutes: '60',
      grading_mode: 'auto',
      shuffle_questions: true,
      shuffle_options: true,
      multiple_versions: false,
      exam_window_start: '',
      exam_window_end: '',
      exam_category: 'mcq',
    });
    setSelectedQuestions([]);
    setSelectedClasses([]);
    setClassStudents([]);
    setCreditCost({ total: 0, perStudent: 0, studentsCount: 0 });
    setQuestionFilter({
      search: '',
      type: 'all',
      difficulty: 'all',
      topic: 'all',
    });
  };

  // ============================================
  // QUESTION SELECTION
  // ============================================

  const toggleQuestionSelection = (question: Question) => {
    setSelectedQuestions((prev) => {
      const exists = prev.find((item) => item.question.id === question.id);
      if (exists) {
        return prev.filter((item) => item.question.id !== question.id);
      } else {
        return [...prev, { question, customMarks: 1 }];
      }
    });
  };

  const updateQuestionMarks = (questionId: string, marks: number) => {
    setSelectedQuestions((prev) =>
      prev.map((item) =>
        item.question.id === questionId
          ? { ...item, customMarks: Math.max(0, marks) }
          : item
      )
    );
  };

  const getFilteredQuestions = () => {
    const filtered = filteredAvailableQuestions.filter((q) => {
      const matchesSearch = q.question_text
        .toLowerCase()
        .includes(questionFilter.search.toLowerCase());
      const matchesDifficulty =
        questionFilter.difficulty === 'all' ||
        q.difficulty === questionFilter.difficulty;
      const matchesTopic =
        questionFilter.topic === 'all' || q.topic === questionFilter.topic;
      return matchesSearch && matchesDifficulty && matchesTopic;
    });

    const filteredIds = new Set(filtered.map((q) => q.id));
    const missingSelected = selectedQuestions
      .filter((item) => !filteredIds.has(item.question.id))
      .map((item) => item.question);

    const combined = [...filtered];
    missingSelected.forEach((q) => {
      if (!combined.some((c) => c.id === q.id)) {
        combined.push(q);
      }
    });

    return combined;
  };

  const getUniqueTopics = () => {
    const topics = new Set<string>();
    filteredAvailableQuestions.forEach((q) => {
      if (q.topic) topics.add(q.topic);
    });
    return Array.from(topics);
  };

  // ============================================
  // RENDER
  // ============================================

  if (loading) {
    return (
      <div className="exam-manager-loading">
        <div className="spinner"></div>
        <p>Loading exams...</p>
      </div>
    );
  }

  return (
    <div className="exam-manager">
      {/* Header */}
      <div className="em-header">
        <div className="em-header-left">
          <h2>📝 Exam Manager</h2>
          <span className="exam-count">{exams.length} exams</span>
        </div>
        <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
          + Create New Exam
        </button>
      </div>

      {/* Message */}
      {message && (
        <div className={`alert alert-${message.type}`}>
          {message.text}
          <button className="alert-close" onClick={() => setMessage(null)}>
            ✕
          </button>
        </div>
      )}

      {/* Exams List */}
      {exams.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📝</div>
          <p>No exams created yet. Click "Create New Exam" to get started.</p>
        </div>
      ) : (
        <div className="exams-grid">
          {exams.map((exam) => (
            <div key={exam.id} className="exam-card">
              <div className="exam-card-header">
                <div>
                  <h3>{exam.title}</h3>
                  <span
                    className={`badge ${getExamCategoryColor(
                      exam.exam_category || 'mcq'
                    )}`}
                  >
                    {getExamCategoryLabel(exam.exam_category || 'mcq')}
                  </span>
                  {exam.exam_category === 'theory' &&
                    exam.credit_cost_per_student &&
                    exam.credit_cost_per_student > 0 && (
                      <span
                        className="badge badge-info"
                        style={{ marginLeft: '4px' }}
                      >
                        💰 {exam.credit_cost_per_student} credit/student
                      </span>
                    )}
                  {exam.exam_category === 'mcq' && (
                    <span
                      className="badge badge-success"
                      style={{ marginLeft: '4px' }}
                    >
                      ✅ Free
                    </span>
                  )}
                </div>
                <span className={`status-badge ${getStatusBadge(exam.status)}`}>
                  {getStatusLabel(exam.status)}
                </span>
              </div>
              <div className="exam-card-body">
                <p className="exam-description">
                  {exam.description || 'No description'}
                </p>
                <div className="exam-details">
                  <span className="exam-detail">
                    📊 {getExamTypeLabel(exam.exam_type)}
                  </span>
                  <span className="exam-detail">
                    📚 {exam.total_questions} questions
                  </span>
                  <span className="exam-detail">
                    ⏱️ {exam.time_limit_minutes} min
                  </span>
                </div>
                <div className="exam-questions-breakdown">
                  <span className="mcq-badge">MCQ: {exam.mcq_count}</span>
                  <span className="theory-badge">
                    Theory: {exam.theory_count}
                  </span>
                </div>
                {exam.exam_window_start && (
                  <div className="exam-window">
                    <span>
                      📅{' '}
                      {new Date(exam.exam_window_start).toLocaleDateString()}
                    </span>
                    {exam.exam_window_end && (
                      <span>
                        {' '}
                        → {new Date(exam.exam_window_end).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <div className="exam-card-actions">
                <button
                  className="btn-sm btn-secondary"
                  onClick={() => handlePreviewExam(exam)}
                >
                  📋 Preview
                </button>

                {exam.status === 'draft' && (
                  <>
                    <button
                      className="btn-sm btn-success"
                      onClick={() => handlePublishExam(exam.id)}
                    >
                      📤 Publish
                    </button>
                    <button
                      className="btn-sm btn-secondary"
                      onClick={() => handleDuplicateExam(exam.id)}
                    >
                      📋 Duplicate
                    </button>
                  </>
                )}

                {exam.status === 'published' && (
                  <button
                    className="btn-sm btn-warning"
                    onClick={() => handleCloseExam(exam.id)}
                  >
                    🔒 Close
                  </button>
                )}

                {exam.status === 'closed' && (
                  <button
                    className="btn-sm btn-secondary"
                    onClick={() => handleDuplicateExam(exam.id)}
                  >
                    📋 Duplicate
                  </button>
                )}

                {(exam.status === 'draft' || exam.status === 'closed') && (
                  <button
                    className="btn-sm btn-danger"
                    onClick={() => handleDeleteExam(exam.id, exam.title)}
                  >
                    🗑️ Delete
                  </button>
                )}

                <button
                  className="btn-sm btn-primary"
                  onClick={() => handleEditExam(exam)}
                >
                  ✏️ Edit
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="modal-content large-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>📝 Create New Exam</h3>
              <button
                className="modal-close"
                onClick={() => setShowCreateModal(false)}
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              {/* Exam Settings */}
              <div className="exam-form-section">
                <h4>📋 Exam Settings</h4>
                <div className="form-group">
                  <label>Exam Title *</label>
                  <input
                    type="text"
                    placeholder="e.g., Mathematics Midterm Test"
                    value={examForm.title}
                    onChange={(e) =>
                      setExamForm({ ...examForm, title: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Description</label>
                  <textarea
                    placeholder="Brief description of the exam"
                    value={examForm.description}
                    onChange={(e) =>
                      setExamForm({ ...examForm, description: e.target.value })
                    }
                    rows={2}
                  />
                </div>

                {/* Exam Category */}
                <div className="form-group">
                  <label>Exam Category *</label>
                  <div className="exam-category-options two-options">
                    <label className="category-option">
                      <input
                        type="radio"
                        value="mcq"
                        checked={examForm.exam_category === 'mcq'}
                        onChange={() => {
                          setExamForm({ ...examForm, exam_category: 'mcq' });
                          setSelectedQuestions([]);
                        }}
                      />
                      <div className="category-card mcq-card">
                        <span className="category-name">📝 MCQ Exam</span>
                        <span className="category-badge free">
                          No AI credits needed
                        </span>
                        <span className="category-features">
                          ✅ Auto-graded
                        </span>
                      </div>
                    </label>
                    <label className="category-option">
                      <input
                        type="radio"
                        value="theory"
                        checked={examForm.exam_category === 'theory'}
                        onChange={() => {
                          setExamForm({ ...examForm, exam_category: 'theory' });
                          setSelectedQuestions([]);
                        }}
                      />
                      <div className="category-card theory-card">
                        <span className="category-name">📄 Theory Exam</span>
                        <span className="category-badge paid">
                          AI Credits needed for grading
                        </span>
                        <span className="category-features">
                          💰 1 credit per student
                        </span>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Course/Subject Code</label>
                    <input
                      type="text"
                      placeholder="e.g., MTH101"
                      value={examForm.course_code}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          course_code: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>Exam Type</label>
                    <select
                      value={examForm.exam_type}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          exam_type: e.target.value as any,
                        })
                      }
                    >
                      <option value="quiz">📝 Quiz</option>
                      <option value="Assignment">📊 Assignment</option>
                      <option value="test">🧪 Test</option>
                      <option value="practice">📚 Practice</option>
                      <option value="Exam">📝 Exam</option>
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Time Limit (minutes)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={examForm.time_limit_minutes}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          // Store raw string; allow empty while typing
                          time_limit_minutes: e.target.value,
                        })
                      }
                      onBlur={(e) => {
                        // Commit to a valid default on blur
                        const v = parseInt(e.target.value, 10);
                        if (!v || v < 5) {
                          setExamForm({
                            ...examForm,
                            time_limit_minutes: '60',
                          });
                        }
                      }}
                      min="5"
                      max="300"
                      placeholder="60"
                    />
                  </div>
                  <div className="form-group">
                    <label>Grading Mode</label>
                    <select
                      value={examForm.grading_mode}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          grading_mode: e.target.value as any,
                        })
                      }
                    >
                      <option value="auto">🤖 Auto-Grading</option>
                      <option value="manual">👨‍🏫 Manual Grading</option>
                      <option value="hybrid">🔄 Hybrid (Auto + Manual)</option>
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Start Date</label>
                    <input
                      type="datetime-local"
                      value={examForm.exam_window_start}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          exam_window_start: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>End Date</label>
                    <input
                      type="datetime-local"
                      value={examForm.exam_window_end}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          exam_window_end: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Exam Options */}
              <div className="exam-form-section">
                <h4>⚙️ Exam Options</h4>
                <div className="checkbox-group">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={examForm.shuffle_questions}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          shuffle_questions: e.target.checked,
                        })
                      }
                    />
                    <span>
                      Shuffle Questions (each student gets different order)
                    </span>
                  </label>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={examForm.shuffle_options}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          shuffle_options: e.target.checked,
                        })
                      }
                    />
                    <span>Shuffle Options (for MCQ)</span>
                  </label>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={examForm.multiple_versions}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          multiple_versions: e.target.checked,
                        })
                      }
                    />
                    <span>
                      Multiple Versions (different question combinations)
                    </span>
                  </label>
                </div>
              </div>

              {/* Class Assignment */}
              <div className="exam-form-section">
                <h4>🏫 Assign to Classes</h4>
                <div className="class-selector">
                  {availableClasses.map((cls) => (
                    <label key={cls.id} className="class-checkbox">
                      <input
                        type="checkbox"
                        checked={selectedClasses.includes(cls.id)}
                        onChange={() => {
                          if (selectedClasses.includes(cls.id)) {
                            setSelectedClasses(
                              selectedClasses.filter((id) => id !== cls.id)
                            );
                          } else {
                            setSelectedClasses([...selectedClasses, cls.id]);
                          }
                        }}
                      />
                      <span>{cls.name}</span>
                      {classStudents.find((c) => c.classId === cls.id) && (
                        <span className="student-count-badge">
                          {classStudents.find((c) => c.classId === cls.id)
                            ?.count || 0}{' '}
                          students
                        </span>
                      )}
                    </label>
                  ))}
                  {availableClasses.length === 0 && (
                    <p className="text-muted">
                      No classes available. Please create classes first.
                    </p>
                  )}
                </div>
              </div>

              {/* Credit Cost Display */}
              {examForm.exam_category === 'theory' &&
                creditCost.studentsCount > 0 && (
                  <div className="credit-cost-display">
                    <div className="credit-cost-card">
                      <h4>💰 Credit Cost Summary</h4>
                      <div className="credit-cost-details">
                        <div className="cost-item">
                          <span className="cost-label">Students:</span>
                          <span className="cost-value">
                            {creditCost.studentsCount}
                          </span>
                        </div>
                        <div className="cost-item">
                          <span className="cost-label">Theory Questions:</span>
                          <span className="cost-value">
                            {
                              selectedQuestions.filter(
                                (item) =>
                                  item.question.question_type === 'Theory'
                              ).length
                            }
                          </span>
                        </div>
                        <div className="cost-item">
                          <span className="cost-label">
                            Credits per Student:
                          </span>
                          <span className="cost-value">
                            {creditCost.perStudent}
                          </span>
                        </div>
                        <div className="cost-item total">
                          <span className="cost-label">
                            Total Credits Required:
                          </span>
                          <span className="cost-value highlight">
                            {creditCost.total}
                          </span>
                        </div>
                        <div className="cost-item">
                          <span className="cost-label">
                            Institution Balance:
                          </span>
                          <span
                            className="cost-value"
                            style={{
                              color:
                                creditBalance >= creditCost.total
                                  ? '#166534'
                                  : '#991b1b',
                              fontWeight: 700,
                            }}
                          >
                            🪙 {creditBalance.toFixed(2)}
                          </span>
                        </div>
                      </div>
                      <p className="credit-note">
                        💡 1 credit per student for theory questions (AI grading)
                      </p>
                    </div>
                  </div>
                )}

              {/* Question Selection */}
              <div className="exam-form-section">
                <div className="question-selection-header">
                  <h4>
                    📚 Select Questions
                    <span className="question-category-badge">
                      {examForm.exam_category === 'mcq'
                        ? 'MCQ Only'
                        : 'Theory Only'}
                    </span>
                  </h4>
                  <span className="selected-count">
                    {selectedQuestions.length} selected
                  </span>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={loadQuestions}
                  >
                    🔄 Refresh Questions
                  </button>
                </div>

                <div className="question-filters">
                  <input
                    type="text"
                    placeholder="🔍 Search questions..."
                    value={questionFilter.search}
                    onChange={(e) =>
                      setQuestionFilter({
                        ...questionFilter,
                        search: e.target.value,
                      })
                    }
                    className="filter-input"
                  />
                  <select
                    value={questionFilter.difficulty}
                    onChange={(e) =>
                      setQuestionFilter({
                        ...questionFilter,
                        difficulty: e.target.value,
                      })
                    }
                    className="filter-select"
                  >
                    <option value="all">All Difficulties</option>
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                    <option value="Expert">Expert</option>
                  </select>
                  <select
                    value={questionFilter.topic}
                    onChange={(e) =>
                      setQuestionFilter({
                        ...questionFilter,
                        topic: e.target.value,
                      })
                    }
                    className="filter-select"
                  >
                    <option value="all">All Topics</option>
                    {getUniqueTopics().map((topic) => (
                      <option key={topic} value={topic}>
                        {topic}
                      </option>
                    ))}
                  </select>
                  <span className="question-count-badge">
                    {filteredAvailableQuestions.length} available
                  </span>
                </div>

                <div className="questions-list">
                  {getFilteredQuestions().length === 0 ? (
                    <div className="empty-state small">
                      <p>
                        {filteredAvailableQuestions.length === 0
                          ? `No ${
                              examForm.exam_category === 'mcq'
                                ? 'MCQ'
                                : 'Theory'
                            } questions available. Please create some first.`
                          : 'No questions found matching your filters.'}
                      </p>
                      <button
                        className="btn-secondary"
                        onClick={() =>
                          setQuestionFilter({
                            search: '',
                            type: 'all',
                            difficulty: 'all',
                            topic: 'all',
                          })
                        }
                      >
                        Clear Filters
                      </button>
                    </div>
                  ) : (
                    getFilteredQuestions().map((q) => {
                      const selectedItem = selectedQuestions.find(
                        (item) => item.question.id === q.id
                      );
                      const isSelected = !!selectedItem;
                      const marks = selectedItem?.customMarks;

                      return (
                        <div
                          key={q.id}
                          className={`question-item ${
                            isSelected ? 'selected' : ''
                          }`}
                        >
                          <div
                            className="question-item-clickable"
                            onClick={() => toggleQuestionSelection(q)}
                          >
                            <div className="question-item-header">
                              <span className="question-type">
                                {q.question_type}
                              </span>
                              <span
                                className={`question-difficulty badge-${
                                  q.difficulty?.toLowerCase() || 'medium'
                                }`}
                              >
                                {q.difficulty || 'Medium'}
                              </span>
                              {isSelected && (
                                <span className="selected-badge">
                                  ✅ Selected
                                </span>
                              )}
                            </div>
                            <div className="question-text">
                              <MarkdownRenderer content={q.question_text} />
                            </div>
                            {q.topic && (
                              <span className="question-topic">
                                📂 {q.topic}
                              </span>
                            )}
                          </div>

                          {isSelected && (
                            <div className="question-marks-input">
                              <label>
                                <span>📊 Marks for this question:</span>
                                <div className="marks-input-wrapper">
                                  <button
                                    type="button"
                                    className="marks-btn"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const currentMarks = marks || 0;
                                      updateQuestionMarks(
                                        q.id,
                                        Math.max(0, currentMarks - 0.5)
                                      );
                                    }}
                                    disabled={
                                      marks === null ||
                                      marks === undefined ||
                                      marks <= 0
                                    }
                                  >
                                    −
                                  </button>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.5"
                                    value={
                                      marks === null || marks === undefined
                                        ? ''
                                        : String(marks)
                                    }
                                    onChange={(e) => {
                                      const value = e.target.value;
                                      if (value === '') {
                                        // Allow empty — treat as 0 temporarily
                                        updateQuestionMarks(q.id, 0);
                                      } else {
                                        const num = parseFloat(value);
                                        if (!isNaN(num) && num >= 0) {
                                          updateQuestionMarks(q.id, num);
                                        }
                                      }
                                    }}
                                    placeholder="Enter marks"
                                    onClick={(e) => e.stopPropagation()}
                                    onKeyDown={(e) => e.stopPropagation()}
                                  />
                                  <button
                                    type="button"
                                    className="marks-btn"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const currentMarks = marks || 0;
                                      updateQuestionMarks(
                                        q.id,
                                        currentMarks + 0.5
                                      );
                                    }}
                                  >
                                    +
                                  </button>
                                </div>
                              </label>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <div className="exam-summary">
                <span>📚 {selectedQuestions.length} questions</span>
                <span>
                  Total Marks:{' '}
                  {selectedQuestions.reduce(
                    (sum, item) => sum + (item.customMarks || 0),
                    0
                  )}
                </span>
                {examForm.exam_category === 'theory' &&
                  creditCost.studentsCount > 0 && (
                    <span className="credit-summary">
                      💰 {creditCost.total} credits
                    </span>
                  )}
                {examForm.exam_category === 'mcq' && (
                  <span className="free-badge">✅ FREE</span>
                )}
              </div>
              <div className="modal-actions">
                <button
                  className="btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
                <button
                  className="btn-primary"
                  onClick={handleCreateExam}
                  disabled={
                    !examForm.title ||
                    selectedQuestions.length === 0 ||
                    loading
                  }
                >
                  {loading ? 'Creating...' : '🚀 Create Exam'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal — structurally identical to Create Modal */}
      {showEditModal && editingExam && (
        <div
          className="modal-overlay"
          onClick={() => setShowEditModal(false)}
        >
          <div
            className="modal-content large-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>✏️ Edit Exam: {editingExam.title}</h3>
              <button
                className="modal-close"
                onClick={() => setShowEditModal(false)}
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div className="exam-form-section">
                <h4>📋 Exam Settings</h4>

                <div className="form-group">
                  <label>Exam Title *</label>
                  <input
                    type="text"
                    placeholder="e.g., Mathematics Midterm Test"
                    value={examForm.title}
                    onChange={(e) =>
                      setExamForm({ ...examForm, title: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Description</label>
                  <textarea
                    placeholder="Brief description of the exam"
                    value={examForm.description}
                    onChange={(e) =>
                      setExamForm({ ...examForm, description: e.target.value })
                    }
                    rows={2}
                  />
                </div>

                <div className="form-group">
                  <label>Exam Category *</label>
                  <div className="exam-category-options two-options">
                    <label className="category-option">
                      <input
                        type="radio"
                        value="mcq"
                        checked={examForm.exam_category === 'mcq'}
                        onChange={() => {
                          setExamForm({ ...examForm, exam_category: 'mcq' });
                          setSelectedQuestions([]);
                        }}
                      />
                      <div className="category-card mcq-card">
                        <span className="category-name">📝 MCQ Exam</span>
                        <span className="category-badge free">
                          No AI credits needed
                        </span>
                        <span className="category-features">
                          ✅ Auto-graded
                        </span>
                      </div>
                    </label>
                    <label className="category-option">
                      <input
                        type="radio"
                        value="theory"
                        checked={examForm.exam_category === 'theory'}
                        onChange={() => {
                          setExamForm({ ...examForm, exam_category: 'theory' });
                          setSelectedQuestions([]);
                        }}
                      />
                      <div className="category-card theory-card">
                        <span className="category-name">📄 Theory Exam</span>
                        <span className="category-badge paid">
                          AI Credits Needed for grading
                        </span>
                        <span className="category-features">
                          💰 1 credit per student
                        </span>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Course/Subject Code</label>
                    <input
                      type="text"
                      placeholder="e.g., MTH101"
                      value={examForm.course_code}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          course_code: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>Exam Type</label>
                    <select
                      value={examForm.exam_type}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          exam_type: e.target.value as any,
                        })
                      }
                    >
                      <option value="quiz">📝 Quiz</option>
                      <option value="Assignment">📊 Assignment</option>
                      <option value="test">🧪 Test</option>
                      <option value="practice">📚 Practice</option>
                      <option value="Exam">📝 Exam</option>
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Time Limit (minutes)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={examForm.time_limit_minutes}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          time_limit_minutes: e.target.value,
                        })
                      }
                      onBlur={(e) => {
                        const v = parseInt(e.target.value, 10);
                        if (!v || v < 5) {
                          setExamForm({
                            ...examForm,
                            time_limit_minutes: '60',
                          });
                        }
                      }}
                      min="5"
                      max="300"
                      placeholder="60"
                    />
                  </div>
                  <div className="form-group">
                    <label>Grading Mode</label>
                    <select
                      value={examForm.grading_mode}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          grading_mode: e.target.value as any,
                        })
                      }
                    >
                      <option value="auto">🤖 Auto-Grading</option>
                      <option value="manual">👨‍🏫 Manual Grading</option>
                      <option value="hybrid">🔄 Hybrid (Auto + Manual)</option>
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Start Date</label>
                    <input
                      type="datetime-local"
                      value={examForm.exam_window_start}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          exam_window_start: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>End Date</label>
                    <input
                      type="datetime-local"
                      value={examForm.exam_window_end}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          exam_window_end: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="exam-form-section">
                <h4>⚙️ Exam Options</h4>
                <div className="checkbox-group">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={examForm.shuffle_questions}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          shuffle_questions: e.target.checked,
                        })
                      }
                    />
                    <span>
                      Shuffle Questions (each student gets different order)
                    </span>
                  </label>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={examForm.shuffle_options}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          shuffle_options: e.target.checked,
                        })
                      }
                    />
                    <span>Shuffle Options (for MCQ)</span>
                  </label>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={examForm.multiple_versions}
                      onChange={(e) =>
                        setExamForm({
                          ...examForm,
                          multiple_versions: e.target.checked,
                        })
                      }
                    />
                    <span>
                      Multiple Versions (different question combinations)
                    </span>
                  </label>
                </div>
              </div>

              <div className="exam-form-section">
                <h4>🏫 Assign to Classes</h4>
                <div className="class-selector">
                  {availableClasses.map((cls) => (
                    <label key={cls.id} className="class-checkbox">
                      <input
                        type="checkbox"
                        checked={selectedClasses.includes(cls.id)}
                        onChange={() => {
                          if (selectedClasses.includes(cls.id)) {
                            setSelectedClasses(
                              selectedClasses.filter((id) => id !== cls.id)
                            );
                          } else {
                            setSelectedClasses([...selectedClasses, cls.id]);
                          }
                        }}
                      />
                      <span>{cls.name}</span>
                      {classStudents.find((c) => c.classId === cls.id) && (
                        <span className="student-count-badge">
                          {classStudents.find((c) => c.classId === cls.id)
                            ?.count || 0}{' '}
                          students
                        </span>
                      )}
                    </label>
                  ))}
                  {availableClasses.length === 0 && (
                    <p className="text-muted">
                      No classes available. Please create classes first.
                    </p>
                  )}
                </div>
              </div>

              {examForm.exam_category === 'theory' &&
                creditCost.studentsCount > 0 && (
                  <div className="credit-cost-display">
                    <div className="credit-cost-card">
                      <h4>💰 Credit Cost Summary</h4>
                      <div className="credit-cost-details">
                        <div className="cost-item">
                          <span className="cost-label">Students:</span>
                          <span className="cost-value">
                            {creditCost.studentsCount}
                          </span>
                        </div>
                        <div className="cost-item">
                          <span className="cost-label">Theory Questions:</span>
                          <span className="cost-value">
                            {
                              selectedQuestions.filter(
                                (item) =>
                                  item.question.question_type === 'Theory'
                              ).length
                            }
                          </span>
                        </div>
                        <div className="cost-item">
                          <span className="cost-label">
                            Credits per Student:
                          </span>
                          <span className="cost-value">
                            {creditCost.perStudent}
                          </span>
                        </div>
                        <div className="cost-item total">
                          <span className="cost-label">
                            Total Credits Required:
                          </span>
                          <span className="cost-value highlight">
                            {creditCost.total}
                          </span>
                        </div>
                      </div>
                      <p className="credit-note">
                        💡 1 credit per student for theory questions (AI grading)
                      </p>
                    </div>
                  </div>
                )}

              <div className="exam-form-section">
                <div className="question-selection-header">
                  <h4>
                    📚 Select Questions
                    <span className="question-category-badge">
                      {examForm.exam_category === 'mcq'
                        ? 'MCQ Only'
                        : 'Theory Only'}
                    </span>
                  </h4>
                  <span className="selected-count">
                    {selectedQuestions.length} selected
                  </span>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={loadQuestions}
                  >
                    🔄 Refresh Questions
                  </button>
                </div>

                <div className="question-filters">
                  <input
                    type="text"
                    placeholder="🔍 Search questions..."
                    value={questionFilter.search}
                    onChange={(e) =>
                      setQuestionFilter({
                        ...questionFilter,
                        search: e.target.value,
                      })
                    }
                    className="filter-input"
                  />
                  <select
                    value={questionFilter.difficulty}
                    onChange={(e) =>
                      setQuestionFilter({
                        ...questionFilter,
                        difficulty: e.target.value,
                      })
                    }
                    className="filter-select"
                  >
                    <option value="all">All Difficulties</option>
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                    <option value="Expert">Expert</option>
                  </select>
                  <select
                    value={questionFilter.topic}
                    onChange={(e) =>
                      setQuestionFilter({
                        ...questionFilter,
                        topic: e.target.value,
                      })
                    }
                    className="filter-select"
                  >
                    <option value="all">All Topics</option>
                    {getUniqueTopics().map((topic) => (
                      <option key={topic} value={topic}>
                        {topic}
                      </option>
                    ))}
                  </select>
                  <span className="question-count-badge">
                    {filteredAvailableQuestions.length} available
                  </span>
                </div>

                <div className="questions-list">
                  {getFilteredQuestions().length === 0 ? (
                    <div className="empty-state small">
                      <p>
                        {filteredAvailableQuestions.length === 0
                          ? `No ${
                              examForm.exam_category === 'mcq'
                                ? 'MCQ'
                                : 'Theory'
                            } questions available. Please create some first.`
                          : 'No questions found matching your filters.'}
                      </p>
                      <button
                        className="btn-secondary"
                        onClick={() =>
                          setQuestionFilter({
                            search: '',
                            type: 'all',
                            difficulty: 'all',
                            topic: 'all',
                          })
                        }
                      >
                        Clear Filters
                      </button>
                    </div>
                  ) : (
                    getFilteredQuestions().map((q) => {
                      const selectedItem = selectedQuestions.find(
                        (item) => item.question.id === q.id
                      );
                      const isSelected = !!selectedItem;
                      const marks = selectedItem?.customMarks;

                      return (
                        <div
                          key={q.id}
                          className={`question-item ${
                            isSelected ? 'selected' : ''
                          }`}
                        >
                          <div
                            className="question-item-clickable"
                            onClick={() => toggleQuestionSelection(q)}
                          >
                            <div className="question-item-header">
                              <span className="question-type">
                                {q.question_type}
                              </span>
                              <span
                                className={`question-difficulty badge-${
                                  q.difficulty?.toLowerCase() || 'medium'
                                }`}
                              >
                                {q.difficulty || 'Medium'}
                              </span>
                              {isSelected && (
                                <span className="selected-badge">
                                  ✅ Selected
                                </span>
                              )}
                            </div>
                            <div className="question-text">
                              <MarkdownRenderer content={q.question_text} />
                            </div>
                            {q.topic && (
                              <span className="question-topic">
                                📂 {q.topic}
                              </span>
                            )}
                          </div>

                          {isSelected && (
                            <div className="question-marks-input">
                              <label>
                                <span>📊 Marks for this question:</span>
                                <div className="marks-input-wrapper">
                                  <button
                                    type="button"
                                    className="marks-btn"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const currentMarks = marks || 0;
                                      updateQuestionMarks(
                                        q.id,
                                        Math.max(0, currentMarks - 0.5)
                                      );
                                    }}
                                    disabled={
                                      marks === null ||
                                      marks === undefined ||
                                      marks <= 0
                                    }
                                  >
                                    −
                                  </button>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.5"
                                    value={
                                      marks === null || marks === undefined
                                        ? ''
                                        : String(marks)
                                    }
                                    onChange={(e) => {
                                      const value = e.target.value;
                                      if (value === '') {
                                        updateQuestionMarks(q.id, 0);
                                      } else {
                                        const num = parseFloat(value);
                                        if (!isNaN(num) && num >= 0) {
                                          updateQuestionMarks(q.id, num);
                                        }
                                      }
                                    }}
                                    placeholder="Enter marks"
                                    onClick={(e) => e.stopPropagation()}
                                    onKeyDown={(e) => e.stopPropagation()}
                                  />
                                  <button
                                    type="button"
                                    className="marks-btn"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const currentMarks = marks || 0;
                                      updateQuestionMarks(
                                        q.id,
                                        currentMarks + 0.5
                                      );
                                    }}
                                  >
                                    +
                                  </button>
                                </div>
                              </label>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <div className="exam-summary">
                <span>📚 {selectedQuestions.length} questions</span>
                <span>
                  Total Marks:{' '}
                  {selectedQuestions.reduce(
                    (sum, item) => sum + (item.customMarks || 0),
                    0
                  )}
                </span>
                {examForm.exam_category === 'theory' &&
                  creditCost.studentsCount > 0 && (
                    <span className="credit-summary">
                      💰 {creditCost.total} credits
                    </span>
                  )}
                {examForm.exam_category === 'mcq' && (
                  <span className="free-badge">✅ FREE</span>
                )}
              </div>
              <div className="modal-actions">
                <button
                  className="btn-secondary"
                  onClick={() => setShowEditModal(false)}
                >
                  Cancel
                </button>
                <button
                  className="btn-primary"
                  onClick={handleUpdateExam}
                  disabled={
                    !examForm.title ||
                    selectedQuestions.length === 0 ||
                    loading
                  }
                >
                  {loading ? 'Updating...' : '💾 Update Exam'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {showPreviewModal && selectedExam && (
        <div
          className="modal-overlay"
          onClick={() => setShowPreviewModal(false)}
        >
          <div
            className="modal-content preview-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>📋 Exam Preview: {selectedExam.title}</h3>
              <button
                className="modal-close"
                onClick={() => setShowPreviewModal(false)}
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div className="exam-preview-header">
                <div className="exam-meta">
                  <span className="exam-meta-item">
                    📊 {getExamTypeLabel(selectedExam.exam_type)}
                  </span>
                  <span className="exam-meta-item">
                    📚 {selectedExam.total_questions} questions
                  </span>
                  <span className="exam-meta-item">
                    ⏱️ {selectedExam.time_limit_minutes} minutes
                  </span>
                  <span className={`status-badge ${getStatusBadge(selectedExam.status)}`}>
                    {getStatusLabel(selectedExam.status)}
                  </span>
                  <span
                    className={`exam-meta-item badge ${getExamCategoryColor(
                      selectedExam.exam_category || 'mcq'
                    )}`}
                  >
                    {getExamCategoryLabel(selectedExam.exam_category || 'mcq')}
                  </span>
                </div>
                {selectedExam.description && (
                  <p className="exam-preview-description">
                    {selectedExam.description}
                  </p>
                )}
                <div className="exam-instructions">
                  <p>
                    <strong>Instructions:</strong>
                  </p>
                  <ul>
                    <li>Read each question carefully before answering.</li>
                    {selectedExam.grading_mode === 'auto' && (
                      <li>This exam will be auto-graded.</li>
                    )}
                    {selectedExam.shuffle_questions && (
                      <li>Questions are shuffled for each student.</li>
                    )}
                    {selectedExam.shuffle_options && (
                      <li>Options are shuffled for each student.</li>
                    )}
                    <li>
                      You have {selectedExam.time_limit_minutes} minutes to
                      complete this exam.
                    </li>
                  </ul>
                </div>
                <hr />
              </div>

              <div className="exam-questions-preview">
                <h4>📝 Questions ({previewQuestions.length})</h4>
                {previewQuestions.length === 0 ? (
                  <p className="text-muted">No questions in this exam.</p>
                ) : (
                  <div className="preview-questions-list">
                    {previewQuestions.map((q, index) => (
                      <div key={q.id} className="preview-question-item">
                        <div className="preview-question-header">
                          <span className="question-number">
                            Question {index + 1}
                          </span>
                          <span
                            className={`badge ${
                              q.question_type === 'MCQ'
                                ? 'badge-info'
                                : 'badge-warning'
                            }`}
                          >
                            {q.question_type}
                          </span>
                          <span className="question-marks-preview">
                            {q.marks || 1} mark{q.marks > 1 ? 's' : ''}
                          </span>
                        </div>
                        <div className="preview-question-content">
                          <MarkdownRenderer content={q.question_text} />
                        </div>
                        {q.question_type === 'MCQ' && (
                          <div className="preview-options">
                            <div className="option">A) {q.option_a}</div>
                            <div className="option">B) {q.option_b}</div>
                            <div className="option">C) {q.option_c}</div>
                            <div className="option">D) {q.option_d}</div>
                            <div className="correct-answer">
                              ✅ Correct Answer: {q.correct_answer}
                            </div>
                          </div>
                        )}
                        {q.explanation && (
                          <div className="preview-explanation">
                            <strong>Explanation:</strong>
                            <MarkdownRenderer content={q.explanation} />
                          </div>
                        )}
                        {q.question_type === 'Theory' && (
                          <div className="preview-model-answer">
                            <strong>Model Answer:</strong>
                            <MarkdownRenderer
                              content={q.model_answer || 'No model answer provided.'}
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="modal-footer">
              <button
                className="btn-secondary"
                onClick={() => setShowPreviewModal(false)}
              >
                Close
              </button>
              {selectedExam.status === 'draft' && (
                <button
                  className="btn-success"
                  onClick={() => {
                    setShowPreviewModal(false);
                    handlePublishExam(selectedExam.id);
                  }}
                >
                  📤 Publish Exam
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};