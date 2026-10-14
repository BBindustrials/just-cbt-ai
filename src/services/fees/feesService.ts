// src/services/fees/feesService.ts
import { supabase } from '../supabase/supabaseClient';

export type FeeStatus = 'paid' | 'partial' | 'unpaid' | 'waived';

export interface FeeRecord {
  id: string;
  institution_id: string;
  student_id: string;
  academic_session_id: string | null;
  term: string | null;
  amount_expected: number;
  amount_paid: number;
  balance: number;
  status: FeeStatus;
  note: string | null;
  updated_at: string;
  updated_by: string | null;
}

/**
 * Load the latest fee record for each student in an institution,
 * optionally filtered by session + term.
 */
export async function loadLatestFeeRecords(
  institutionId: string,
  sessionId?: string | null,
  term?: string | null
): Promise<Record<string, FeeRecord>> {
  let query = supabase
    .from('student_fee_records')
    .select('*')
    .eq('institution_id', institutionId)
    .order('updated_at', { ascending: false });

  if (sessionId) query = query.eq('academic_session_id', sessionId);
  if (term) query = query.eq('term', term);

  const { data, error } = await query;
  if (error) throw error;

  // Keep only the latest per student
  const latest: Record<string, FeeRecord> = {};
  (data || []).forEach((row: FeeRecord) => {
    if (!latest[row.student_id]) latest[row.student_id] = row;
  });
  return latest;
}

/**
 * Upsert a fee record and mirror it into `students`.
 * Uses the RPC so both writes happen atomically.
 */
export async function upsertFeeRecord(payload: {
  institutionId: string;
  studentId: string;
  sessionId: string | null;
  term: string | null;
  amountExpected: number;
  amountPaid: number;
  status?: FeeStatus | null;
  note?: string | null;
}): Promise<FeeRecord> {
  const { data, error } = await supabase.rpc('upsert_fee_record', {
    p_institution_id: payload.institutionId,
    p_student_id: payload.studentId,
    p_session_id: payload.sessionId,
    p_term: payload.term,
    p_expected: payload.amountExpected,
    p_paid: payload.amountPaid,
    p_status: payload.status ?? null,
    p_note: payload.note ?? null,
  });
  if (error) throw error;
  // RPC returns a single row
  return Array.isArray(data) ? data[0] : data;
}

export function formatNaira(n: number | null | undefined): string {
  const v = Number(n || 0);
  return '₦' + v.toLocaleString('en-NG', { maximumFractionDigits: 2 });
}