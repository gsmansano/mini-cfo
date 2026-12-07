"use client";

import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { useApiQuery } from '@/hooks/useApiQuery';
import type { ApiError } from '@/lib/api';
import type { EntryGroupView, EntryPayload, PendingEntryGroupView } from '@/lib/entries';
import { useApi, useRole } from '@/state/session';

export type ReviewDecision = 'approved' | 'rejected';

type PendingState = {
  entries: PendingEntryGroupView[];
  count: number;
  isEnabled: boolean;
  isLoading: boolean;
  error: ApiError | null;
  refetch: () => Promise<void>;
  review: (entry: EntryGroupView, decision: ReviewDecision) => Promise<void>;
  update: (entry: EntryGroupView, payload: EntryPayload) => Promise<EntryGroupView>;
};

const PendingContext = createContext<PendingState | null>(null);

export function PendingQueueProvider({ children }: { children: React.ReactNode }) {
  const { role } = useRole();
  const request = useApi();
  const isEnabled = role === 'owner';
  const { data, error, isLoading, refetch } = useApiQuery<PendingEntryGroupView[]>('/ledgers/pending', { enabled: isEnabled });

  useEffect(() => {
    if (!isEnabled) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') refetch();
    };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isEnabled, refetch]);

  const review = useCallback(
    async (entry: EntryGroupView, decision: ReviewDecision) => {
      try {
        await request(`/ledgers/${encodeURIComponent(entry.entry_group_id)}/review`, {
          method: 'PATCH',
          body: { status: decision, updated_at: entry.updated_at },
        });
      } finally {
        await refetch();
      }
    },
    [request, refetch],
  );

  const update = useCallback(
    async (entry: EntryGroupView, payload: EntryPayload) => {
      try {
        return await request<EntryGroupView>(`/ledgers/${encodeURIComponent(entry.entry_group_id)}`, {
          method: 'PATCH',
          body: { ...payload, updated_at: entry.updated_at },
        });
      } finally {
        await refetch();
      }
    },
    [request, refetch],
  );

  const value = useMemo<PendingState>(() => {
    const entries = isEnabled ? data ?? [] : [];
    return { entries, count: entries.length, isEnabled, isLoading, error, refetch, review, update };
  }, [data, error, isEnabled, isLoading, refetch, review, update]);

  return <PendingContext.Provider value={value}>{children}</PendingContext.Provider>;
}

export function usePendingQueue(): PendingState {
  const state = useContext(PendingContext);
  if (!state) throw new Error('usePendingQueue must be used inside PendingQueueProvider');
  return state;
}
