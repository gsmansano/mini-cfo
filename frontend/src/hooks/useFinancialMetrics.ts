"use client";

import { useRole } from '@/state/role';
import { useApiQuery } from './useApiQuery';

export interface FinancialMetrics {
  mediaDiaria: number;
  burnRate: number;
  runway: number;
  mediaProdutiva: number;
}

export function useFinancialMetrics() {
  const { role } = useRole();
  const { data, error, isLoading, refetch } = useApiQuery<FinancialMetrics>('/metrics', {
    enabled: role === 'owner',
  });
  return { metrics: data, error, isLoading, refetch };
}
