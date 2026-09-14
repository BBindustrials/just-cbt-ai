/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from 'react';

interface LogEntry {
  id: number;
  level: 'log' | 'info' | 'warn' | 'error' | 'network';
  message: string;
  args?: any[];
  timestamp: string;
}

interface DebugConsoleProps {
  enabled?: boolean;
  position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  maxEntries?: number;
  defaultOpen?: boolean;
}

// Global emitter so other files can push custom events
type Listener = (entry: LogEntry) => void;
const listeners: Set<Listener> = new Set();
let idCounter = 0;

export const pushDebugLog = (
  level: LogEntry['level'],
  message: string,
  args?: any[]
) => {
  const entry: LogEntry = {
    id: ++idCounter,
    level,
    message,
    args,
    timestamp: new Date().toLocaleTimeString(),
  };
  listeners.forEach((l) => {
    try {
      l(entry);
    } catch (e) {
      /* ignore */
    }
  });
};

export const DebugConsole = ({
  enabled = true,
  position = 'bottom-right',
  maxEntries = 300,
  defaultOpen = true,
}: DebugConsoleProps) => {
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [open, setOpen] = useState(defaultOpen);
  const [filter, setFilter] = useState<'all' | 'error' | 'warn' | 'log'>('all');
  const [autoScroll, setAutoScroll] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(false);

  // ---------- Patch console once ----------
  useEffect(() => {
    if (!enabled) return;
    if (mountedRef.current) return; // only patch once per app lifetime
    mountedRef.current = true;

    const original = {
      log: console.log.bind(console),
      info: console.info.bind(console),
      warn: console.warn.bind(console),
      error: console.error.bind(console),
    };

    const safeStringify = (v: any): string => {
      try {
        if (typeof v === 'string') return v;
        if (v instanceof Error) return `${v.name}: ${v.message}`;
        return JSON.stringify(v, null, 0);
      } catch {
        return String(v);
      }
    };

    const fmtArgs = (args: any[]) =>
      args
        .map((a) => (typeof a === 'string' ? a : safeStringify(a)))
        .join(' ');

    (['log', 'info', 'warn', 'error'] as const).forEach((level) => {
      (console as any)[level] = (...args: any[]) => {
        // Forward to real console
        original[level](...args);
        // Push to overlay
        pushDebugLog(level, fmtArgs(args), args);
      };
    });

    return () => {
      // Do not restore — we want it to keep capturing for the app's lifetime.
    };
  }, [enabled]);

  // ---------- Subscribe to log entries ----------
  useEffect(() => {
    if (!enabled) return;

    const handler: Listener = (entry) => {
      setEntries((prev) => {
        const next = [...prev, entry];
        return next.length > maxEntries ? next.slice(next.length - maxEntries) : next;
      });
    };

    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, [enabled, maxEntries]);

  // ---------- Patch fetch for network logs ----------
  useEffect(() => {
    if (!enabled) return;
    if ((window as any).__fetchPatched) return;
    (window as any).__fetchPatched = true;

    const origFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : (input as any).url || String(input);
      const method = init?.method || 'GET';
      const start = performance.now();
      pushDebugLog('network', `→ ${method} ${url}`);

      try {
        const res = await origFetch(input, init);
        const ms = Math.round(performance.now() - start);
        const ok = res.ok ? '✅' : '❌';
        pushDebugLog(
          'network',
          `${ok} ${res.status} ${method} ${url} (${ms}ms)`
        );
        return res;
      } catch (err: any) {
        const ms = Math.round(performance.now() - start);
        pushDebugLog(
          'network',
          `❌ NETWORK ERROR ${method} ${url} (${ms}ms): ${err?.message || err}`
        );
        throw err;
      }
    };
  }, [enabled]);

  // ---------- Patch Supabase-style console output ----------
  useEffect(() => {
    if (!enabled) return;
    if ((window as any).__errorPatched) return;
    (window as any).__errorPatched = true;

    window.addEventListener('error', (e) => {
      pushDebugLog('error', `window.onerror: ${e.message} @ ${e.filename}:${e.lineno}`);
    });

    window.addEventListener('unhandledrejection', (e: any) => {
      pushDebugLog(
        'error',
        `unhandledrejection: ${e?.reason?.message || String(e?.reason)}`
      );
    });
  }, [enabled]);

  // ---------- Auto-scroll ----------
  useEffect(() => {
    if (!open || !autoScroll) return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries, open, autoScroll]);

  if (!enabled) return null;

  const filtered = entries.filter((e) => {
    if (filter === 'all') return true;
    if (filter === 'error') return e.level === 'error';
    if (filter === 'warn') return e.level === 'warn' || e.level === 'error';
    if (filter === 'log') return e.level === 'log' || e.level === 'info' || e.level === 'network';
    return true;
  });

  const errorCount = entries.filter((e) => e.level === 'error').length;
  const warnCount = entries.filter((e) => e.level === 'warn').length;

  const positionStyle: React.CSSProperties =
    position === 'bottom-right'
      ? { bottom: 16, right: 16 }
      : position === 'bottom-left'
      ? { bottom: 16, left: 16 }
      : position === 'top-right'
      ? { top: 16, right: 16 }
      : { top: 16, left: 16 };

  const levelColor: Record<LogEntry['level'], string> = {
    log: '#e5e7eb',
    info: '#93c5fd',
    warn: '#fbbf24',
    error: '#fca5a5',
    network: '#a7f3d0',
  };

  return (
    <div
      style={{
        position: 'fixed',
        zIndex: 2147483647,
        width: open ? 480 : 'auto',
        maxWidth: '90vw',
        ...positionStyle,
        fontFamily:
          'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        fontSize: 12,
        lineHeight: 1.4,
        color: '#e5e7eb',
      }}
    >
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          style={{
            background: '#111827',
            color: '#fff',
            border: '1px solid #374151',
            borderRadius: 8,
            padding: '8px 12px',
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
          }}
        >
          🐞 Console ({entries.length}){' '}
          {errorCount > 0 && (
            <span style={{ color: '#fca5a5' }}>• {errorCount} err</span>
          )}{' '}
          {warnCount > 0 && <span style={{ color: '#fbbf24' }}>• {warnCount} warn</span>}
        </button>
      ) : (
        <div
          style={{
            background: 'rgba(17, 24, 39, 0.98)',
            border: '1px solid #374151',
            borderRadius: 10,
            boxShadow: '0 10px 30px rgba(0,0,0,0.6)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            maxHeight: '60vh',
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '6px 10px',
              background: '#0b1220',
              borderBottom: '1px solid #374151',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontWeight: 700 }}>🐞 On-Screen Console</span>
              <span style={{ color: '#9ca3af' }}>({entries.length})</span>
              {errorCount > 0 && (
                <span style={{ color: '#fca5a5' }}>err: {errorCount}</span>
              )}
              {warnCount > 0 && <span style={{ color: '#fbbf24' }}>warn: {warnCount}</span>}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => setFilter('all')} style={btn(filter === 'all')}>
                All
              </button>
              <button
                onClick={() => setFilter('log')}
                style={btn(filter === 'log')}
              >
                Logs
              </button>
              <button
                onClick={() => setFilter('warn')}
                style={btn(filter === 'warn')}
              >
                Warn
              </button>
              <button
                onClick={() => setFilter('error')}
                style={btn(filter === 'error')}
              >
                Err
              </button>
              <button
                onClick={() => setEntries([])}
                style={btn(false)}
                title="Clear"
              >
                🗑
              </button>
              <button
                onClick={() => setOpen(false)}
                style={btn(false)}
                title="Minimize"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Auto-scroll toggle */}
          <div
            style={{
              padding: '4px 10px',
              background: '#0f172a',
              borderBottom: '1px solid #1f2937',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              color: '#9ca3af',
            }}
          >
            <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <input
                type="checkbox"
                checked={autoScroll}
                onChange={(e) => setAutoScroll(e.target.checked)}
              />
              auto-scroll
            </label>
          </div>

          {/* Log body */}
          <div
            ref={scrollRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              const atBottom =
                el.scrollHeight - el.scrollTop - el.clientHeight < 40;
              if (!atBottom && autoScroll) setAutoScroll(false);
            }}
            style={{
              padding: '6px 10px',
              overflowY: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {filtered.length === 0 ? (
              <div style={{ color: '#6b7280' }}>No logs yet…</div>
            ) : (
              filtered.map((e) => (
                <div
                  key={e.id}
                  style={{
                    borderBottom: '1px solid #1f2937',
                    padding: '4px 0',
                  }}
                >
                  <span style={{ color: '#6b7280' }}>{e.timestamp} </span>
                  <span
                    style={{
                      color: levelColor[e.level],
                      fontWeight: 700,
                      marginRight: 6,
                      textTransform: 'uppercase',
                    }}
                  >
                    {e.level}
                  </span>
                  <span style={{ color: '#e5e7eb' }}>{e.message}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const btn = (active: boolean): React.CSSProperties => ({
  background: active ? '#2563eb' : '#1f2937',
  color: '#fff',
  border: '1px solid #374151',
  borderRadius: 6,
  padding: '3px 8px',
  cursor: 'pointer',
  fontSize: 11,
});