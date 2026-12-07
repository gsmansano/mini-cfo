"use client";

import { useCallback } from 'react';
import type { EntryGroupView, EntryPayload } from '@/lib/entries';
import { LEDGER_PAGE_SIZE, ledgerQuery, type LedgerFilters, type LedgerPage } from '@/lib/ledger';
import { usePendingQueue } from '@/state/pending';
import { useApi, useRole } from '@/state/session';
import { useApiQuery } from './useApiQuery';

export function useLedger(
  filters: LedgerFilters,
  offset: number,
  includeDeleted: boolean,
  openOnly: boolean,
  pageSize = LEDGER_PAGE_SIZE,
) {
  const { role } = useRole();
  const request = useApi();
  const { refetch: refetchPending } = usePendingQueue();
  const { data, error, isLoading, refetch } = useApiQuery<LedgerPage>(ledgerQuery(filters, offset, includeDeleted, openOnly, pageSize), {
    enabled: role === 'owner',
  });

  const refresh = useCallback(async () => {
    await Promise.all([refetch(), refetchPending()]);
  }, [refetch, refetchPending]);

  const updateEntry = useCallback(
    async (entry: EntryGroupView, payload: EntryPayload) => {
      try {
        return await request<EntryGroupView>(`/ledgers/${encodeURIComponent(entry.entry_group_id)}`, {
          method: 'PATCH',
          body: { ...payload, updated_at: entry.updated_at },
        });
      } finally {
        await refresh();
      }
    },
    [request, refresh],
  );

  const deleteEntry = useCallback(
    async (entry: EntryGroupView) => {
      try {
        return await request(`/ledgers/${encodeURIComponent(entry.entry_group_id)}`, {
          method: 'DELETE',
          body: { updated_at: entry.updated_at },
        });
      } finally {
        await refresh();
      }
    },
    [request, refresh],
  );

  const markPaid = useCallback(
    async (entry: EntryGroupView, paymentDate: string) => {
      try {
        return await request<EntryGroupView>(`/ledgers/${encodeURIComponent(entry.entry_group_id)}/payment`, {
          method: 'PATCH',
          body: { payment_date: paymentDate, updated_at: entry.updated_at },
        });
      } finally {
        await refresh();
      }
    },
    [request, refresh],
  );

  return { page: data, error, isLoading, refetch, updateEntry, deleteEntry, markPaid };
}
