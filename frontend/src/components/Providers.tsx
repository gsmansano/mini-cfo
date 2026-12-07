"use client";

import { PendingQueueProvider } from '@/state/pending';
import { SessionProvider } from '@/state/session';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <PendingQueueProvider>{children}</PendingQueueProvider>
    </SessionProvider>
  );
}
