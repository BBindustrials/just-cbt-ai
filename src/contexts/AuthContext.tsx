import React, { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '../services/supabase/supabaseClient';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
  userRole: string | null;
  userProfile: any | null;
  // ✅ NEW: A flag to indicate that profile loading is complete after sign-in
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
  // ✅ NEW
  const [authReady, setAuthReady] = useState(false);

  // ============================================
  // FETCH PROFILE
  // ============================================
  const fetchUserProfile = useCallback(async (userId: string) => {
    try {
      console.log('🔍 Fetching profile for user:', userId);
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        console.error('❌ Error fetching user profile:', error);
        const { data: { user: authUser } } = await supabase.auth.getUser();
        const fallbackRole = authUser?.user_metadata?.role || null;
        setUserRole(fallbackRole);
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

    // 1. Get initial session
    supabase.auth.getSession().then(async ({ data: { session: initialSession } }) => {
      if (!mounted) return;

      console.log('📦 Initial session:', initialSession ? 'Found' : 'None');
      setSession(initialSession);
      setUser(initialSession?.user ?? null);

      if (initialSession?.user) {
        await fetchUserProfile(initialSession.user.id);
      }

      if (mounted) {
        setLoading(false);
        setAuthReady(true); // ✅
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
          setAuthReady(true); // ✅
        } else if (event === 'SIGNED_OUT') {
          setSession(null);
          setUser(null);
          setUserProfile(null);
          setUserRole(null);
          setAuthReady(false); // ✅
        } else if (event === 'USER_UPDATED') {
          setUser(newSession?.user ?? null);
        }

        setLoading(false);
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [fetchUserProfile]);

  // ============================================
  // SIGN OUT
  // ============================================
  const signOut = async () => {
    try {
      await supabase.auth.signOut();
    } finally {
      setUser(null);
      setSession(null);
      setUserProfile(null);
      setUserRole(null);
      setAuthReady(false); // ✅
    }
  };

  const value = {
    user,
    session,
    loading,
    signOut,
    userRole,
    userProfile,
    authReady, // ✅ Expose it
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};