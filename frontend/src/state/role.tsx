"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest, type RequestOptions } from '@/lib/api';
import { devIdentityFor, isRole, type Identity, type Role } from '@/lib/identity';

const STORAGE_KEY = 'dev-role';
const DEFAULT_ROLE: Role = 'owner';

type RoleState = {
  role: Role;
  identity: Identity;
  isReady: boolean;
  setRole: (role: Role) => void;
};

const RoleContext = createContext<RoleState | null>(null);

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<Role>(DEFAULT_ROLE);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (isRole(stored)) setRoleState(stored);
    } catch {}
    setIsReady(true);
  }, []);

  const setRole = useCallback((next: Role) => {
    setRoleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
  }, []);

  const value = useMemo(
    () => ({ role, identity: devIdentityFor(role), isReady, setRole }),
    [role, isReady, setRole],
  );

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole(): RoleState {
  const state = useContext(RoleContext);
  if (!state) throw new Error('useRole must be used inside RoleProvider');
  return state;
}

export function useApi() {
  const { identity } = useRole();
  return useCallback(
    <T,>(path: string, options?: RequestOptions) => apiRequest<T>(identity, path, options),
    [identity],
  );
}
