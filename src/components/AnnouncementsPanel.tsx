import { useEffect, useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import { supabase, withTimeout } from '../services/supabase/supabaseClient';
import './AnnouncementsPanel.css';

interface Announcement {
  id: string;
  title: string;
  body: string | null;
  body_html: string | null;
  category: 'update' | 'maintenance' | 'feature' | 'alert';
  section: 'general' | 'training' | 'maintenance' | 'billing' | 'feature' | 'alert';
  is_pinned: boolean;
  created_at: string;
  updated_at: string | null;
}

const SECTION_META: Record<
  Announcement['section'],
  { label: string; icon: string }
> = {
  general: { label: 'General', icon: '📢' },
  training: { label: 'Teacher Training', icon: '🎓' },
  maintenance: { label: 'Maintenance', icon: '🛠️' },
  billing: { label: 'Billing & Credits', icon: '💳' },
  feature: { label: 'New Features', icon: '✨' },
  alert: { label: 'Critical Alerts', icon: '⚠️' },
};

const SECTION_ORDER: Announcement['section'][] = [
  'alert',
  'training',
  'feature',
  'billing',
  'maintenance',
  'general',
];

export const AnnouncementsPanel = () => {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const load = async () => {
      try {
        const { data, error } = await withTimeout(
          supabase
            .from('platform_announcements')
            .select('*')
            .order('is_pinned', { ascending: false })
            .order('created_at', { ascending: false })
            .limit(100),
          15000,
          'Load announcements',
        );
        if (!error && data) setItems(data as Announcement[]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const grouped = useMemo(() => {
    const map: Record<string, Announcement[]> = {};
    for (const a of items) {
      (map[a.section] ||= []).push(a);
    }
    return map;
  }, [items]);

  const toggleExpand = (id: string) =>
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  if (loading) {
    return <div className="ann-loading">Loading announcements…</div>;
  }

  if (items.length === 0) {
    return (
      <div className="ann-empty">
        <div className="ann-empty-icon">📭</div>
        <p>No announcements yet.</p>
      </div>
    );
  }

  return (
    <div className="ann-panel">
      {SECTION_ORDER.filter((s) => grouped[s]?.length).map((section) => {
        const meta = SECTION_META[section];
        return (
          <section key={section} className="ann-section">
            <header className="ann-section-header">
              <span className="ann-section-icon">{meta.icon}</span>
              <h3>{meta.label}</h3>
              <span className="ann-section-count">{grouped[section].length}</span>
            </header>

            <div className="ann-list">
              {grouped[section].map((a) => {
                const isOpen = expanded[a.id] ?? false;
                const html = a.body_html || `<p>${a.body ?? ''}</p>`;
                const sanitized = DOMPurify.sanitize(html);
                return (
                  <article
                    key={a.id}
                    className={`ann-card ${a.is_pinned ? 'pinned' : ''}`}
                  >
                    <div
                      className="ann-card-header"
                      onClick={() => toggleExpand(a.id)}
                      role="button"
                      tabIndex={0}
                    >
                      {a.is_pinned && (
                        <span className="ann-pin" title="Pinned">
                          📌
                        </span>
                      )}
                      <h4>{a.title}</h4>
                      <span className="ann-time">
                        {new Date(a.created_at).toLocaleDateString('en-NG', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                      <span className="ann-chevron">{isOpen ? '▾' : '▸'}</span>
                    </div>

                    {isOpen && (
                      <div
                        className="ann-body"
                        dangerouslySetInnerHTML={{ __html: sanitized }}
                      />
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
};