"use client";

import { useCallback } from 'react';
import type { EntryGroupView, EntryPayload } from '@/lib/entries';
import { useApi } from '@/state/session';
import { useApiQuery } from './useApiQuery';
import { useNewEntry } from './useNewEntry';

const RECENT_LIMIT = 20;

export function useMyEntries() {
  const request = useApi();
  const { data, error, isLoading, refetch } = useApiQuery<EntryGroupView[]>(`/ledgers/mine?limit=${RECENT_LIMIT}`);

  const { findDuplicates, createEntry: postEntry } = useNewEntry();

  const createEntry = useCallback(
    async (payload: EntryPayload) => {
      const created = await postEntry(payload);
      await refetch();
      return created;
    },
    [postEntry, refetch],
  );

  const updateEntry = useCallback(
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

  const deleteEntry = useCallback(
    async (entry: EntryGroupView) => {
      try {
        return await request(`/ledgers/${encodeURIComponent(entry.entry_group_id)}`, {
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
