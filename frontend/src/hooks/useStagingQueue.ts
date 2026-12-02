"use client";

import { useCallback } from 'react';
import type { EntryType } from '@/lib/format';
import { useApi, useRole } from '@/state/role';
import { useApiQuery } from './useApiQuery';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface LedgerEntry {
  id: string;
  business_id: string;
  category_id: string;
  description: string;
  amount: string | number;
  entry_type: EntryType;
  payment_method: string;
  competence_date: string;
  payment_date: string | null;
  source: string;
  external_id: string | null;
  approval_status: ApprovalStatus;
  updated_at: string;
}

export interface NewLedgerEntry {
  category_id: string;
  description: string;
  amount: number;
  entry_type: EntryType;
  payment_method: string;
  competence_date: string;
  payment_date?: string | null;
}

export function useStagingQueue() {
  const { role } = useRole();
  const request = useApi();
  const { data, error, isLoading, refetch } = useApiQuery<LedgerEntry[]>('/ledgers', {
    enabled: role === 'owner',
  });

  const submitEntry = useCallback(
    async (entry: NewLedgerEntry) => {
      const created = await request<LedgerEntry>('/ledgers', { method: 'POST', body: entry });
      if (role === 'owner') await refetch();
      return created;
    },
    [request, refetch, role],
  );

  const reviewEntry = useCallback(
    async (id: string, status: Exclude<ApprovalStatus, 'pending'>, updatedAt: string) => {
      const reviewed = await request<LedgerEntry>(`/ledgers/${encodeURIComponent(id)}/review`, {
        method: 'PATCH',
        body: { status, updated_at: updatedAt },
      });
      await refetch();
      return reviewed;
    },
    [request, refetch],
  );

  return { pendingEntries: data ?? [], error, isLoading, submitEntry, reviewEntry, refetchQueue: refetch };
}
