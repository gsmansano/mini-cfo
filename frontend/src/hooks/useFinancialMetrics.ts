"use client";

import { metricsQuery, type FinancialMetrics, type MetricsPeriod } from '@/lib/dashboard';
import { todayISO } from '@/lib/format';
import { useRole } from '@/state/session';
import { useApiQuery } from './useApiQuery';

export function useFinancialMetrics(period: MetricsPeriod | null, today: string = todayISO(), hidePersonal = false) {
  const { role } = useRole();
  const path = period ? metricsQuery(period, today, hidePersonal) : '/metrics';
  const { data, error, isLoading, refetch } = useApiQuery<FinancialMetrics>(path, {
    enabled: role === 'owner' && period !== null,
  });
  return { metrics: data, error, isLoading, refetch };
}
