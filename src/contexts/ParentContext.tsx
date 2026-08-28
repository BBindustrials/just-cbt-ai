import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface Child {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  class_name: string;
  relationship: string;
}

interface ParentSession {
  parent_id: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
  institution_id: string;
  children: Child[];
  login_time: string;
}

interface ParentContextType {
  session: ParentSession | null;
  isAuthenticated: boolean;
  login: (sessionData: ParentSession) => void;
  logout: () => void;
  isLoading: boolean;
}

const ParentContext = createContext<ParentContextType | undefined>(undefined);

export const ParentProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<ParentSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check for existing session
    const stored = localStorage.getItem('parentSession');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        // Check if session is still valid (less than 24 hours old)
        const loginTime = new Date(parsed.login_time);
        const now = new Date();
        const hoursDiff = (now.getTime() - loginTime.getTime()) / (1000 * 60 * 60);
        
        if (hoursDiff < 24) {
          setSession(parsed);
        } else {
          localStorage.removeItem('parentSession');
        }
      } catch (e) {
        localStorage.removeItem('parentSession');
      }
    }
    setIsLoading(false);
  }, []);

  const login = (sessionData: ParentSession) => {
    setSession(sessionData);
    localStorage.setItem('parentSession', JSON.stringify(sessionData));
  };

  const logout = () => {
    setSession(null);
    localStorage.removeItem('parentSession');
  };

  return (
    <ParentContext.Provider
      value={{
        session,
        isAuthenticated: !!session,
        login,
        logout,
        isLoading,
      }}
    >
      {children}
    </ParentContext.Provider>
  );
};

export const useParent = () => {
  const context = useContext(ParentContext);
  if (context === undefined) {
    throw new Error('useParent must be used within a ParentProvider');
  }
  return context;
};