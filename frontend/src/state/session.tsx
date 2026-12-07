"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ApiError, apiRequest, type RequestOptions } from '@/lib/api';
import { isRole, type Role } from '@/lib/identity';
import { DEMO_VIEW_KEY, effectiveRole, isActingAsStaff, type SessionView } from '@/lib/session';

type Status = 'loading' | 'signed_out' | 'signed_in';

type SessionState = {
  status: Status;
  session: SessionView | null;
  role: Role;
  view: Role;
  actAsStaff: boolean;
  isReady: boolean;
  setView: (view: Role) => void;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  expire: () => void;
};

const SessionContext = createContext<SessionState | null>(null);

function storedView(): Role {
  try {
    const value = localStorage.getItem(DEMO_VIEW_KEY);
    return isRole(value) ? value : 'owner';
  } catch {
    return 'owner';
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [session, setSession] = useState<SessionView | null>(null);
  const [view, setViewState] = useState<Role>('owner');

  useEffect(() => {
    setViewState(storedView());
    const controller = new AbortController();
    apiRequest<SessionView>({}, '/auth/me', { signal: controller.signal })
      .then((me) => {
        setSession(me);
        setStatus('signed_in');
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (!(error instanceof ApiError) || error.status !== 401) console.error(error);
        setStatus('signed_out');
      });
    return () => controller.abort();
  }, []);

  const setView = useCallback((next: Role) => {
    setViewState(next);
    try {
      localStorage.setItem(DEMO_VIEW_KEY, next);
    } catch {}
  }, []);

  const expire = useCallback(() => {
    setSession(null);
    setStatus('signed_out');
  }, []);

  const login = useCallback(
    async (username: string, password: string) => {
      const me = await apiRequest<SessionView>({}, '/auth/login', { method: 'POST', body: { username, password } });
      setView('owner');
      setSession(me);
      setStatus('signed_in');
    },
    [setView],
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest({}, '/auth/logout', { method: 'POST' });
    } finally {
      expire();
    }
  }, [expire]);

  const value = useMemo<SessionState>(() => {
    const actAsStaff = isActingAsStaff(session, view);
    return {
      status,
      session,
      role: effectiveRole(session, view),
      view: actAsStaff ? 'staff' : 'owner',
      actAsStaff,
      isReady: status === 'signed_in',
      setView,
      login,
      logout,
      expire,
    };
  }, [status, session, view, setView, login, logout, expire]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const state = useContext(SessionContext);
  if (!state) throw new Error('useSession must be used inside SessionProvider');
  return state;
}

export function useRole(): { role: Role; isReady: boolean } {
  const { role, isReady } = useSession();
  return { role, isReady };
}

export function useApi() {
  const { actAsStaff, expire } = useSession();
  return useCallback(
    async <T,>(path: string, options?: RequestOptions) => {
      try {
        return await apiRequest<T>({ actAsStaff }, path, options);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) expire();
        throw error;
      }
    },
    [actAsStaff, expire],
  );
}
