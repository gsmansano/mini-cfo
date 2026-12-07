"use client";

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { canAccess, HOME_PATH } from '@/lib/navigation';
import { useRole } from '@/state/session';

export function RoleGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { role, isReady } = useRole();
  const allowed = isReady && canAccess(role, pathname);

  useEffect(() => {
    if (isReady && !canAccess(role, pathname)) router.replace(HOME_PATH);
  }, [isReady, role, pathname, router]);

  return allowed ? <>{children}</> : null;
}
