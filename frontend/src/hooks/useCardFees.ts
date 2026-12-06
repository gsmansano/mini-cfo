"use client";

import { useCallback } from 'react';
import type { FeeChange, FeeMode, FeeTableView, OwnerFeeSettings, StaffFeeSettings } from '@/lib/cardFees';
import { useApi, useRole } from '@/state/role';
import { useApiQuery } from './useApiQuery';

export interface SimpleRates {
  debit_rate: number;
  credit_1x_rate: number;
  credit_12x_rate: number;
}

export interface FeeTableChange {
  name: string;
  debit_rate: number;
  credit_rates: number[];
}

type Method = 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export function useCardFeeSettings() {
  const { role } = useRole();
  const request = useApi();
  const { data, error, refetch } = useApiQuery<OwnerFeeSettings>('/card-fees', { enabled: role === 'owner' });

  const send = useCallback(
    async (method: Method, path: string, body: unknown) => {
      try {
        await request<OwnerFeeSettings>(path, { method, body });
      } finally {
        await refetch();
      }
    },
    [request, refetch],
  );

  const saveSimpleRates = useCallback((rates: SimpleRates) => send('PUT', '/card-fees/simple', rates), [send]);

  const setMode = useCallback(
    (mode: FeeMode, defaultTableId?: string) =>
      send('PUT', '/card-fees/mode', { mode, ...(defaultTableId ? { default_fee_table_id: defaultTableId } : {}) }),
    [send],
  );

  const createTable = useCallback((change: FeeTableChange) => send('POST', '/card-fees/tables', change), [send]);

  const updateTable = useCallback(
    (table: FeeTableView, change: FeeTableChange) =>
      send('PATCH', `/card-fees/tables/${encodeURIComponent(table.id)}`, { ...change, updated_at: table.updated_at }),
    [send],
  );

  const deleteTable = useCallback(
    (table: FeeTableView) => send('DELETE', `/card-fees/tables/${encodeURIComponent(table.id)}`, { updated_at: table.updated_at }),
    [send],
  );

  return { settings: data, error, refetch, saveSimpleRates, setMode, createTable, updateTable, deleteTable };
}

export function useFeeChanges(enabled: boolean) {
  const { role } = useRole();
  return useApiQuery<FeeChange[]>('/card-fees/changes', { enabled: enabled && role === 'owner' });
}

export function useCardFeeOptions() {
  return useApiQuery<StaffFeeSettings>('/card-fees').data;
}
