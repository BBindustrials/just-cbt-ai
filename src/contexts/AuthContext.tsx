import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, withTimeout } from '../services/supabase/supabaseClient';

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

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<any | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // ============================================
  // FETCH PROFILE
  // ============================================
  const fetchUserProfile = useCallback(async (userId: string) => {
    try {
      console.log('🔍 Fetching profile for user:', userId);

      const { data, error } = await withTimeout(
        supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .single(),
        8000,
        'Fetch user profile'
      );

      if (error) {
        console.error('❌ Error fetching user profile:', error);
        try {
          const { data: { user: authUser } } = await withTimeout(
            supabase.auth.getUser(),
            8000,
            'Fetch auth user'
          );
          const fallbackRole = authUser?.user_metadata?.role || null;
          setUserRole(fallbackRole);
        } catch (fallbackErr) {
          console.warn('⚠️ Fallback role lookup failed:', fallbackErr);
          setUserRole(null);
        }
        return null;
      }

      console.log('✅ Profile fetched:', data);
      setUserProfile(data);
      setUserRole(data?.role || null);
      return data;
    } catch (error) {
      console.error('❌ Error fetching user profile:', error);
      return null;
    }
  }, []);

  // ============================================
  // AUTH STATE LISTENER
  // ============================================
  useEffect(() => {
    let mounted = true;

    // Safety net: if anything hangs, unblock the UI after 10s
    const safetyTimeout = setTimeout(() => {
      if (mounted) {
        console.warn('⏱️ Auth initialization timed out — forcing ready');
        setLoading(false);
        setAuthReady(true);
      }
    }, 10000);

    // 1. Get initial session
    withTimeout(supabase.auth.getSession(), 8000, 'Initial session')
      .then(async ({ data: { session: initialSession } }) => {
        if (!mounted) return;

        console.log('📦 Initial session:', initialSession ? 'Found' : 'None');
        setSession(initialSession);
        setUser(initialSession?.user ?? null);

        if (initialSession?.user) {
          await fetchUserProfile(initialSession.user.id);
        }

        if (mounted) {
          setLoading(false);
          setAuthReady(true);
          clearTimeout(safetyTimeout);
        }
      })
      .catch((err) => {
        console.error('❌ Initial session fetch failed:', err);
        if (mounted) {
          setLoading(false);
          setAuthReady(true);
          clearTimeout(safetyTimeout);
        }
      });

    // 2. Listen for auth changes
    const { data: listener } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        if (!mounted) return;
        console.log('🔄 Auth event:', event);

        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          setSession(newSession);
          setUser(newSession?.user ?? null);

          if (newSession?.user) {
            await fetchUserProfile(newSession.user.id);
          }
          setAuthReady(true);
          setLoading(false);
        } else if (event === 'SIGNED_OUT') {
          setSession(null);
          setUser(null);
          setUserProfile(null);
          setUserRole(null);
          // ✅ FIX: Do NOT set authReady to false. Keep it true so the router doesn't hang.
          setLoading(false); 
        } else if (event === 'USER_UPDATED') {
          setUser(newSession?.user ?? null);
        }
      }
    );

    return () => {
      mounted = false;
      clearTimeout(safetyTimeout);
      listener.subscription.unsubscribe();
    };
  }, [fetchUserProfile]);

  // ============================================
  // SIGN OUT
  // ============================================
  const signOut = async () => {
    try {
      // ✅ FIX: Clear local state IMMEDIATELY so the UI redirects instantly.
      setUser(null);
      setSession(null);
      setUserProfile(null);
      setUserRole(null);
      
      // Then tell Supabase to destroy the session in the background
      await withTimeout(supabase.auth.signOut(), 8000, 'Sign out');
    } catch (err) {
      console.warn('Sign out timed out — local state already cleared:', err);
    }
  };

  const value = {
    user,
    session,
    loading,
    signOut,
    userRole,
    userProfile,
    authReady,
  };

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};