"use client";

import { useCallback } from 'react';
import type { EntryGroupView, EntryPayload } from '@/lib/entries';
import { duplicateCheckBody } from '@/lib/entryForm';
import { useApi } from '@/state/session';

export function useNewEntry() {
  const request = useApi();

  const findDuplicates = useCallback(
    async (payload: EntryPayload) =>
      (await request<{ count: number }>('/ledgers/duplicates', { method: 'POST', body: duplicateCheckBody(payload) })).count,
    [request],
  );

  const createEntry = useCallback(
    (payload: EntryPayload) => request<EntryGroupView>('/ledgers', { method: 'POST', body: payload }),
    [request],
  );

  return { findDuplicates, createEntry };
}
