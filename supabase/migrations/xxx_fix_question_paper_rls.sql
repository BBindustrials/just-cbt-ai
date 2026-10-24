-- =========================================================
-- Fix RLS for question_papers + question_paper_questions
-- =========================================================

-- ---------- 1. Ensure RLS is enabled ----------
ALTER TABLE public.question_papers           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_paper_questions  ENABLE ROW LEVEL SECURITY;

-- ---------- 2. Defense in depth on created_by ----------
ALTER TABLE public.question_papers
  ALTER COLUMN created_by SET DEFAULT auth.uid();

-- ---------- 3. Drop existing policies (safe to re-run) ----------
DROP POLICY IF EXISTS "Users can view own papers"           ON public.question_papers;
DROP POLICY IF EXISTS "Users can insert own papers"         ON public.question_papers;
DROP POLICY IF EXISTS "Users can update own papers"         ON public.question_papers;
DROP POLICY IF EXISTS "Users can delete own papers"         ON public.question_papers;
DROP POLICY IF EXISTS "qp_select_own"                       ON public.question_papers;
DROP POLICY IF EXISTS "qp_insert_own"                       ON public.question_papers;
DROP POLICY IF EXISTS "qp_update_own"                       ON public.question_papers;
DROP POLICY IF EXISTS "qp_delete_own"                       ON public.question_papers;

DROP POLICY IF EXISTS "Users manage own paper questions"    ON public.question_paper_questions;
DROP POLICY IF EXISTS "qp_questions_select"                 ON public.question_paper_questions;
DROP POLICY IF EXISTS "qp_questions_insert"                 ON public.question_paper_questions;
DROP POLICY IF EXISTS "qp_questions_update"                 ON public.question_paper_questions;
DROP POLICY IF EXISTS "qp_questions_delete"                 ON public.question_paper_questions;

-- ---------- 4. question_papers policies ----------
CREATE POLICY "qp_select_own"
  ON public.question_papers
  FOR SELECT TO authenticated
  USING (auth.uid() = created_by);

CREATE POLICY "qp_insert_own"
  ON public.question_papers
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "qp_update_own"
  ON public.question_papers
  FOR UPDATE TO authenticated
  USING (auth.uid() = created_by)
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "qp_delete_own"
  ON public.question_papers
  FOR DELETE TO authenticated
  USING (auth.uid() = created_by);

-- ---------- 5. question_paper_questions policies ----------
-- Any user who owns the parent paper may manage its rows.
CREATE POLICY "qp_questions_select"
  ON public.question_paper_questions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.question_papers p
      WHERE p.id = question_paper_questions.paper_id
        AND p.created_by = auth.uid()
    )
  );

CREATE POLICY "qp_questions_insert"
  ON public.question_paper_questions
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.question_papers p
      WHERE p.id = question_paper_questions.paper_id
        AND p.created_by = auth.uid()
    )
  );

CREATE POLICY "qp_questions_update"
  ON public.question_paper_questions
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.question_papers p
      WHERE p.id = question_paper_questions.paper_id
        AND p.created_by = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.question_papers p
      WHERE p.id = question_paper_questions.paper_id
        AND p.created_by = auth.uid()
    )
  );

CREATE POLICY "qp_questions_delete"
  ON public.question_paper_questions
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.question_papers p
      WHERE p.id = question_paper_questions.paper_id
        AND p.created_by = auth.uid()
    )
  );
  