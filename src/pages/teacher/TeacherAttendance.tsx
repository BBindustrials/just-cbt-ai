/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../services/supabase/supabaseClient';
import './TeacherAttendance.css';

// ============================================
// TYPES
// ============================================

interface TodayStatus {
  id: string;
  attendance_date: string;
  check_in_at: string | null;
  check_out_at: string | null;
  status: 'present' | 'late' | 'absent' | 'on_leave' | 'half_day' | 'excused';
  minutes_late: number;
  minutes_early_leave: number;
  check_in_method: 'qr' | 'proxy' | 'manual' | 'auto' | null;
  proxy_by: string | null;
  proxy_name: string | null;
  check_in_photo_path: string | null;
}

interface HistoryRow {
  attendance_date: string;
  check_in_at: string | null;
  check_out_at: string | null;
  status: 'present' | 'late' | 'absent' | 'on_leave' | 'half_day' | 'excused';
  minutes_late: number;
  minutes_early_leave: number;
  check_in_method: 'qr' | 'proxy' | 'manual' | 'auto' | null;
  proxy_name: string | null;
}

interface Props {
  currentUserId: string;
  institutionId: string;
}

type View = 'today' | 'history';

// ============================================
// COMPONENT
// ============================================

export const TeacherAttendance = ({ currentUserId }: Props) => {
  const [view, setView] = useState<View>('today');
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState<TodayStatus | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [historyDays, setHistoryDays] = useState(30);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);

  // ============================================
  // LOAD TODAY
  // ============================================
  const loadToday = useCallback(async () => {
    if (!currentUserId) return;
    setLoading(true);
    setPhotoUrl(null);
    try {
      const { data, error } = await supabase.rpc('teacher_today_status');
      if (error) throw error;

      const status = (data as unknown) as TodayStatus | null;

      // The RPC returns either JSON object or null
      if (status && typeof status === 'object' && 'id' in status) {
        setToday(status);

        // If there's a photo path, generate a signed URL
        if (status.check_in_photo_path) {
          const { data: signed } = await supabase.storage
            .from('attendance-photos')
            .createSignedUrl(status.check_in_photo_path, 3600);
          setPhotoUrl(signed?.signedUrl || null);
        }
      } else {
        setToday(null);
      }
    } catch (err: any) {
      console.error('Error loading today status:', err);
      setMessage({ type: 'error', text: err.message || 'Failed to load today status' });
    } finally {
      setLoading(false);
    }
  }, [currentUserId]);

  // ============================================
  // LOAD HISTORY
  // ============================================
  const loadHistory = useCallback(async () => {
    if (!currentUserId) return;
    setHistoryLoading(true);
    try {
      const { data, error } = await supabase.rpc('teacher_attendance_history', {
        p_days: historyDays,
      });
      if (error) throw error;
      setHistory((data || []) as HistoryRow[]);
    } catch (err: any) {
      console.error('Error loading history:', err);
      setMessage({ type: 'error', text: err.message || 'Failed to load history' });
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }, [currentUserId, historyDays]);

  useEffect(() => {
    loadToday();
  }, [loadToday]);

  useEffect(() => {
    if (view === 'history') loadHistory();
  }, [view, loadHistory]);

  // ============================================
  // REFRESH ON WINDOW FOCUS
  // ============================================
  useEffect(() => {
    const onFocus = () => {
      if (view === 'today') loadToday();
      else loadHistory();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [view, loadToday, loadHistory]);

  // ============================================
  // HELPERS
  // ============================================
  const formatTime = (iso: string | null) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleTimeString('en-NG', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatDate = (iso: string) => {
    return new Date(iso).toLocaleDateString('en-NG', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case 'present':
        return <span className="ta-badge ta-present">✅ Present</span>;
      case 'late':
        return <span className="ta-badge ta-late">⏰ Late</span>;
      case 'absent':
        return <span className="ta-badge ta-absent">❌ Absent</span>;
      case 'on_leave':
        return <span className="ta-badge ta-leave">🌴 On Leave</span>;
      case 'half_day':
        return <span className="ta-badge ta-half">◐ Half Day</span>;
      case 'excused':
        return <span className="ta-badge ta-excused">📝 Excused</span>;
      default:
        return <span className="ta-badge">{status}</span>;
    }
  };

  const methodBadge = (method: string | null) => {
    if (method === 'proxy') return <span className="ta-badge ta-proxy">🤝 Proxy</span>;
    if (method === 'manual') return <span className="ta-badge ta-manual">✍️ Manual</span>;
    if (method === 'auto') return <span className="ta-badge ta-auto">🤖 Auto</span>;
    if (method === 'qr') return <span className="ta-badge ta-qr">📱 QR</span>;
    return null;
  };

  // ============================================
  // SUMMARY CALCULATION (from history)
  // ============================================
  const summary = (() => {
    if (history.length === 0) {
      return { present: 0, late: 0, absent: 0, onLeave: 0, total: 0, pct: 0 };
    }
    const present = history.filter((h) => h.status === 'present' || h.status === 'late').length;
    const late = history.filter((h) => h.status === 'late').length;
    const absent = history.filter((h) => h.status === 'absent').length;
    const onLeave = history.filter((h) => h.status === 'on_leave').length;
    const workingDays = history.length - onLeave;
    const pct = workingDays > 0 ? Math.round((present / workingDays) * 100) : 0;
    return { present, late, absent, onLeave, total: history.length, pct };
  })();

  // ============================================
  // RENDER
  // ============================================
  if (loading && view === 'today') {
    return (
      <div className="teacher-attendance">
        <div className="ta-loading">
          <div className="ta-spinner" />
          <p>Loading your attendance…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="teacher-attendance">
      {/* ---------- HEADER ---------- */}
      <div className="ta-header">
        <div>
          <h2>📅 My Attendance</h2>
          <p className="ta-subtitle">
            Your check-in and check-out record at {formatDate(new Date().toISOString())}
          </p>
        </div>
        <div className="ta-view-toggle">
          <button
            className={`ta-view-btn ${view === 'today' ? 'active' : ''}`}
            onClick={() => setView('today')}
          >
            Today
          </button>
          <button
            className={`ta-view-btn ${view === 'history' ? 'active' : ''}`}
            onClick={() => setView('history')}
          >
            History
          </button>
        </div>
      </div>

      {message && (
        <div className={`ta-message ta-message-${message.type}`}>
          {message.text}
          <button className="ta-message-close" onClick={() => setMessage(null)}>
            ✕
          </button>
        </div>
      )}

      {/* ============================================
          TODAY VIEW
          ============================================ */}
      {view === 'today' && (
        <>
          {!today ? (
            /* Not yet checked in */
            <div className="ta-empty-state">
              <div className="ta-empty-icon">⏰</div>
              <h3>You haven't checked in yet today</h3>
              <p>
                Scan the QR code at reception to mark your attendance. Your
                check-in time will appear here immediately.
              </p>
            </div>
          ) : (
            /* Checked in */
            <div className="ta-today-card">
              <div className="ta-today-status-row">
                {statusBadge(today.status)}
                {methodBadge(today.check_in_method)}
                {today.minutes_late > 0 && (
                  <span className="ta-badge ta-late">
                    ⏰ {today.minutes_late} min late
                  </span>
                )}
              </div>

              <div className="ta-time-grid">
                <div className="ta-time-block">
                  <span className="ta-time-label">Check-In</span>
                  <span className="ta-time-value">
                    {formatTime(today.check_in_at)}
                  </span>
                  <span className="ta-time-sub">
                    {today.check_in_at
                      ? formatDate(today.check_in_at)
                      : 'Not yet'}
                  </span>
                </div>

                <div className="ta-time-arrow">→</div>

                <div className="ta-time-block">
                  <span className="ta-time-label">Check-Out</span>
                  <span className="ta-time-value">
                    {formatTime(today.check_out_at)}
                  </span>
                  <span className="ta-time-sub">
                    {today.check_out_at
                      ? formatDate(today.check_out_at)
                      : 'Not yet checked out'}
                  </span>
                </div>
              </div>

              {/* Proxy info */}
              {today.check_in_method === 'proxy' && today.proxy_name && (
                <div className="ta-proxy-info">
                  <span className="ta-proxy-icon">🤝</span>
                  <div>
                    <strong>Checked in by {today.proxy_name}</strong>
                    <span>
                      Your colleague took a photo of you and verified your arrival
                      at reception.
                    </span>
                  </div>
                </div>
              )}

              {/* Early departure warning */}
              {today.minutes_early_leave > 0 && (
                <div className="ta-early-info">
                  ⏱️ You left <strong>{today.minutes_early_leave} minutes</strong>{' '}
                  before closing time.
                </div>
              )}

              {/* Check-in photo (if present) */}
              {photoUrl && (
                <div className="ta-photo-section">
                  <div className="ta-photo-label">
                    📸 Your check-in photo{' '}
                    <span className="ta-photo-note">
                      (auto-deletes after 48 hours)
                    </span>
                  </div>
                  <img
                    src={photoUrl}
                    alt="Check-in"
                    className="ta-photo-thumb"
                    onClick={() => window.open(photoUrl, '_blank')}
                  />
                </div>
              )}
            </div>
          )}

          {/* Tips / instructions */}
          {!today && (
            <div className="ta-tips">
              <h4>How to check in</h4>
              <ol>
                <li>Open the <strong>📲 Check-In</strong> tab in your dashboard</li>
                <li>Tap <strong>Scan Attendance QR</strong></li>
                <li>Point your phone at the QR code at reception</li>
                <li>Your arrival is recorded automatically</li>
              </ol>
              <p className="ta-tips-footnote">
                No phone today? Ask a colleague to check in for you using the
                "For a Colleague" option — they'll take your photo so the admin
                can verify.
              </p>
            </div>
          )}
        </>
      )}

      {/* ============================================
          HISTORY VIEW
          ============================================ */}
      {view === 'history' && (
        <>
          {/* Summary cards */}
          <div className="ta-summary-grid">
            <div className="ta-summary-card">
              <span className="ta-summary-value ta-summary-present">
                {summary.present}
              </span>
              <span className="ta-summary-label">Present</span>
            </div>
            <div className="ta-summary-card">
              <span className="ta-summary-value ta-summary-late">
                {summary.late}
              </span>
              <span className="ta-summary-label">Late</span>
            </div>
            <div className="ta-summary-card">
              <span className="ta-summary-value ta-summary-absent">
                {summary.absent}
              </span>
              <span className="ta-summary-label">Absent</span>
            </div>
            <div className="ta-summary-card">
              <span className="ta-summary-value ta-summary-leave">
                {summary.onLeave}
              </span>
              <span className="ta-summary-label">On Leave</span>
            </div>
            <div className="ta-summary-card">
              <span
                className={`ta-summary-value ${
                  summary.pct >= 90
                    ? 'ta-summary-excellent'
                    : summary.pct >= 75
                    ? 'ta-summary-good'
                    : 'ta-summary-warn'
                }`}
              >
                {summary.pct}%
              </span>
              <span className="ta-summary-label">Attendance</span>
            </div>
          </div>

          {/* Filters */}
          <div className="ta-history-filters">
            <label>Show last</label>
            <select
              value={historyDays}
              onChange={(e) => setHistoryDays(parseInt(e.target.value) || 30)}
            >
              <option value={7}>7 days</option>
              <option value={30}>30 days</option>
              <option value={60}>60 days</option>
              <option value={90}>90 days</option>
            </select>
            <button
              className="ta-refresh-btn"
              onClick={loadHistory}
              disabled={historyLoading}
            >
              🔄 Refresh
            </button>
          </div>

          {/* History table */}
          {historyLoading ? (
            <div className="ta-loading">
              <div className="ta-spinner" />
              <p>Loading history…</p>
            </div>
          ) : history.length === 0 ? (
            <div className="ta-empty-state">
              <div className="ta-empty-icon">📊</div>
              <h3>No attendance records yet</h3>
              <p>
                Your attendance history will appear here after you check in for
                the first time.
              </p>
            </div>
          ) : (
            <div className="ta-table-container">
              <table className="ta-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Check-In</th>
                    <th>Check-Out</th>
                    <th>Method</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((row, idx) => (
                    <tr key={idx}>
                      <td>
                        <strong>{formatDate(row.attendance_date)}</strong>
                      </td>
                      <td>{statusBadge(row.status)}</td>
                      <td>{formatTime(row.check_in_at)}</td>
                      <td>{formatTime(row.check_out_at)}</td>
                      <td>
                        {methodBadge(row.check_in_method) || (
                          <span className="ta-muted">—</span>
                        )}
                        {row.check_in_method === 'proxy' && row.proxy_name && (
                          <div className="ta-proxy-name">
                            by {row.proxy_name}
                          </div>
                        )}
                      </td>
                      <td>
                        {row.minutes_late > 0 && (
                          <span className="ta-note ta-note-late">
                            ⏰ {row.minutes_late}m late
                          </span>
                        )}
                        {row.minutes_early_leave > 0 && (
                          <span className="ta-note ta-note-early">
                            ⏱️ {row.minutes_early_leave}m early
                          </span>
                        )}
                        {row.minutes_late === 0 &&
                          row.minutes_early_leave === 0 && (
                            <span className="ta-muted">—</span>
                          )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default TeacherAttendance;