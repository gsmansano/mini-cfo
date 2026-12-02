"use client";

import type { EntryType } from '@/lib/format';
import { useApiQuery } from './useApiQuery';

export interface Category {
  id: string;
  name: string;
  direction: EntryType;
  macro_group: string;
}

export function useCategories() {
  const { data, error, isLoading, refetch } = useApiQuery<Category[]>('/categories');
  return { categories: data ?? [], error, isLoading, refetch };
}
