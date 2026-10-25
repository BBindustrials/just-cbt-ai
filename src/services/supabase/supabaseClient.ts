import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabaseServiceKey = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('❌ Missing Supabase environment variables');
}

// ============================================
// MAIN CLIENT — manages the user session
// ============================================
// ✅ Removed the custom `lock` override. The default navigator.locks
// implementation is correct and serializes refresh calls. The hang was
// caused by (a) a stale token in localStorage and (b) an auth-event
// storm from tab-visibility changes — NOT by the default lock.
export const supabase: SupabaseClient = createClient(
  supabaseUrl,
  supabaseAnonKey,
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
  },
);

// ============================================
// ADMIN CLIENT — bypasses RLS, own storage
// ============================================
export const supabaseAdmin: SupabaseClient = createClient(
  supabaseUrl,
  supabaseServiceKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
      storageKey: 'sb-admin-auth-token',
    },
  },
);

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

      const expiresAtMs = session.expires_at
        ? session.expires_at * 1000
        : 0;

      if (Date.now() > expiresAtMs - thresholdMs) {
        const { error } = await supabase.auth.refreshSession();
        if (error) {
          console.warn('recoverSession: refresh failed:', error.message);
        }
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