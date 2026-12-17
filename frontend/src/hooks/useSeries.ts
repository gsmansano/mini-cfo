"use client";

import { useCallback } from 'react';
import type { SeriesView } from '@/lib/schedule';
import { useApi, useRole } from '@/state/session';
import { useApiQuery } from './useApiQuery';

export interface SeriesChange {
  description: string;
  items: { category_id: string; amount: number }[];
  payments: {
    payment_method: string;
    amount: number;
    card_installments?: number;
    card_fee_table_id?: string;
    saved_card_id?: string;
  }[];
  confirm_fee_change?: boolean;
  amount_varies?: boolean;
}

export function useSeries(enabled: boolean) {
  const { role } = useRole();
  const request = useApi();
  const { data, error, isLoading, refetch } = useApiQuery<SeriesView[]>('/series', { enabled: enabled && role === 'owner' });

  const updateSeries = useCallback(
    async (series: SeriesView, change: SeriesChange) => {
      try {
        return await request<SeriesView>(`/series/${encodeURIComponent(series.id)}`, {
          method: 'PATCH',
          body: { ...change, updated_at: series.updated_at },
        });
      } finally {
        await refetch();
      }
    },
    [request, refetch],
  );

  const endSeries = useCallback(
    async (series: SeriesView, endDate: string) => {
      try {
        return await request<SeriesView>(`/series/${encodeURIComponent(series.id)}/end`, {
          method: 'POST',
          body: { end_date: endDate, updated_at: series.updated_at },
        });
      } finally {
        await refetch();
      }
    },
    [request, refetch],
  );

  return { series: data ?? [], error, isLoading, refetch, updateSeries, endSeries };
}
