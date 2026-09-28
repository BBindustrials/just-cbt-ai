/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../../services/supabase/supabaseClient';
import './PromotionReview.css';

// ============================================
// TYPES
// ============================================

type PromotionAction =
  | 'promote'
  | 'repeat'
  | 'graduate'
  | 'transfer'
  | 'withdraw';

interface PreviewRow {
  student_id: string;
  student_name: string;
  student_number: string;
  current_class_id: string;
  current_class_name: string;
  suggested_next_class_id: string | null;
  suggested_next_class_name: string | null;
  suggested_status: string; // 'promoted' | 'graduated' (from RPC)
  final_average: number | null;
  final_grade: string | null;
  final_position: number | null;
}

interface Decision {
  student_id: string;
  action: PromotionAction;
  target_class_id: string | null;
}

interface Session {
  id: string;
  name: string;
  is_current: boolean;
}

interface ClassOption {
  id: string;
  name: string;
  session_id: string | null;
}

interface Props {
  institutionId: string;
}

// ============================================
// CONSTANTS
// ============================================

const ACTION_META: Record<
  PromotionAction,
  { label: string; icon: string; className: string }
> = {
  promote: { label: 'Promote', icon: '✅', className: 'action-promote' },
  repeat: { label: 'Repeat', icon: '🔁', className: 'action-repeat' },
  graduate: { label: 'Graduate', icon: '🎓', className: 'action-graduate' },
  transfer: { label: 'Transfer', icon: '↗️', className: 'action-transfer' },
  withdraw: { label: 'Withdraw', icon: '🚪', className: 'action-withdraw' },
};

// ============================================
// COMPONENT
// ============================================

export const PromotionReview = ({ institutionId }: Props) => {
  // ----- state -----
  const [sessions, setSessions] = useState<Session[]>([]);
  const [fromSessionId, setFromSessionId] = useState('');
  const [toSessionId, setToSessionId] = useState('');

  const [allClasses, setAllClasses] = useState<ClassOption[]>([]);
  const [preview, setPreview] = useState<PreviewRow[]>([]);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});

  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [applying, setApplying] = useState(false);
  const [message, setMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterAction, setFilterAction] = useState<'all' | PromotionAction>('all');
  const [showConfirm, setShowConfirm] = useState(false);

  // ----- derived -----
  const classesInTargetSession = useMemo(
    () => allClasses.filter((c) => c.session_id === toSessionId),
    [allClasses, toSessionId]
  );

  const filteredPreview = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return preview.filter((row) => {
      const d = decisions[row.student_id];
      if (filterAction !== 'all' && d?.action !== filterAction) return false;
      if (!term) return true;
      return (
        row.student_name.toLowerCase().includes(term) ||
        row.student_number.toLowerCase().includes(term) ||
        row.current_class_name.toLowerCase().includes(term)
      );
    });
  }, [preview, decisions, searchTerm, filterAction]);

  const counts = useMemo(() => {
    const c: Record<PromotionAction, number> = {
      promote: 0,
      repeat: 0,
      graduate: 0,
      transfer: 0,
      withdraw: 0,
    };
    Object.values(decisions).forEach((d) => {
      c[d.action] = (c[d.action] || 0) + 1;
    });
    return c;
  }, [decisions]);

  // ============================================
  // LOAD SESSIONS + CLASSES ON MOUNT
  // ============================================
  useEffect(() => {
    if (!institutionId) return;
    (async () => {
      setLoadingSessions(true);
      try {
        const [{ data: sessData }, { data: clsData }] = await Promise.all([
          supabase
            .from('academic_sessions')
            .select('id, name, is_current')
            .eq('institution_id', institutionId)
            .order('start_date', { ascending: false }),
          supabase
            .from('classes')
            .select('id, name, session_id')
            .eq('institution_id', institutionId)
            .order('name', { ascending: true }),
        ]);

        setSessions(sessData || []);
        setAllClasses(clsData || []);

        // Sensible defaults: from = second newest, to = newest (current)
        if (sessData && sessData.length >= 2) {
          const current = sessData.find((s) => s.is_current);
          if (current) {
            setToSessionId(current.id);
            const previous = sessData.find((s) => s.id !== current.id);
            if (previous) setFromSessionId(previous.id);
          } else {
            setFromSessionId(sessData[1].id);
            setToSessionId(sessData[0].id);
          }
        } else if (sessData && sessData.length === 1) {
          setFromSessionId(sessData[0].id);
        }
      } catch (err) {
        console.error('Error loading sessions/classes:', err);
      } finally {
        setLoadingSessions(false);
      }
    })();
  }, [institutionId]);

  // ============================================
  // LOAD PREVIEW WHEN BOTH SESSIONS SELECTED
  // ============================================
  const loadPreview = async () => {
    if (!fromSessionId || !toSessionId) {
      setMessage({ type: 'error', text: 'Please select both sessions.' });
      return;
    }
    if (fromSessionId === toSessionId) {
      setMessage({ type: 'error', text: 'From and To sessions must be different.' });
      return;
    }

    setLoadingPreview(true);
    setMessage(null);

    try {
      const { data, error } = await supabase.rpc('preview_promotion', {
        p_institution_id: institutionId,
        p_from_session_id: fromSessionId,
        p_to_session_id: toSessionId,
      });

      if (error) throw error;

      const rows: PreviewRow[] = (data || []) as PreviewRow[];
      setPreview(rows);

      // Build default decisions from the RPC's suggestions
      const defaults: Record<string, Decision> = {};
      rows.forEach((r) => {
        const isGraduate = r.suggested_status === 'graduated' || !r.suggested_next_class_id;
        defaults[r.student_id] = {
          student_id: r.student_id,
          action: isGraduate ? 'graduate' : 'promote',
          target_class_id: isGraduate ? null : r.suggested_next_class_id,
        };
      });
      setDecisions(defaults);

      if (rows.length === 0) {
        setMessage({
          type: 'info',
          text: 'No active students found in the selected source session.',
        });
      }
    } catch (err: any) {
      console.error('Error loading preview:', err);
      setMessage({
        type: 'error',
        text: err.message || 'Failed to load promotion preview.',
      });
      setPreview([]);
      setDecisions({});
    } finally {
      setLoadingPreview(false);
    }
  };

  // ============================================
  // DECISION MUTATION HELPERS
  // ============================================
  const setAction = (studentId: string, action: PromotionAction) => {
    setDecisions((prev) => {
      const row = preview.find((p) => p.student_id === studentId);
      if (!row) return prev;

      let target: string | null = null;
      if (action === 'promote') {
        target = prev[studentId]?.target_class_id || row.suggested_next_class_id;
      } else if (action === 'repeat') {
        target = row.current_class_id;
      }

      return {
        ...prev,
        [studentId]: { student_id: studentId, action, target_class_id: target },
      };
    });
  };

  const setTargetClass = (studentId: string, classId: string) => {
    setDecisions((prev) => ({
      ...prev,
      [studentId]: {
        student_id: studentId,
        action: prev[studentId]?.action || 'promote',
        target_class_id: classId || null,
      },
    }));
  };

  const bulkSetAction = (action: PromotionAction) => {
    const next: Record<string, Decision> = {};
    Object.values(decisions).forEach((d) => {
      const row = preview.find((p) => p.student_id === d.student_id);
      if (!row) return;
      let target: string | null = null;
      if (action === 'promote') target = row.suggested_next_class_id;
      else if (action === 'repeat') target = row.current_class_id;
      next[d.student_id] = {
        student_id: d.student_id,
        action,
        target_class_id: target,
      };
    });
    setDecisions(next);
  };

  const resetToDefaults = () => {
    const defaults: Record<string, Decision> = {};
    preview.forEach((r) => {
      const isGraduate = r.suggested_status === 'graduated' || !r.suggested_next_class_id;
      defaults[r.student_id] = {
        student_id: r.student_id,
        action: isGraduate ? 'graduate' : 'promote',
        target_class_id: isGraduate ? null : r.suggested_next_class_id,
      };
    });
    setDecisions(defaults);
  };

  // ============================================
  // VALIDATION
  // ============================================
  const validate = (): string | null => {
    if (Object.keys(decisions).length === 0) {
      return 'No students to promote.';
    }

    const promoteWithoutClass = Object.values(decisions).filter(
      (d) => d.action === 'promote' && !d.target_class_id
    );
    if (promoteWithoutClass.length > 0) {
      return `${promoteWithoutClass.length} student(s) marked "Promote" have no target class.`;
    }

    const promoteToWrongSession = Object.values(decisions).filter((d) => {
      if (d.action !== 'promote') return false;
      const cls = allClasses.find((c) => c.id === d.target_class_id);
      return cls && cls.session_id !== toSessionId;
    });
    if (promoteToWrongSession.length > 0) {
      return `${promoteToWrongSession.length} student(s) target a class from the wrong session.`;
    }

    return null;
  };

  // ============================================
  // APPLY PROMOTION
  // ============================================
  const handleApply = async () => {
    const err = validate();
    if (err) {
      setMessage({ type: 'error', text: err });
      setShowConfirm(false);
      return;
    }

    setApplying(true);
    setMessage(null);

    try {
      const payload = Object.values(decisions).map((d) => ({
        student_id: d.student_id,
        action: d.action,
        target_class_id: d.target_class_id,
      }));

      const { data, error } = await supabase.rpc('apply_promotion', {
        p_institution_id: institutionId,
        p_from_session_id: fromSessionId,
        p_to_session_id: toSessionId,
        p_decisions: payload,
      });

      if (error) throw error;

      const r = data as {
        promoted: number;
        repeated: number;
        graduated: number;
        withdrawn?: number;
        transferred?: number;
      };

      const parts: string[] = [];
      if (r.promoted) parts.push(`${r.promoted} promoted`);
      if (r.repeated) parts.push(`${r.repeated} repeated`);
      if (r.graduated) parts.push(`${r.graduated} graduated`);
      if (r.transferred) parts.push(`${r.transferred} transferred`);
      if (r.withdrawn) parts.push(`${r.withdrawn} withdrawn`);

      setMessage({
        type: 'success',
        text: `✅ Promotion complete! ${parts.join(', ') || 'No changes'}.`,
      });
      setShowConfirm(false);

      // Reload preview so admin sees the new state
      await loadPreview();
    } catch (err: any) {
      console.error('Error applying promotion:', err);
      setMessage({
        type: 'error',
        text: err.message || 'Failed to apply promotion.',
      });
      setShowConfirm(false);
    } finally {
      setApplying(false);
    }
  };

  // ============================================
  // RENDER
  // ============================================
  if (loadingSessions) {
    return (
      <div className="promotion-loading">
        <div className="spinner"></div>
        <p>Loading sessions…</p>
      </div>
    );
  }

  return (
    <div className="promotion-review">
      {/* -------- Header -------- */}
      <div className="pr-header">
        <div>
          <h2>🚀 Promotion Review</h2>
          <p className="pr-subtitle">
            Move students from the old session into the new one. Promote,
            repeat, or graduate each student.
          </p>
        </div>
      </div>

      {/* -------- Message -------- */}
      {message && (
        <div className={`alert alert-${message.type}`}>
          {message.text}
          <button className="alert-close" onClick={() => setMessage(null)}>
            ✕
          </button>
        </div>
      )}

      {/* -------- Session Pickers -------- */}
      <div className="pr-session-pickers">
        <div className="pr-picker">
          <label>From Session (source)</label>
          <select
            value={fromSessionId}
            onChange={(e) => setFromSessionId(e.target.value)}
          >
            <option value="">Select session…</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} {s.is_current ? '(Current)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="pr-picker-arrow">➜</div>

        <div className="pr-picker">
          <label>To Session (target)</label>
          <select
            value={toSessionId}
            onChange={(e) => setToSessionId(e.target.value)}
          >
            <option value="">Select session…</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} {s.is_current ? '(Current)' : ''}
              </option>
            ))}
          </select>
        </div>

        <button
          className="btn-primary pr-load-btn"
          onClick={loadPreview}
          disabled={
            loadingPreview ||
            !fromSessionId ||
            !toSessionId ||
            fromSessionId === toSessionId
          }
        >
          {loadingPreview ? '⏳ Loading…' : '🔍 Load Students'}
        </button>
      </div>

      {fromSessionId && toSessionId && fromSessionId === toSessionId && (
        <div className="pr-warning">
          ⚠️ Source and target sessions must be different.
        </div>
      )}

      {/* -------- Preview table -------- */}
      {loadingPreview ? (
        <div className="promotion-loading">
          <div className="spinner"></div>
          <p>Loading students…</p>
        </div>
      ) : preview.length > 0 ? (
        <>
          {/* Bulk action bar */}
          <div className="pr-bulk-bar">
            <div className="pr-counts">
              <span className="pr-count pr-count-promote">
                ✅ {counts.promote} promote
              </span>
              <span className="pr-count pr-count-repeat">
                🔁 {counts.repeat} repeat
              </span>
              <span className="pr-count pr-count-graduate">
                🎓 {counts.graduate} graduate
              </span>
              <span className="pr-count pr-count-transfer">
                ↗️ {counts.transfer} transfer
              </span>
              <span className="pr-count pr-count-withdraw">
                🚪 {counts.withdraw} withdraw
              </span>
            </div>
            <div className="pr-bulk-actions">
              <button
                className="btn-mini"
                onClick={() => bulkSetAction('promote')}
                title="Set all to Promote"
              >
                ✅ All Promote
              </button>
              <button className="btn-mini" onClick={resetToDefaults}>
                ↺ Reset Suggestions
              </button>
            </div>
          </div>

          {/* Filters */}
          <div className="pr-filters">
            <input
              type="text"
              placeholder="🔍 Search by name, ID, or class…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pr-search"
            />
            <select
              value={filterAction}
              onChange={(e) =>
                setFilterAction(e.target.value as 'all' | PromotionAction)
              }
              className="pr-filter-select"
            >
              <option value="all">All actions</option>
              <option value="promote">✅ Promote</option>
              <option value="repeat">🔁 Repeat</option>
              <option value="graduate">🎓 Graduate</option>
              <option value="transfer">↗️ Transfer</option>
              <option value="withdraw">🚪 Withdraw</option>
            </select>
            <span className="pr-count-text">
              {filteredPreview.length} of {preview.length} students
            </span>
          </div>

          {/* Table */}
          <div className="pr-table-container">
            <table className="pr-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Student</th>
                  <th>Current Class</th>
                  <th>Last Session Result</th>
                  <th>Suggested</th>
                  <th>Action</th>
                  <th>Target Class</th>
                </tr>
              </thead>
              <tbody>
                {filteredPreview.map((row, idx) => {
                  const d = decisions[row.student_id];
                  const action: PromotionAction = d?.action || 'promote';
                  const meta = ACTION_META[action];

                  return (
                    <tr key={row.student_id} className={meta.className}>
                      <td className="pr-num">{idx + 1}</td>
                      <td className="pr-student">
                        <strong>{row.student_name}</strong>
                        <div className="pr-student-id">{row.student_number}</div>
                      </td>
                      <td>{row.current_class_name}</td>
                      <td className="pr-result-cell">
                        {row.final_average != null ? (
                          <>
                            <span className="pr-avg">{row.final_average}%</span>
                            {row.final_grade && (
                              <span className="pr-grade">{row.final_grade}</span>
                            )}
                            {row.final_position != null && (
                              <span className="pr-pos">#{row.final_position}</span>
                            )}
                          </>
                        ) : (
                          <span className="pr-muted">No results</span>
                        )}
                      </td>
                      <td className="pr-suggested">
                        {row.suggested_status === 'graduated' ||
                        !row.suggested_next_class_id ? (
                          <span className="pr-suggest-graduate">🎓 Graduate</span>
                        ) : (
                          <span className="pr-suggest-promote">
                            → {row.suggested_next_class_name}
                          </span>
                        )}
                      </td>
                      <td>
                        <select
                          className={`pr-action-select ${meta.className}`}
                          value={action}
                          onChange={(e) =>
                            setAction(row.student_id, e.target.value as PromotionAction)
                          }
                        >
                          <option value="promote">✅ Promote</option>
                          <option value="repeat">🔁 Repeat</option>
                          <option value="graduate">🎓 Graduate</option>
                          <option value="transfer">↗️ Transfer</option>
                          <option value="withdraw">🚪 Withdraw</option>
                        </select>
                      </td>
                      <td>
                        {action === 'promote' ? (
                          <select
                            className="pr-target-select"
                            value={d?.target_class_id || ''}
                            onChange={(e) =>
                              setTargetClass(row.student_id, e.target.value)
                            }
                          >
                            <option value="">— pick class —</option>
                            {classesInTargetSession.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        ) : action === 'repeat' ? (
                          <span className="pr-fixed-target">
                            {row.current_class_name}
                          </span>
                        ) : (
                          <span className="pr-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Action footer */}
          <div className="pr-footer">
            <button className="btn-secondary" onClick={resetToDefaults}>
              ↺ Reset All to Suggestions
            </button>
            <button
              className="btn-primary pr-apply-btn"
              onClick={() => setShowConfirm(true)}
              disabled={applying}
            >
              {applying ? '⏳ Applying…' : '🚀 Confirm Promotion'}
            </button>
          </div>
        </>
      ) : (
        <div className="pr-empty">
          <div className="pr-empty-icon">🎓</div>
          <p>Select both sessions and click <strong>Load Students</strong> to begin.</p>
        </div>
      )}

      {/* -------- Confirm modal -------- */}
      {showConfirm && (
        <div className="modal-overlay" onClick={() => setShowConfirm(false)}>
          <div
            className="modal-content pr-confirm-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>⚠️ Confirm Promotion</h3>
              <button
                className="modal-close"
                onClick={() => setShowConfirm(false)}
              >
                ✕
              </button>
            </div>

            <div className="pr-confirm-body">
              <p>
                You are about to promote students from{' '}
                <strong>{sessions.find((s) => s.id === fromSessionId)?.name}</strong>{' '}
                to <strong>{sessions.find((s) => s.id === toSessionId)?.name}</strong>.
              </p>

              <ul className="pr-confirm-summary">
                <li>
                  <span className="dot dot-promote"></span>✅ {counts.promote} students
                  will be <strong>promoted</strong>
                </li>
                <li>
                  <span className="dot dot-repeat"></span>🔁 {counts.repeat} students
                  will <strong>repeat</strong> the same class
                </li>
                <li>
                  <span className="dot dot-graduate"></span>🎓 {counts.graduate} students
                  will be marked <strong>graduated</strong>
                </li>
                <li>
                  <span className="dot dot-transfer"></span>↗️ {counts.transfer} students
                  will be marked <strong>transferred</strong>
                </li>
                <li>
                  <span className="dot dot-withdraw"></span>🚪 {counts.withdraw} students
                  will be marked <strong>withdrawn</strong>
                </li>
              </ul>

              <div className="pr-confirm-warning">
                ⚠️ This action cannot be undone from the UI. Historic results
                and enrollment history will be preserved, but students will be
                moved into the new session.
              </div>
            </div>

            <div className="modal-footer">
              <button
                className="btn-secondary"
                onClick={() => setShowConfirm(false)}
                disabled={applying}
              >
                Cancel
              </button>
              <button
                className="btn-primary"
                onClick={handleApply}
                disabled={applying}
              >
                {applying ? '⏳ Applying…' : '✅ Yes, Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PromotionReview;