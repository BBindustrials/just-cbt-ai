import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabaseServiceKey = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('❌ Missing Supabase environment variables');
}

// ============================================
// MAIN CLIENT — Used for auth & most queries
// ============================================
// This is the client that MANAGES the user session.
// It uses the default storage key (`sb-<project-ref>-auth-token`).
//
// ⚠️ IMPORTANT: We override the default `lock` implementation.
//
// By default, supabase-js uses `navigator.locks` to serialize all
// auth operations (sign-in, token refresh, session reads). If a
// previous session's token refresh is still holding the lock when
// the user tries to sign in — which is very common on the FIRST
// login of the day when the stale token is being refreshed — the
// sign-in promise silently waits and the UI hangs until the user
// refreshes the tab (which releases the stale lock).
//
// The fix is to bypass `navigator.locks` with a pass-through lock.
// Supabase only uses the lock to avoid *concurrent* refresh calls.
// In this app we never trigger concurrent refreshes, so a no-op
// lock is safe and eliminates the hang.
export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    // Uses the default storage key — DO NOT change this
    lock: async (_name, _acquireTimeout, fn) => {
      // Pass-through: run the function immediately, no locking.
      return await fn();
    },
  },
});

// ============================================
// ADMIN CLIENT — Bypasses RLS for admin ops
// ============================================
// This client is used ONLY for admin operations like:
//   - supabaseAdmin.auth.admin.createUser()
//   - supabaseAdmin.auth.admin.updateUserById()
//   - Deleting users, resetting passwords
//
// ⚠️ It must NOT interfere with the user session.
// We prevent that with:
//   - persistSession: false → no session storage
//   - autoRefreshToken: false → no refresh timer
//   - storageKey: unique → no collision with the main client
export const supabaseAdmin: SupabaseClient = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
    storageKey: 'sb-admin-auth-token', // ⬅️ Critical: unique key
    // Same pass-through lock to keep behavior consistent
    lock: async (_name, _acquireTimeout, fn) => {
      return await fn();
    },
  },
});

// ============================================
// withTimeout — bound every query so a stalled
// auth refresh can never freeze the UI forever.
// ============================================
/**
 * Wraps any promise with a timeout. If Supabase's auth client is
 * stuck waiting for a token refresh lock, the wrapped promise rejects
 * after `ms` milliseconds with a clear error. The UI can then show
 * an error and the user can retry instead of staring at a spinner.
 *
 * Usage:
 *   const { data, error } = await withTimeout(
 *     supabase.from('lesson_notes').select('*'),
 *     15000,
 *     'Load lesson notes'
 *   );
 */
export async function withTimeout<T>(
  promise: PromiseLike<T>,
  ms = 15000,
  label = 'request'
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(
        new Error(
          `${label} timed out after ${Math.round(ms / 1000)}s. ` +
            `This usually means your session expired and the token refresh ` +
            `is stuck. Please refresh the page.`
        )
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
// recoverSession — call this from your root
// component on tab visibility / window focus.
// ============================================
/**
 * Checks the current session. If the access token is about to expire
 * (or has already expired), this forces a synchronous refresh so the
 * next query runs with a valid token instead of hanging on a stale one.
 *
 * Returns true if a session exists (possibly after refreshing),
 * false if there is no session at all.
 *
 * Safe to call multiple times; the second call is a no-op if the
 * session is fresh.
 */
export async function recoverSession(
  thresholdMs = 2 * 60 * 1000 // refresh if < 2 min left
): Promise<boolean> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) return false;

    const expiresAtMs = session.expires_at
      ? session.expires_at * 1000
      : 0;

    if (Date.now() > expiresAtMs - thresholdMs) {
      // Token is stale — refresh it before anyone tries to use it.
      const { error } = await supabase.auth.refreshSession();
      if (error) {
        console.warn('recoverSession: refresh failed:', error.message);
        // Don't throw — caller can still try and probably fail
        // gracefully now that withTimeout is in place.
      }
    }

    return true;
  } catch (err) {
    console.warn('recoverSession error:', err);
    return false;
  }
}