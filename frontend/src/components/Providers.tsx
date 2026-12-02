"use client";

import { PendingQueueProvider } from '@/state/pending';
import { RoleProvider } from '@/state/role';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <RoleProvider>
      <PendingQueueProvider>{children}</PendingQueueProvider>
    </RoleProvider>
  );
}
