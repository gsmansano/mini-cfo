"use client";

import { todayISO } from '@/lib/format';
import { useRole } from '@/state/role';
import { useApiQuery } from './useApiQuery';

export type MetricsPeriod =
  | { period: 'this_week' | 'this_month' | 'this_quarter' | 'ytd' | 'last_year' }
  | { period: 'month'; year: number; month: number }
  | { period: 'year'; year: number }
  | { period: 'range'; from: string; to: string };

export type MetricBucket = { key: string; label: string; value: string };
export type SeriesRow = { key: string; inflow: string; outflow: string; net: string };
export type OpenTotal = { total: string; count: number };
export type MonthExtremes = { highest: { key: string; value: string }; lowest: { key: string; value: string } } | null;

export interface FinancialMetrics {
  period: { from: string; to: string; elapsed_to: string | null };
  totals: { inflow: string; outflow: string; net: string };
  averages: { inflow_per_day: string; inflow_per_active_day: string };
  by_weekday: MetricBucket[];
  series: { day: SeriesRow[]; week: SeriesRow[]; month: SeriesRow[]; year: SeriesRow[] };
  extremes: { inflow: MonthExtremes; outflow: MonthExtremes };
  by_category: { inflow: MetricBucket[]; outflow: MetricBucket[] };
  by_group: MetricBucket[];
  by_expense_type: MetricBucket[];
  by_payment_method: { inflow: MetricBucket[]; outflow: MetricBucket[] };
  open: { to_pay: OpenTotal; to_receive: OpenTotal; overdue: { to_pay: OpenTotal; to_receive: OpenTotal } };
  fixed_costs: { total: string; average_per_month: string };
}

export function metricsQuery(period: MetricsPeriod, today: string = todayISO()): string {
  const params = new URLSearchParams({ today });
  for (const [key, value] of Object.entries(period)) {
    params.set(key, String(value));
  }
  return `/metrics?${params.toString()}`;
}

export function useFinancialMetrics(period: MetricsPeriod = { period: 'this_month' }) {
  const { role } = useRole();
  const { data, error, isLoading, refetch } = useApiQuery<FinancialMetrics>(metricsQuery(period), {
    enabled: role === 'owner',
  });
  return { metrics: data, error, isLoading, refetch };
}
