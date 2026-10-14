/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import { supabase } from '../../services/supabase/supabaseClient';

interface Props {
    classId: string;
    className: string;
    currentUserId: string;
    institutionId: string;
    onSaved?: () => void;
    onToast: (
      type: 'success' | 'error' | 'info' | 'warning',
      text: string
    ) => void;
  }

interface Student {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
}

type Status = 'present' | 'absent' | 'late' | 'excused';

export function ClassTeacherAttendance({ classId, className, currentUserId, institutionId }: Props) {
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<Record<string, Status>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Load class students
  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from('students')
        .select('id, student_id, first_name, last_name')
        .eq('class_id', classId)
        .eq('is_active', true)
        .order('last_name');
      setStudents((data || []) as Student[]);
      setLoading(false);
    })();
  }, [classId]);

  // Load existing attendance for the chosen date
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('student_attendance')
        .select('student_id, status')
        .eq('class_id', classId)
        .eq('date', date);

      const map: Record<string, Status> = {};
      (data || []).forEach((r: any) => { map[r.student_id] = r.status; });
      setAttendance(map);
    })();
  }, [classId, date]);

  const setStudentStatus = (id: string, status: Status) => {
    setAttendance((prev) => ({ ...prev, [id]: status }));
  };

  const markAll = (status: Status) => {
    const next: Record<string, Status> = {};
    students.forEach((s) => { next[s.id] = status; });
    setAttendance(next);
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const rows = students.map((s) => ({
        institution_id: institutionId,
        class_id: classId,
        student_id: s.id,
        date,
        status: attendance[s.id] || 'present',
        marked_by: currentUserId,
      }));

      const { error } = await supabase
        .from('student_attendance')
        .upsert(rows, { onConflict: 'student_id,date' });

      if (error) throw error;
      setMessage('✅ Attendance saved');
    } catch (err: any) {
      setMessage(err.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="dashboard-section">
      <div className="section-header-actions">
        <h2>🧑‍🏫 {className} — Daily Attendance</h2>
        <div className="header-actions-group">
          <input
            type="date"
            className="filter-select"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
          />
          <button className="btn-secondary" onClick={() => markAll('present')}>All Present</button>
          <button className="btn-secondary" onClick={() => markAll('absent')}>All Absent</button>
        </div>
      </div>

      {message && <div className="alert alert-info">{message}</div>}

      {loading ? (
        <div className="loading-spinner"><div className="spinner" /></div>
      ) : students.length === 0 ? (
        <div className="empty-state"><div className="empty-state-icon">🎓</div><p>No students in this class.</p></div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr><th>Student ID</th><th>Name</th><th>Status</th></tr>
            </thead>
            <tbody>
              {students.map((s) => {
                const status = attendance[s.id] || 'present';
                return (
                  <tr key={s.id}>
                    <td><strong>{s.student_id}</strong></td>
                    <td>{s.first_name} {s.last_name}</td>
                    <td>
                      <div className="att-status-group">
                        {(['present','absent','late','excused'] as Status[]).map((st) => (
                          <button
                            key={st}
                            className={`att-status-btn ${status === st ? 'active ' + st : ''}`}
                            onClick={() => setStudentStatus(s.id, st)}
                          >
                            {st === 'present' ? '✓ Present' :
                             st === 'absent' ? '✕ Absent' :
                             st === 'late' ? '⏰ Late' :
                             '📝 Excused'}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
        <button className="btn-primary" disabled={saving} onClick={handleSave}>
          {saving ? 'Saving…' : '💾 Save Attendance'}
        </button>
      </div>
    </div>
  );
}

export default ClassTeacherAttendance;