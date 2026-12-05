import { useEffect, useState, createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import type { Session } from '@supabase/supabase-js';

const AuthContext = createContext<{
  session: Session | null;
  loading: boolean;
  isAdmin: boolean | null;
  signOut: () => void;
}>({ session: null, loading: true, isAdmin: null, signOut: () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) {
      setIsAdmin(null);
      return;
    }
    setIsAdmin(null);
    let cancelled = false;
    supabase.rpc('is_admin').then(({ data, error }) => {
      if (!cancelled) setIsAdmin(!error && data === true);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const signOut = () => supabase.auth.signOut();

  return (
    <AuthContext.Provider value={{ session, loading, isAdmin, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

export async function signIn(email: string, password: string): Promise<string | null> {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('The sign-in request timed out. Check your connection and try again.')), 20000),
  );
  try {
    const { data, error } = await Promise.race([
      supabase.auth.signInWithPassword({ email, password }),
      timeout,
    ]);
    if (error) return error.message;
    if (!data.session) return 'Sign-in failed. Please try again.';
    return null;
  } catch (err) {
    return err instanceof Error
      ? err.message
      : 'Could not reach the sign-in service. Please try again.';
  }
}
