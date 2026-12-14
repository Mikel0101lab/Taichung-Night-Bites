import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api } from './api';
import { clearApiCache } from './apiCache';
import { setPrefetchUser } from './prefetch';
import type { User } from './types';

/** Who is signed in, as a cache identity: cached answers belong to one account. */
const identity = (u: User | null) => (u ? `${u.user_id}:${u.role}` : 'guest');

interface AuthValue {
  user: User | null;
  ready: boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (body: Record<string, unknown>) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const shown = useRef<string | null>(null);

  // Clear cached answers synchronously, before the new account renders anything.
  const setUser = useCallback((next: User | null) => {
    const id = identity(next);
    if (shown.current !== null && shown.current !== id) clearApiCache();
    shown.current = id;
    setPrefetchUser(next?.user_id ?? null);
    setUserState(next);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await api<{ user: User | null }>('/auth/me');
      setUser(res.user);
    } catch {
      setUser(null);
    } finally {
      setReady(true);
    }
  }, [setUser]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      ready,
      refresh,
      login: async (email, password) => {
        const res = await api<{ user: User }>('/auth/login', { method: 'POST', body: { email, password } });
        clearApiCache();
        setUser(res.user);
        return res.user;
      },
      register: async (body) => {
        const res = await api<{ user: User }>('/auth/register', { method: 'POST', body });
        clearApiCache();
        setUser(res.user);
        return res.user;
      },
      logout: async () => {
        await api('/auth/logout', { method: 'POST' });
        clearApiCache();
        setUser(null);
      },
    }),
    [user, ready, refresh, setUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** Only allow same-site relative return paths (prevents open redirects). */
export function safeReturnPath(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return '/';
  return value;
}
