import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  ReactNode,
} from 'react';
import { User, Session } from '@supabase/supabase-js';
import {
  supabase,
  withTimeout,
  pruneStaleSupabaseTokens,
  traceSignOut,
} from '../services/supabase/supabaseClient';

// ============================================
// TYPES
// ============================================
interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
  userRole: string | null;
  userProfile: any | null;
  authReady: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

// ============================================
// PROVIDER
// ============================================
export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<any | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const mountedRef = useRef(true);
  const bootstrapDoneRef = useRef(false);
  const hydratedForUserRef = useRef<string | null>(null);

  // ============================================
  // FETCH PROFILE
  // ============================================
  const fetchUserProfile = useCallback(async (userId: string) => {
    if (hydratedForUserRef.current === userId) return;

    try {
      const { data, error } = await withTimeout(
        supabase.from('profiles').select('*').eq('id', userId).single(),
        8000,
        'Fetch user profile',
      );

      if (!mountedRef.current) return null;

      if (error) {
        console.error('❌ Error fetching user profile:', error);
        try {
          const { data: authData } = await withTimeout(
            supabase.auth.getUser(),
            8000,
            'Fetch auth user',
          );
          if (mountedRef.current) {
            setUserRole(authData?.user?.user_metadata?.role ?? null);
          }
        } catch {
          if (mountedRef.current) setUserRole(null);
        }
        return null;
      }

      if (!mountedRef.current) return null;

      hydratedForUserRef.current = userId;
      setUserProfile(data ?? null);
      setUserRole(data?.role ?? null);
      return data;
    } catch (err) {
      console.error('❌ Error fetching user profile:', err);
      return null;
    }
  }, []);

  // ============================================
  // BOOTSTRAP + LISTENER
  // ============================================
  useEffect(() => {
    mountedRef.current = true;

    // ---- DIAGNOSTICS FIRST ----
    pruneStaleSupabaseTokens();
    traceSignOut();

    // Safety net
    const safetyTimeout = setTimeout(() => {
      if (mountedRef.current && !bootstrapDoneRef.current) {
        console.warn('⏱️ Auth bootstrap safety timeout — releasing UI');
        bootstrapDoneRef.current = true;
        setLoading(false);
        setAuthReady(true);
      }
    }, 10000);

    // ---------- STEP 1: SUBSCRIBE ----------
    const { data: listener } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        if (!mountedRef.current) return;

        if (event === 'INITIAL_SESSION') return;

        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          setSession(newSession);
          setUser(newSession?.user ?? null);
          if (newSession?.user) {
            await fetchUserProfile(newSession.user.id);
          }
          if (!bootstrapDoneRef.current) {
            bootstrapDoneRef.current = true;
            clearTimeout(safetyTimeout);
          }
          setAuthReady(true);
          setLoading(false);
          return;
        }

        if (event === 'SIGNED_OUT') {
          if (!bootstrapDoneRef.current) return;

          // 🔊 Loud log — if this fires while you're mid-session,
          // check the tracer output above to see WHO called signOut()
          console.warn(
            '%c🚨 SIGNED_OUT fired while app was active',
            'background:#dc2626;color:#fff;padding:3px 8px;border-radius:4px;font-weight:bold;',
            '— see the 🚪 tracer log above for the caller',
          );

          hydratedForUserRef.current = null;
          setSession(null);
          setUser(null);
          setUserProfile(null);
          setUserRole(null);
          setLoading(false);
          return;
        }

        if (event === 'USER_UPDATED') {
          setUser(newSession?.user ?? null);
          if (newSession?.user) {
            hydratedForUserRef.current = null;
            await fetchUserProfile(newSession.user.id);
          }
        }
      },
    );

    // ---------- STEP 2: READ PERSISTED SESSION ----------
    (async () => {
      try {
        const {
          data: { session: initialSession },
        } = await withTimeout(supabase.auth.getSession(), 8000, 'Initial session');

        if (!mountedRef.current) return;

        if (!bootstrapDoneRef.current) {
          setSession(initialSession);
          setUser(initialSession?.user ?? null);

          if (initialSession?.user) {
            await fetchUserProfile(initialSession.user.id);
          }

          bootstrapDoneRef.current = true;
          clearTimeout(safetyTimeout);
          setLoading(false);
          setAuthReady(true);
        }
      } catch (err) {
        console.error('❌ Initial session fetch failed:', err);
        if (mountedRef.current && !bootstrapDoneRef.current) {
          bootstrapDoneRef.current = true;
          clearTimeout(safetyTimeout);
          setLoading(false);
          setAuthReady(true);
        }
      }
    })();

    // ---------- CLEANUP ----------
    return () => {
      mountedRef.current = false;
      clearTimeout(safetyTimeout);
      listener.subscription.unsubscribe();
    };
  }, [fetchUserProfile]);

  // ============================================
  // SIGN OUT
  // ============================================
  const signOut = useCallback(async () => {
    hydratedForUserRef.current = null;
    setUser(null);
    setSession(null);
    setUserProfile(null);
    setUserRole(null);

    try {
      await withTimeout(supabase.auth.signOut(), 8000, 'Sign out');
    } catch (err) {
      console.warn('Sign out timed out or failed (local state cleared):', err);
    }
  }, []);

  // ============================================
  // VALUE
  // ============================================
  const value: AuthContextType = {
    user,
    session,
    loading,
    signOut,
    userRole,
    userProfile,
    authReady,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// ============================================
// HOOK
// ============================================
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};