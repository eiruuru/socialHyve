import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { clearStart } from './startCache';
import { invalidateWorkspaceCache } from './workspace';

const AuthContext = createContext(null);

// The reset email signs people in through the address; remember it before the sign-in clears it.
const cameFromResetEmail = window.location.hash.includes('type=recovery');

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [needsNewPassword, setNeedsNewPassword] = useState(cameFromResetEmail);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setIsAuthenticated(!!session);
      setIsLoadingAuth(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setNeedsNewPassword(true);
      setUser(session?.user ?? null);
      setIsAuthenticated(!!session);
      if (!session) invalidateWorkspaceCache();
    });

    return () => subscription.unsubscribe();
  }, []);

  const passwordSaved = () => setNeedsNewPassword(false);

  const logout = async () => {
    invalidateWorkspaceCache();
    clearStart();
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, isLoadingAuth, needsNewPassword: needsNewPassword && isAuthenticated, passwordSaved, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
