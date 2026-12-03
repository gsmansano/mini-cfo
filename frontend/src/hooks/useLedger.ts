"use client";

import { useCallback } from 'react';
import type { EntryPayload, LedgerEntryView } from '@/lib/entries';
import { ledgerQuery, type LedgerFilters, type LedgerPage } from '@/lib/ledger';
import { usePendingQueue } from '@/state/pending';
import { useApi, useRole } from '@/state/role';
import { useApiQuery } from './useApiQuery';

export function useLedger(filters: LedgerFilters, offset: number, includeDeleted: boolean) {
  const { role } = useRole();
  const request = useApi();
  const { refetch: refetchPending } = usePendingQueue();
  const { data, error, isLoading, refetch } = useApiQuery<LedgerPage>(ledgerQuery(filters, offset, includeDeleted), {
    enabled: role === 'owner',
  });

  const refresh = useCallback(async () => {
    await Promise.all([refetch(), refetchPending()]);
  }, [refetch, refetchPending]);

  const updateEntry = useCallback(
    async (entry: LedgerEntryView, changes: Partial<EntryPayload>) => {
      try {
        return await request<LedgerEntryView>(`/ledgers/${encodeURIComponent(entry.id)}`, {
          method: 'PATCH',
          body: { ...changes, updated_at: entry.updated_at },
        });
      } finally {
        await refresh();
      }
    },
    [request, refresh],
  );

  const deleteEntry = useCallback(
    async (entry: LedgerEntryView) => {
      try {
        return await request<LedgerEntryView>(`/ledgers/${encodeURIComponent(entry.id)}`, {
          method: 'DELETE',
          body: { updated_at: entry.updated_at },
        });
      } finally {
        await refresh();
      }
    },
    [request, refresh],
  );

  return { page: data, error, isLoading, refetch, updateEntry, deleteEntry };
}
