import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getSupabaseClient } from './supabaseClient';

export interface AuthState {
  configured: boolean;
  user: User | null;
  loading: boolean;
  error: string;
  notice: string;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (email: string, password: string, displayName?: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  clearMessages: () => void;
}

export function useSupabaseAuth(): AuthState {
  const client = getSupabaseClient();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(client));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!client) {
      setLoading(false);
      return;
    }

    let mounted = true;
    void client.auth
      .getUser()
      .then(({ data }) => {
        if (mounted) {
          setUser(data.user ?? null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUser(session?.user ?? null);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [client]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      if (!client) {
        setError('Supabase is not configured yet.');
        return false;
      }
      setError('');
      setNotice('');
      setLoading(true);
      const { error: err } = await client.auth.signInWithPassword({ email, password });
      setLoading(false);
      if (err) {
        setError(err.message);
        return false;
      }
      setNotice('Signed in to Our Little Paradise!');
      return true;
    },
    [client],
  );

  const signUp = useCallback(
    async (email: string, password: string, displayName?: string): Promise<boolean> => {
      if (!client) {
        setError('Supabase is not configured yet.');
        return false;
      }
      setError('');
      setNotice('');
      setLoading(true);
      const { data, error: err } = await client.auth.signUp({
        email,
        password,
        options: displayName ? { data: { display_name: displayName } } : undefined,
      });
      setLoading(false);
      if (err) {
        setError(err.message);
        return false;
      }
      if (data.session) {
        setNotice('Account created — welcome ashore!');
      } else {
        setNotice('Check your email to confirm your account, then sign in.');
      }
      return true;
    },
    [client],
  );

  const signOut = useCallback(async (): Promise<void> => {
    if (!client) return;
    setError('');
    setNotice('');
    await client.auth.signOut();
    setUser(null);
  }, [client]);

  const clearMessages = useCallback(() => {
    setError('');
    setNotice('');
  }, []);

  return {
    configured: Boolean(client),
    user,
    loading,
    error,
    notice,
    signIn,
    signUp,
    signOut,
    clearMessages,
  };
}
