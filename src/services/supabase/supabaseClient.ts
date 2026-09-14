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
export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    // Uses the default storage key — DO NOT change this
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
  },
});