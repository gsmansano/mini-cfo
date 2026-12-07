"use client";

import { useCallback, useEffect, useRef } from 'react';
import type { FeeChange, FeeMode, FeeTableView, OwnerFeeSettings, StaffFeeSettings } from '@/lib/cardFees';
import { useApi, useRole } from '@/state/session';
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
  const latest = useRef<OwnerFeeSettings | undefined>(data ?? undefined);

  useEffect(() => {
    if (data) latest.current = data;
  }, [data]);

  const send = useCallback(
    async (method: Method, path: string, body: unknown) => {
      try {
        latest.current = await request<OwnerFeeSettings>(path, { method, body });
      } finally {
        await refetch();
      }
    },
    [request, refetch],
  );

  const saveSimpleRates = useCallback(
    (rates: SimpleRates) =>
      send('PUT', '/card-fees/simple', { ...rates, updated_at: simpleTableOf(latest.current)?.updated_at ?? null }),
    [send],
  );

  const setMode = useCallback(
    (mode: FeeMode, defaultTableId?: string) =>
      send('PUT', '/card-fees/mode', {
        mode,
        ...(defaultTableId ? { default_fee_table_id: defaultTableId } : {}),
        updated_at: latest.current?.updated_at ?? null,
      }),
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

function simpleTableOf(settings: OwnerFeeSettings | undefined): FeeTableView | undefined {
  return settings?.tables.find((table) => table.kind === 'simple');
}

export function useFeeChanges(enabled: boolean) {
  const { role } = useRole();
  return useApiQuery<FeeChange[]>('/card-fees/changes', { enabled: enabled && role === 'owner' });
}

export function useCardFeeOptions() {
  return useApiQuery<StaffFeeSettings>('/card-fees').data;
}
