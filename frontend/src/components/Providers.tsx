"use client";

import { RoleProvider } from '@/state/role';

export function Providers({ children }: { children: React.ReactNode }) {
  return <RoleProvider>{children}</RoleProvider>;
}
