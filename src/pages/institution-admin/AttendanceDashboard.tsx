/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../services/supabase/supabaseClient';
import './AttendanceDashboard.css';

interface AttendanceRow {
  id: string;
  teacher_id: string;
  teacher_name: string;
  email: string;
  check_in_at: string | null;
  check_out_at: string | null;
  status: 'present' | 'late' | 'absent' | 'on_leave' | 'half_day' | 'excused';
  minutes_late: number;
  minutes_early_leave: number;
  check_in_method: 'qr' | 'proxy' | 'manual' | 'auto' | null;
  proxy_by: string | null;
  proxy_name: string | null;
  check_in_photo_url: string | null;
  check_in_photo_path: string | null;
}

interface DailyOverview {
  date: string;
  expected: number;
  present: number;
  absent: number;
  on_leave: number;
  late: number;
  proxy: number;
  rows: AttendanceRow[];
}

interface MonthlyRow {
  teacher_id: string;
  teacher_name: string;
  email: string;
  total_working_days: number;
  days_present: number;
  days_late: number;
  days_absent: number;
  days_on_leave: number;
  early_departures: number;
  attendance_pct: number;
  flags: string[];
}

interface Props {
  institutionId: string;
}

export const AttendanceDashboard = ({ institutionId }: Props) => {
  const [activeView, setActiveView] = useState<'today' | 'monthly'>('today');

  // Today state
  const [todayDate, setTodayDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [daily, setDaily] = useState<DailyOverview | null>(null);
  const [loadingDaily, setLoadingDaily] = useState(true);

  // Monthly state
  const [monthAnchor, setMonthAnchor] = useState<string>(
    new Date().toISOString().slice(0, 7) + '-01'
  );
  const [monthly, setMonthly] = useState<MonthlyRow[]>([]);
  const [loadingMonthly, setLoadingMonthly] = useState(false);

  // Photo modal
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);

  // ============================================
  // LOAD TODAY
  // ============================================
  const loadToday = useCallback(async () => {
    if (!institutionId) return;
    setLoadingDaily(true);
    try {
      // Trigger cleanup of expired photos (best-effort, ignore errors)
      void supabase.rpc('delete_expired_attendance_photos');
  
      const { data, error } = await supabase.rpc('teacher_attendance_daily_overview', {
        p_institution_id: institutionId,
        p_date: todayDate,
      });
      if (error) throw error;

      const overview = (data as unknown) as DailyOverview;

      // For each row that has a photo path, generate a signed URL
      const rowsWithUrls = await Promise.all(
        (overview.rows || []).map(async (row) => {
          if (!row.check_in_photo_path) return row;
          const { data: signed } = await supabase.storage
            .from('attendance-photos')
            .createSignedUrl(row.check_in_photo_path, 3600);
          return { ...row, check_in_photo_url: signed?.signedUrl || null };
        })
      );

      setDaily({ ...overview, rows: rowsWithUrls });
    } catch (err: any) {
      console.error('Error loading today attendance:', err);
      setMessage({ type: 'error', text: err.message || 'Failed to load attendance' });
      setDaily(null);
    } finally {
      setLoadingDaily(false);
    }
  }, [institutionId, todayDate]);

  // ============================================
  // LOAD MONTHLY
  // ============================================
  const loadMonthly = useCallback(async () => {
    if (!institutionId) return;
    setLoadingMonthly(true);
    try {
      const { data, error } = await supabase.rpc('teacher_attendance_monthly_report', {
        p_institution_id: institutionId,
        p_month: monthAnchor,
      });
      if (error) throw error;
      setMonthly((data || []) as MonthlyRow[]);
    } catch (err: any) {
      console.error('Error loading monthly report:', err);
      setMessage({ type: 'error', text: err.message || 'Failed to load monthly report' });
      setMonthly([]);
    } finally {
      setLoadingMonthly(false);
    }
  }, [institutionId, monthAnchor]);

  useEffect(() => {
    if (activeView === 'today') loadToday();
  }, [activeView, loadToday]);

  useEffect(() => {
    if (activeView === 'monthly') loadMonthly();
  }, [activeView, loadMonthly]);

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

  const statusBadge = (row: AttendanceRow) => {
    if (row.status === 'late') {
      return (
        <span className="att-badge att-late">
          ⏰ Late {row.minutes_late}m
        </span>
      );
    }
    if (row.status === 'present') {
      return <span className="att-badge att-present">✅ Present</span>;
    }
    if (row.status === 'absent') {
      return <span className="att-badge att-absent">❌ Absent</span>;
    }
    if (row.status === 'on_leave') {
      return <span className="att-badge att-leave">🌴 On Leave</span>;
    }
    if (row.status === 'excused') {
      return <span className="att-badge att-excused">📝 Excused</span>;
    }
    return <span className="att-badge">{row.status}</span>;
  };

  const methodBadge = (row: AttendanceRow) => {
    if (row.check_in_method === 'proxy') {
      return (
        <span className="att-badge att-proxy" title={`Proxy by ${row.proxy_name || 'unknown'}`}>
          ⚠️ Proxy {row.proxy_name ? `(${row.proxy_name})` : ''}
        </span>
      );
    }
    if (row.check_in_method === 'manual') {
      return <span className="att-badge att-manual">✍️ Manual</span>;
    }
    if (row.check_in_method === 'auto') {
      return <span className="att-badge att-auto">🤖 Auto</span>;
    }
    return <span className="att-badge att-qr">📱 QR</span>;
  };

  const formatMonth = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-NG', { month: 'long', year: 'numeric' });
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(monthAnchor);
    d.setMonth(d.getMonth() + delta);
    setMonthAnchor(d.toISOString().slice(0, 10));
  };

  // ============================================
  // RENDER
  // ============================================
  return (
    <div className="attendance-dashboard">
      <div className="att-header">
        <div>
          <h2>📅 Teacher Attendance</h2>
          <p className="att-subtitle">
            Track daily check-ins, late arrivals, and monthly patterns
          </p>
        </div>
        <div className="att-view-toggle">
          <button
            className={`att-view-btn ${activeView === 'today' ? 'active' : ''}`}
            onClick={() => setActiveView('today')}
          >
            📆 Today
          </button>
          <button
            className={`att-view-btn ${activeView === 'monthly' ? 'active' : ''}`}
            onClick={() => setActiveView('monthly')}
          >
            📊 Monthly Report
          </button>
        </div>
      </div>

      {message && (
        <div className={`alert alert-${message.type}`}>
          {message.text}
          <button className="alert-close" onClick={() => setMessage(null)}>
            ✕
          </button>
        </div>
      )}

      {/* ============================================
          TODAY VIEW
          ============================================ */}
      {activeView === 'today' && (
        <>
          <div className="att-filters">
            <label>Date</label>
            <input
              type="date"
              value={todayDate}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setTodayDate(e.target.value)}
            />
            <button className="btn-secondary" onClick={loadToday} disabled={loadingDaily}>
              🔄 Refresh
            </button>
          </div>

          {loadingDaily ? (
            <div className="att-loading">
              <div className="spinner"></div>
              <p>Loading attendance…</p>
            </div>
          ) : !daily ? (
            <div className="att-empty">
              <div className="att-empty-icon">📅</div>
              <p>No attendance data available for this date.</p>
            </div>
          ) : (
            <>
              {/* Summary cards */}
              <div className="att-summary-grid">
                <div className="att-stat">
                  <span className="att-stat-icon">👥</span>
                  <span className="att-stat-value">{daily.expected}</span>
                  <span className="att-stat-label">Expected</span>
                </div>
                <div className="att-stat att-stat-present">
                  <span className="att-stat-icon">✅</span>
                  <span className="att-stat-value">{daily.present}</span>
                  <span className="att-stat-label">Present</span>
                </div>
                <div className="att-stat att-stat-late">
                  <span className="att-stat-icon">⏰</span>
                  <span className="att-stat-value">{daily.late}</span>
                  <span className="att-stat-label">Late</span>
                </div>
                <div className="att-stat att-stat-absent">
                  <span className="att-stat-icon">❌</span>
                  <span className="att-stat-value">{daily.absent}</span>
                  <span className="att-stat-label">Absent</span>
                </div>
                <div className="att-stat att-stat-leave">
                  <span className="att-stat-icon">🌴</span>
                  <span className="att-stat-value">{daily.on_leave}</span>
                  <span className="att-stat-label">On Leave</span>
                </div>
                <div className="att-stat att-stat-proxy">
                  <span className="att-stat-icon">⚠️</span>
                  <span className="att-stat-value">{daily.proxy}</span>
                  <span className="att-stat-label">Proxy</span>
                </div>
              </div>

              {/* Rows table */}
              {daily.rows.length === 0 ? (
                <div className="att-empty">
                  <div className="att-empty-icon">👥</div>
                  <p>Nobody has checked in yet for this date.</p>
                </div>
              ) : (
                <div className="att-table-container">
                  <table className="att-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Teacher</th>
                        <th>Status</th>
                        <th>Check-in</th>
                        <th>Check-out</th>
                        <th>Method</th>
                        <th>Photo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {daily.rows.map((row, idx) => (
                        <tr key={row.id}>
                          <td className="att-num">{idx + 1}</td>
                          <td>
                            <strong>{row.teacher_name}</strong>
                            <div className="att-email">{row.email}</div>
                          </td>
                          <td>{statusBadge(row)}</td>
                          <td>{formatTime(row.check_in_at)}</td>
                          <td>
                            {row.check_out_at ? (
                              formatTime(row.check_out_at)
                            ) : (
                              <span className="att-muted">—</span>
                            )}
                            {row.minutes_early_leave > 0 && (
                              <span className="att-badge att-early">
                                ⏱️ Left {row.minutes_early_leave}m early
                              </span>
                            )}
                          </td>
                          <td>{methodBadge(row)}</td>
                          <td>
                            {row.check_in_photo_url ? (
                              <button
                                className="att-photo-btn"
                                onClick={() => setPhotoUrl(row.check_in_photo_url)}
                                title="View photo"
                              >
                                👁️ View
                              </button>
                            ) : (
                              <span className="att-muted">—</span>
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
        </>
      )}

      {/* ============================================
          MONTHLY VIEW
          ============================================ */}
      {activeView === 'monthly' && (
        <>
          <div className="att-filters">
            <button className="btn-secondary" onClick={() => shiftMonth(-1)}>
              ← Previous
            </button>
            <span className="att-month-label">{formatMonth(monthAnchor)}</span>
            <button
              className="btn-secondary"
              onClick={() => shiftMonth(1)}
              disabled={
                new Date(monthAnchor).getMonth() >= new Date().getMonth() &&
                new Date(monthAnchor).getFullYear() >= new Date().getFullYear()
              }
            >
              Next →
            </button>
            <button className="btn-secondary" onClick={loadMonthly} disabled={loadingMonthly}>
              🔄 Refresh
            </button>
          </div>

          {loadingMonthly ? (
            <div className="att-loading">
              <div className="spinner"></div>
              <p>Loading monthly report…</p>
            </div>
          ) : monthly.length === 0 ? (
            <div className="att-empty">
              <div className="att-empty-icon">📊</div>
              <p>No attendance records for this month.</p>
            </div>
          ) : (
            <div className="att-table-container">
              <table className="att-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Teacher</th>
                    <th>Attendance %</th>
                    <th>Present</th>
                    <th>Late</th>
                    <th>Absent</th>
                    <th>Leave</th>
                    <th>Early</th>
                    <th>Flags</th>
                  </tr>
                </thead>
                <tbody>
                  {monthly.map((row, idx) => {
                    const pct = Number(row.attendance_pct) || 0;
                    const pctClass =
                      pct >= 95 ? 'att-pct-excellent'
                        : pct >= 85 ? 'att-pct-good'
                        : pct >= 70 ? 'att-pct-warn'
                        : 'att-pct-critical';
                    return (
                      <tr key={row.teacher_id}>
                        <td className="att-num">{idx + 1}</td>
                        <td>
                          <strong>{row.teacher_name}</strong>
                          <div className="att-email">{row.email}</div>
                        </td>
                        <td>
                          <div className="att-pct-wrapper">
                            <div className="att-pct-bar">
                              <div
                                className={`att-pct-fill ${pctClass}`}
                                style={{ width: `${Math.min(100, pct)}%` }}
                              />
                            </div>
                            <span className={`att-pct-label ${pctClass}`}>
                              {pct}%
                            </span>
                          </div>
                        </td>
                        <td>{row.days_present}</td>
                        <td>{row.days_late}</td>
                        <td>{row.days_absent}</td>
                        <td>{row.days_on_leave}</td>
                        <td>{row.early_departures}</td>
                        <td>
                          {row.flags && row.flags.length > 0 ? (
                            <div className="att-flags">
                              {row.flags.map((f, i) => (
                                <span key={i} className="att-flag">
                                  🚩 {f}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="att-muted">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ============================================
          PHOTO MODAL
          ============================================ */}
      {photoUrl && (
        <div className="att-photo-modal" onClick={() => setPhotoUrl(null)}>
          <div className="att-photo-modal-inner" onClick={(e) => e.stopPropagation()}>
            <div className="att-photo-modal-header">
              <h3>Check-in Photo</h3>
              <button className="close-btn" onClick={() => setPhotoUrl(null)}>
                ✕
              </button>
            </div>
            <img src={photoUrl} alt="Check-in" className="att-photo-modal-img" />
            <div className="att-photo-modal-note">
              Auto-deletes 48 hours after check-in.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AttendanceDashboard;