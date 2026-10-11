/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../services/supabase/supabaseClient';
import './TeacherSubmissionsView.css';

// ============================================
// TYPES — matches the actual lesson_notes schema
// ============================================

interface LessonRecord {
  id: string;
  title: string;
  course_code: string | null;
  topic: string | null;
  level: string | null;
  content: string | null;
  duration_minutes: number | null;
  objectives: string[] | null;
  materials: string[] | null;
  resources: string[] | null;
  ai_generated: boolean | null;
  usage_count: number | null;
  is_published: boolean;
  created_by: string;
  teacher_name: string;
  created_at: string;
  updated_at: string | null;
  published_at: string | null;
}

interface TeacherGroup {
  teacher_id: string;
  teacher_name: string;
  notes: LessonRecord[];
  plans: LessonRecord[];
}

interface Props {
  institutionId: string;
}

type Kind = 'notes' | 'plans';

// ============================================
// COMPONENT
// ============================================

export const TeacherSubmissionsView = ({ institutionId }: Props) => {
  const [kind, setKind] = useState<Kind>('notes');
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<LessonRecord[]>([]);
  const [teachers, setTeachers] = useState<{ id: string; name: string }[]>([]);
  const [selectedTeacher, setSelectedTeacher] = useState<string>('all');
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRecord, setSelectedRecord] = useState<LessonRecord | null>(null);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);

  // ---------- Load teachers ----------
  useEffect(() => {
    if (!institutionId) return;
    (async () => {
      const { data } = await supabase
        .from('profiles')
        .select('id, first_name, last_name')
        .eq('institution_id', institutionId)
        .in('role', ['teacher', 'lecturer'])
        .eq('is_active', true);

      setTeachers(
        (data || []).map((t: any) => ({
          id: t.id,
          name: `${t.first_name || ''} ${t.last_name || ''}`.trim(),
        }))
      );
    })();
  }, [institutionId]);

  // ---------- Load records ----------
  const loadRecords = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    setMessage(null);

    try {
      const { data, error } = await supabase
        .from('lesson_notes')
        .select(
          'id, title, course_code, topic, level, content, duration_minutes, objectives, materials, resources, ai_generated, usage_count, is_published, created_by, created_at, updated_at, published_at'
        )
        .eq('institution_id', institutionId)
        .eq('is_published', true)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const teacherMap = new Map(teachers.map((t) => [t.id, t.name]));

      const all: LessonRecord[] = (data || []).map((r: any) => ({
        id: r.id,
        title: r.title || '',
        course_code: r.course_code || null,
        topic: r.topic || null,
        level: r.level || null,
        content: r.content || null,
        duration_minutes: r.duration_minutes || null,
        objectives: Array.isArray(r.objectives) ? r.objectives : null,
        materials: Array.isArray(r.materials) ? r.materials : null,
        resources: Array.isArray(r.resources) ? r.resources : null,
        ai_generated: r.ai_generated ?? false,
        usage_count: r.usage_count ?? 0,
        is_published: r.is_published,
        created_by: r.created_by,
        teacher_name: teacherMap.get(r.created_by) || 'Unknown',
        created_at: r.created_at,
        updated_at: r.updated_at || null,
        published_at: r.published_at || null,
      }));

      setRecords(all);
    } catch (err: any) {
      console.error('Error loading records:', err);
      setMessage({ type: 'error', text: err.message || 'Failed to load submissions' });
    } finally {
      setLoading(false);
    }
  }, [institutionId, teachers]);

  useEffect(() => {
    if (teachers.length > 0) loadRecords();
  }, [teachers.length, loadRecords]);

  // ---------- Classify notes vs plans ----------
  const classify = (r: LessonRecord): Kind => {
    const t = (r.title || '').toLowerCase();
    const isPlan =
      t.startsWith('lesson plan:') ||
      (t.includes('lesson plan') && !t.includes('lesson note'));
    if (isPlan) return 'plans';
    return 'notes';
  };

  // ---------- Build derived filter lists ----------
  const courseCodes = Array.from(
    new Set(records.map((r) => r.course_code).filter(Boolean))
  ).sort() as string[];

  const levelCodes = Array.from(
    new Set(records.map((r) => r.level).filter(Boolean))
  ).sort() as string[];

  // ---------- Filter ----------
  const filtered = records
    .filter((r) => classify(r) === kind)
    .filter((r) => (selectedTeacher === 'all' ? true : r.created_by === selectedTeacher))
    .filter((r) =>
      selectedCourse === 'all' ? true : r.course_code === selectedCourse
    )
    .filter((r) => (selectedLevel === 'all' ? true : r.level === selectedLevel))
    .filter((r) => {
      if (!searchTerm) return true;
      const t = searchTerm.toLowerCase();
      return (
        r.title.toLowerCase().includes(t) ||
        (r.course_code || '').toLowerCase().includes(t) ||
        (r.topic || '').toLowerCase().includes(t) ||
        (r.level || '').toLowerCase().includes(t) ||
        r.teacher_name.toLowerCase().includes(t)
      );
    });

  // ---------- Group by teacher ----------
  const grouped: TeacherGroup[] = [];
  const byTeacher = new Map<string, TeacherGroup>();
  filtered.forEach((r) => {
    let g = byTeacher.get(r.created_by);
    if (!g) {
      g = {
        teacher_id: r.created_by,
        teacher_name: r.teacher_name,
        notes: [],
        plans: [],
      };
      byTeacher.set(r.created_by, g);
      grouped.push(g);
    }
    g[kind].push(r);
  });

  const formatDate = (iso: string | null) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('en-NG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="teacher-submissions-view">
      <div className="tsv-header">
        <div>
          <h2>📤 Teacher Submissions</h2>
          <p className="tsv-subtitle">
            View published lesson notes and lesson plans from all teachers
          </p>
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

      {/* Kind toggle */}
      <div className="tsv-kind-toggle">
        <button
          className={`tsv-kind-btn ${kind === 'notes' ? 'active' : ''}`}
          onClick={() => setKind('notes')}
        >
          📖 Lesson Notes
          <span className="tsv-kind-count">
            {records.filter((r) => classify(r) === 'notes').length}
          </span>
        </button>
        <button
          className={`tsv-kind-btn ${kind === 'plans' ? 'active' : ''}`}
          onClick={() => setKind('plans')}
        >
          📋 Lesson Plans
          <span className="tsv-kind-count">
            {records.filter((r) => classify(r) === 'plans').length}
          </span>
        </button>
      </div>

      {/* Filters */}
      <div className="tsv-filters">
        <input
          type="text"
          placeholder="🔍 Search by title, topic, course code…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="tsv-search"
        />
        <select
          value={selectedTeacher}
          onChange={(e) => setSelectedTeacher(e.target.value)}
          className="tsv-select"
        >
          <option value="all">All Teachers</option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name || 'Unnamed'}
            </option>
          ))}
        </select>
        <select
          value={selectedCourse}
          onChange={(e) => setSelectedCourse(e.target.value)}
          className="tsv-select"
        >
          <option value="all">All Courses</option>
          {courseCodes.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={selectedLevel}
          onChange={(e) => setSelectedLevel(e.target.value)}
          className="tsv-select"
        >
          <option value="all">All Levels</option>
          {levelCodes.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <button className="btn-secondary" onClick={loadRecords} disabled={loading}>
          🔄 Refresh
        </button>
        <span className="tsv-count">{filtered.length} records</span>
      </div>

      {/* Body */}
      {loading ? (
        <div className="tsv-loading">
          <div className="spinner"></div>
          <p>Loading submissions…</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="tsv-empty">
          <div className="tsv-empty-icon">{kind === 'notes' ? '📖' : '📋'}</div>
          <p>
            No published {kind === 'notes' ? 'lesson notes' : 'lesson plans'} found.
          </p>
        </div>
      ) : (
        <div className="tsv-groups">
          {grouped.map((g) => (
            <div key={g.teacher_id} className="tsv-group">
              <div className="tsv-group-header">
                <div className="tsv-group-name">
                  👩‍🏫 <strong>{g.teacher_name || 'Unknown'}</strong>
                </div>
                <span className="tsv-group-count">
                  {g[kind].length} {kind === 'notes' ? 'note' : 'plan'}
                  {g[kind].length === 1 ? '' : 's'}
                </span>
              </div>

              <div className="tsv-table-container">
                <table className="tsv-table">
                  <thead>
                    <tr>
                      <th style={{ width: 40 }}>#</th>
                      <th>Title</th>
                      <th>Topic</th>
                      <th>Course Code</th>
                      <th>Level</th>
                      <th>Duration</th>
                      <th>Published</th>
                      <th style={{ width: 100 }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g[kind].map((r, idx) => (
                      <tr key={r.id}>
                        <td className="tsv-num">{idx + 1}</td>
                        <td>
                          <strong>
                            {r.title.replace(/^(lesson note|lesson plan):\s*/i, '')}
                          </strong>
                          {r.ai_generated && (
                            <span className="tsv-ai-badge"> 🤖 AI</span>
                          )}
                        </td>
                        <td>{r.topic || '—'}</td>
                        <td>
                          {r.course_code ? (
                            <span className="tsv-code-badge">{r.course_code}</span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>{r.level || '—'}</td>
                        <td>
                          {r.duration_minutes
                            ? `${r.duration_minutes} min`
                            : '—'}
                        </td>
                        <td>{formatDate(r.created_at)}</td>
                        <td>
                          <button
                            className="tsv-view-btn"
                            onClick={() => setSelectedRecord(r)}
                          >
                            👁️ View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Content modal */}
      {selectedRecord && (
        <div className="tsv-modal-overlay" onClick={() => setSelectedRecord(null)}>
          <div className="tsv-modal" onClick={(e) => e.stopPropagation()}>
            <div className="tsv-modal-header">
              <div>
                <h3>
                  {selectedRecord.title.replace(
                    /^(lesson note|lesson plan):\s*/i,
                    ''
                  )}
                </h3>
                <p className="tsv-modal-meta">
                  {selectedRecord.teacher_name}
                  {selectedRecord.topic && ` · ${selectedRecord.topic}`}
                  {selectedRecord.course_code && ` · ${selectedRecord.course_code}`}
                  {selectedRecord.level && ` · ${selectedRecord.level}`}
                  {selectedRecord.duration_minutes &&
                    ` · ${selectedRecord.duration_minutes} min`}
                </p>
              </div>
              <button className="close-btn" onClick={() => setSelectedRecord(null)}>
                ✕
              </button>
            </div>

            <div className="tsv-modal-body">
              {/* Structured metadata */}
              {selectedRecord.objectives && selectedRecord.objectives.length > 0 && (
                <div className="tsv-modal-section">
                  <h4>🎯 Learning Objectives</h4>
                  <ul>
                    {selectedRecord.objectives.map((o, i) => (
                      <li key={i}>{o}</li>
                    ))}
                  </ul>
                </div>
              )}

              {selectedRecord.materials && selectedRecord.materials.length > 0 && (
                <div className="tsv-modal-section">
                  <h4>🧰 Materials</h4>
                  <ul>
                    {selectedRecord.materials.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}

              {selectedRecord.resources && selectedRecord.resources.length > 0 && (
                <div className="tsv-modal-section">
                  <h4>📚 Resources</h4>
                  <ul>
                    {selectedRecord.resources.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}

              {selectedRecord.content && (
                <div className="tsv-modal-section">
                  <h4>📝 Content</h4>
                  <pre className="tsv-content">{selectedRecord.content}</pre>
                </div>
              )}

              {!selectedRecord.content &&
                (!selectedRecord.objectives || selectedRecord.objectives.length === 0) &&
                (!selectedRecord.materials || selectedRecord.materials.length === 0) &&
                (!selectedRecord.resources || selectedRecord.resources.length === 0) && (
                  <p className="tsv-no-content">
                    No content available for this record.
                  </p>
                )}
            </div>

            <div className="tsv-modal-footer">
              <span className="tsv-modal-date">
                Published {formatDate(selectedRecord.published_at || selectedRecord.created_at)}
                {selectedRecord.usage_count != null &&
                  selectedRecord.usage_count > 0 &&
                  ` · Used ${selectedRecord.usage_count} time${selectedRecord.usage_count === 1 ? '' : 's'}`}
              </span>
              <button
                className="btn-secondary"
                onClick={() => setSelectedRecord(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeacherSubmissionsView;