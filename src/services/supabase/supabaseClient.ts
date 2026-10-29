import { createClient, SupabaseClient } from '@supabase/supabase-js';

// ============================================
// ENV VALIDATION
// ============================================
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const supabaseServiceKey = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY as string | undefined;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error(
    '❌ Missing Supabase environment variables. ' +
      'Ensure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set in .env',
  );
}

// ============================================
// PRUNE STALE SUPABASE TOKENS ON BOOT
// ============================================
// Prevents sb-*-auth-token keys from OLD projects from firing
// spurious onAuthStateChange events in the current app.
//
// Expected key for THIS project: sb-<ref>-auth-token
// Anything else starting with `sb-` and ending with `-auth-token`
// is from a previous project and gets removed.
export function pruneStaleSupabaseTokens(): void {
  if (typeof window === 'undefined' || !supabaseUrl) return;

  try {
    // Derive project ref from the URL (https://<ref>.supabase.co)
    const host = new URL(supabaseUrl).hostname; // e.g. "ehuiqybbsyrjmuzyxucu.supabase.co"
    const projectRef = host.split('.')[0];
    const expectedKey = `sb-${projectRef}-auth-token`;

    const removals: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (!key.startsWith('sb-')) continue;
      if (!key.endsWith('-auth-token')) continue;
      if (key === expectedKey) continue;
      if (key === 'sb-admin-auth-token') continue;
      removals.push(key);
    }

    removals.forEach((k) => window.localStorage.removeItem(k));

    if (removals.length > 0) {
      console.log(
        `🧹 Pruned ${removals.length} stale Supabase token(s). ` +
          `Expected key: ${expectedKey}`,
      );
      console.log('   Removed:', removals);
    }
  } catch (err) {
    // Never let cleanup crash boot
    console.warn('pruneStaleSupabaseTokens failed (ignored):', err);
  }
}

// ============================================
// MAIN CLIENT — manages the user session
// ============================================
export const supabase: SupabaseClient = createClient(
  supabaseUrl!,
  supabaseAnonKey!,
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
      storage: typeof window !== 'undefined' ? window.localStorage : undefined,
    },
    global: {
      headers: {
        'x-client-info': 'justcbt-web/1.0',
      },
    },
    db: { schema: 'public' },
  },
);

// ============================================
// ADMIN CLIENT — null if service key missing
// ============================================
// IMPORTANT: We must NOT create an admin client using the anon key.
// Two clients sharing the same anon key will fight over refresh tokens
// and can trigger spurious SIGNED_OUT events. Better to be null.
export const supabaseAdmin: SupabaseClient | null = supabaseServiceKey
  ? createClient(supabaseUrl!, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
        storageKey: 'sb-admin-auth-token',
      },
      global: {
        headers: {
          'x-client-info': 'justcbt-admin/1.0',
        },
      },
    })
  : null;

if (!supabaseServiceKey) {
  console.warn(
    '⚠️ VITE_SUPABASE_SERVICE_ROLE_KEY is not set. ' +
      'supabaseAdmin will be null; admin-only features will throw when used. ' +
      'This is correct in production (move those ops to an Edge Function).',
  );
}

// ============================================
// DEV-ONLY: TRACE signOut() CALLERS
// ============================================
// If you're bouncing to /login unexpectedly, this will print the exact
// file + line that called supabase.auth.signOut().
// Automatically disabled in production builds.
export function traceSignOut(): void {
  if (!import.meta.env.DEV) return;
  if (typeof window === 'undefined') return;

  const original = supabase.auth.signOut.bind(supabase.auth);
  // @ts-expect-error — intentionally patched for diagnostics only in DEV
  supabase.auth.signOut = async (...args: any[]) => {
    console.log(
      '%c🚪 supabase.auth.signOut() CALLED FROM:',
      'background:#dc2626;color:#fff;padding:3px 8px;border-radius:4px;font-weight:bold;',
      '\n' + new Error().stack?.split('\n').slice(1, 8).join('\n'),
    );
    return original(...args);
  };

  console.log('🔍 [DEV] signOut() tracer installed');
}

// ============================================
// withTimeout — bound every query
// ============================================
export async function withTimeout<T>(
  promise: PromiseLike<T>,
  ms = 15000,
  label = 'request',
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout>;

  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(
        new Error(
          `${label} timed out after ${Math.round(ms / 1000)}s. ` +
            `This usually means your session expired and the token refresh ` +
            `is stuck. Please refresh the page.`,
        ),
      );
    }, ms);
  });

  try {
    return await Promise.race([Promise.resolve(promise), timeout]);
  } finally {
    clearTimeout(timeoutId!);
  }
}

// ============================================
// recoverSession — coalesced refresh
// ============================================
let refreshInFlight: Promise<boolean> | null = null;

export async function recoverSession(
  thresholdMs = 2 * 60 * 1000,
): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) return false;

      const expiresAtMs = session.expires_at ? session.expires_at * 1000 : 0;
      const needsRefresh = Date.now() > expiresAtMs - thresholdMs;

      if (needsRefresh) {
        const { data, error } = await supabase.auth.refreshSession();
        if (error) {
          console.warn('recoverSession: refresh failed:', error.message);
          return false;
        }
        return !!data.session;
      }

      return true;
    } catch (err) {
      console.warn('recoverSession error:', err);
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

// ============================================
// forceClearSession — nuclear reset
// ============================================
export async function forceClearSession(): Promise<void> {
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch (err) {
    console.warn('forceClearSession: signOut failed:', err);
  }

  if (typeof window === 'undefined') return;

  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (key.startsWith('sb-') && key.endsWith('-auth-token')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    console.log('🧨 forceClearSession removed:', keysToRemove);
  } catch {
    // localStorage may be blocked — ignore
  }
}