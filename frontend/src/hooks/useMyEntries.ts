"use client";

import { useCallback } from 'react';
import type { EntryPayload, LedgerEntryView } from '@/lib/entries';
import { duplicateCheckQuery } from '@/lib/entryForm';
import { useApi } from '@/state/role';
import { useApiQuery } from './useApiQuery';

const RECENT_LIMIT = 5;

export function useMyEntries() {
  const request = useApi();
  const { data, error, isLoading, refetch } = useApiQuery<LedgerEntryView[]>(`/ledgers/mine?limit=${RECENT_LIMIT}`);

  const findDuplicates = useCallback(
    async (payload: EntryPayload) =>
      (await request<{ count: number }>(`/ledgers/duplicates?${duplicateCheckQuery(payload)}`)).count,
    [request],
  );

  const createEntry = useCallback(
    async (payload: EntryPayload) => {
      const created = await request<LedgerEntryView>('/ledgers', { method: 'POST', body: payload });
      await refetch();
      return created;
    },
    [request, refetch],
  );

  const updateEntry = useCallback(
    async (entry: LedgerEntryView, changes: Partial<EntryPayload>) => {
      try {
        return await request<LedgerEntryView>(`/ledgers/${encodeURIComponent(entry.id)}`, {
          method: 'PATCH',
          body: { ...changes, updated_at: entry.updated_at },
        });
      } finally {
        await refetch();
      }
    },
    [request, refetch],
  );

  const deleteEntry = useCallback(
    async (entry: LedgerEntryView) => {
      try {
        return await request<LedgerEntryView>(`/ledgers/${encodeURIComponent(entry.id)}`, {
          method: 'DELETE',
          body: { updated_at: entry.updated_at },
        });
      } finally {
        await refetch();
      }
    },
    [request, refetch],
  );

  return { entries: data ?? [], error, isLoading, refetch, findDuplicates, createEntry, updateEntry, deleteEntry };
}
