/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from 'react';
import {
  FeeRecord,
  FeeStatus,
  formatNaira,
  upsertFeeRecord,
} from '../../services/fees/feesService';

interface Props {
  institutionId: string;
  currency: string;
  classes: { id: string; name: string; code?: string }[];
  students: {
    id: string;
    student_id: string;
    first_name: string;
    last_name: string;
    class_id: string | null;
    class_name?: string;
    fees_status?: string;
    fees_balance?: number;
  }[];
  academicSessions: { id: string; name: string; is_current: boolean }[];
  latestFees: Record<string, FeeRecord>;
  onSaved: () => Promise<void> | void;
  onToast: (type: 'success'|'error'|'info'|'warning', msg: string) => void;
}

const STATUS_LABEL: Record<FeeStatus, string> = {
  paid:    'Paid',
  partial: 'Partial',
  unpaid:  'Unpaid',
  waived:  'Waived',
};

const STATUS_CLASS: Record<FeeStatus, string> = {
  paid:    'fee-pill fee-paid',
  partial: 'fee-pill fee-partial',
  unpaid:  'fee-pill fee-unpaid',
  waived:  'fee-pill fee-waived',
};

export function FeeManagement({
  institutionId,
  currency,
  classes,
  students,
  academicSessions,
  latestFees,
  onSaved,
  onToast,
}: Props) {
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | FeeStatus>('all');
  const [search, setSearch] = useState('');
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    academicSessions.find((s) => s.is_current)?.id || academicSessions[0]?.id || ''
  );
  const [term, setTerm] = useState<'first' | 'second' | 'third'>('first');
  const [drawerStudentId, setDrawerStudentId] = useState<string | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);

  const filtered = useMemo(() => {
    let list = students.slice();
    if (selectedClass !== 'all') {
      list = list.filter((s) => s.class_id === selectedClass);
    }
    if (selectedStatus !== 'all') {
      list = list.filter(
        (s) => (latestFees[s.id]?.status || (s.fees_status as FeeStatus) || 'unpaid') === selectedStatus
      );
    }
    if (search.trim()) {
      const t = search.toLowerCase();
      list = list.filter(
        (s) =>
          s.first_name.toLowerCase().includes(t) ||
          s.last_name.toLowerCase().includes(t) ||
          s.student_id.toLowerCase().includes(t)
      );
    }
    return list;
  }, [students, selectedClass, selectedStatus, search, latestFees]);

  const totals = useMemo(() => {
    let expected = 0, paid = 0, owing = 0;
    filtered.forEach((s) => {
      const r = latestFees[s.id];
      if (!r) return;
      expected += Number(r.amount_expected || 0);
      paid += Number(r.amount_paid || 0);
      owing += Number(r.balance || 0);
    });
    return { expected, paid, owing, count: filtered.length };
  }, [filtered, latestFees]);

  const drawerStudent = drawerStudentId
    ? students.find((s) => s.id === drawerStudentId) || null
    : null;

  // ---------- Form state for the drawer ----------
  const [expected, setExpected] = useState<string>('');
  const [paid, setPaid] = useState<string>('');
  const [note, setNote] = useState('');
  const [waive, setWaive] = useState(false);
  const [savingDrawer, setSavingDrawer] = useState(false);

  const openDrawer = (studentId: string) => {
    const r = latestFees[studentId];
    setDrawerStudentId(studentId);
    setExpected(r ? String(r.amount_expected) : '');
    setPaid(r ? String(r.amount_paid) : '');
    setNote(r?.note || '');
    setWaive(r?.status === 'waived');
  };

  const closeDrawer = () => {
    setDrawerStudentId(null);
    setExpected('');
    setPaid('');
    setNote('');
    setWaive(false);
  };

  const handleSaveDrawer = async () => {
    if (!drawerStudent) return;
    const exp = Number(expected) || 0;
    const pd = Number(paid) || 0;
    if (exp < 0 || pd < 0) {
      onToast('error', 'Amounts cannot be negative');
      return;
    }
    if (pd > exp) {
      const ok = confirm(`Paid (${formatNaira(pd)}) is more than expected (${formatNaira(exp)}). Continue?`);
      if (!ok) return;
    }
    setSavingDrawer(true);
    try {
      await upsertFeeRecord({
        institutionId,
        studentId: drawerStudent.id,
        sessionId: selectedSessionId || null,
        term,
        amountExpected: exp,
        amountPaid: pd,
        status: waive ? 'waived' : null,   // null → auto-derive
        note: note || null,
      });
      onToast('success', '✅ Fee record saved');
      await onSaved();
      closeDrawer();
    } catch (e: any) {
      onToast('error', e.message || 'Failed to save fee record');
    } finally {
      setSavingDrawer(false);
    }
  };

  // ---------- Bulk actions ----------
  const bulkMarkAllPaid = async () => {
    if (filtered.length === 0) return;
    const ok = confirm(`Mark all ${filtered.length} visible students as FULLY PAID?`);
    if (!ok) return;
    setBulkLoading(true);
    try {
      let done = 0;
      for (const s of filtered) {
        const r = latestFees[s.id];
        const exp = r ? Number(r.amount_expected) : 0;
        await upsertFeeRecord({
          institutionId,
          studentId: s.id,
          sessionId: selectedSessionId || null,
          term,
          amountExpected: exp,
          amountPaid: exp,   // mark fully paid
          status: null,
          note: r?.note || null,
        });
        done++;
      }
      onToast('success', `✅ Marked ${done} students as paid`);
      await onSaved();
    } catch (e: any) {
      onToast('error', e.message || 'Bulk action failed');
    } finally {
      setBulkLoading(false);
    }
  };

  const bulkMarkAllUnpaid = async () => {
    if (filtered.length === 0) return;
    const ok = confirm(`Mark all ${filtered.length} visible students as UNPAID (zero paid)?`);
    if (!ok) return;
    setBulkLoading(true);
    try {
      let done = 0;
      for (const s of filtered) {
        const r = latestFees[s.id];
        const exp = r ? Number(r.amount_expected) : 0;
        await upsertFeeRecord({
          institutionId,
          studentId: s.id,
          sessionId: selectedSessionId || null,
          term,
          amountExpected: exp,
          amountPaid: 0,
          status: null,
          note: r?.note || null,
        });
        done++;
      }
      onToast('success', `✅ Marked ${done} students as unpaid`);
      await onSaved();
    } catch (e: any) {
      onToast('error', e.message || 'Bulk action failed');
    } finally {
      setBulkLoading(false);
    }
  };

  // ---------- Render ----------
  return (
    <div className="fee-management">
      {/* Header controls */}
      <div className="fee-controls">
        <div className="fee-controls-left">
          <select
            className="filter-select"
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
          >
            <option value="">All Sessions</option>
            {academicSessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} {s.is_current ? '(Current)' : ''}
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            value={term}
            onChange={(e) => setTerm(e.target.value as any)}
          >
            <option value="first">First Term</option>
            <option value="second">Second Term</option>
            <option value="third">Third Term</option>
          </select>

          <select
            className="filter-select"
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
          >
            <option value="all">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            className="filter-select"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value as any)}
          >
            <option value="all">All Statuses</option>
            <option value="paid">Paid</option>
            <option value="partial">Partial</option>
            <option value="unpaid">Unpaid</option>
            <option value="waived">Waived</option>
          </select>

          <input
            type="text"
            className="search-input"
            placeholder="🔍 Search name or student ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="fee-controls-right">
          <button
            className="btn-secondary"
            onClick={bulkMarkAllPaid}
            disabled={bulkLoading || filtered.length === 0}
          >
            ✅ Mark All Paid
          </button>
          <button
            className="btn-secondary"
            onClick={bulkMarkAllUnpaid}
            disabled={bulkLoading || filtered.length === 0}
          >
            🚫 Mark All Unpaid
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="fee-summary-grid">
        <div className="fee-summary-card">
          <div className="fee-summary-label">Students Shown</div>
          <div className="fee-summary-value">{totals.count}</div>
        </div>
        <div className="fee-summary-card">
          <div className="fee-summary-label">Expected</div>
          <div className="fee-summary-value">{formatNaira(totals.expected)}</div>
        </div>
        <div className="fee-summary-card">
          <div className="fee-summary-label">Collected</div>
          <div className="fee-summary-value fee-summary-positive">{formatNaira(totals.paid)}</div>
        </div>
        <div className="fee-summary-card">
          <div className="fee-summary-label">Outstanding</div>
          <div className="fee-summary-value fee-summary-negative">{formatNaira(totals.owing)}</div>
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">💰</div>
          <p>No students match your filters.</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student ID</th>
                <th>Name</th>
                <th>Class</th>
                <th>Expected</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Status</th>
                <th>Updated</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => {
                const r = latestFees[s.id];
                const status = (r?.status || (s.fees_status as FeeStatus) || 'unpaid') as FeeStatus;
                return (
                  <tr key={s.id}>
                    <td><strong>{s.student_id}</strong></td>
                    <td>{s.first_name} {s.last_name}</td>
                    <td>{s.class_name || '—'}</td>
                    <td>{r ? formatNaira(r.amount_expected) : '—'}</td>
                    <td>{r ? formatNaira(r.amount_paid) : '—'}</td>
                    <td>
                      {r ? (
                        <span style={{ color: Number(r.balance) > 0 ? '#b91c1c' : '#15803d', fontWeight: 800 }}>
                          {formatNaira(r.balance)}
                        </span>
                      ) : '—'}
                    </td>
                    <td><span className={STATUS_CLASS[status]}>{STATUS_LABEL[status]}</span></td>
                    <td>{r ? new Date(r.updated_at).toLocaleDateString() : '—'}</td>
                    <td>
                      <button className="action-btn" onClick={() => openDrawer(s.id)}>✏️ Edit</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Drawer */}
      {drawerStudent && (
        <>
          <div className="fee-drawer-backdrop" onClick={closeDrawer} />
          <aside className="fee-drawer">
            <div className="fee-drawer-header">
              <div>
                <h3>{drawerStudent.first_name} {drawerStudent.last_name}</h3>
                <p className="fee-drawer-sub">
                  {drawerStudent.student_id} · {drawerStudent.class_name || '—'}
                </p>
              </div>
              <button className="modal-close" onClick={closeDrawer}>✕</button>
            </div>

            <div className="fee-drawer-body">
              <div className="form-group">
                <label>Amount Expected ({currency})</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={expected}
                  onChange={(e) => setExpected(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="form-group">
                <label>Amount Paid ({currency})</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={paid}
                  onChange={(e) => setPaid(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="form-group">
                <label>Note (optional)</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={3}
                  placeholder="e.g. Part payment received on 12 Jan"
                />
              </div>
              <label className="fee-waive-row">
                <input
                  type="checkbox"
                  checked={waive}
                  onChange={(e) => setWaive(e.target.checked)}
                />
                <span>Mark this student as <strong>Waived</strong> (fees not required)</span>
              </label>

              <div className="fee-drawer-preview">
                <div className="fee-preview-row">
                  <span>Balance</span>
                  <strong>
                    {formatNaira((Number(expected) || 0) - (Number(paid) || 0))}
                  </strong>
                </div>
                <div className="fee-preview-row">
                  <span>Auto status</span>
                  <strong>
                    {waive
                      ? 'Waived'
                      : (Number(paid) >= Number(expected) && Number(expected) > 0
                          ? 'Paid'
                          : Number(paid) > 0
                          ? 'Partial'
                          : 'Unpaid')}
                  </strong>
                </div>
              </div>
            </div>

            <div className="fee-drawer-footer">
              <button className="btn-secondary" onClick={closeDrawer} disabled={savingDrawer}>
                Cancel
              </button>
              <button className="btn-primary" onClick={handleSaveDrawer} disabled={savingDrawer}>
                {savingDrawer ? 'Saving…' : '💾 Save'}
              </button>
            </div>
          </aside>
        </>
      )}
    </div>
  );
}

export default FeeManagement;