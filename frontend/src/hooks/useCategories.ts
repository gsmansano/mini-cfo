"use client";

import type { ExpenseType } from '@/lib/entries';
import type { EntryType } from '@/lib/format';
import { useApiQuery } from './useApiQuery';

export interface Category {
  id: string;
  name: string;
  direction: EntryType;
  group_id: string;
  group_name: string;
  expense_type: ExpenseType | null;
  personal?: boolean;
}

export function useCategories() {
  const { data, error, isLoading, refetch } = useApiQuery<Category[]>('/categories');
  return { categories: data ?? [], error, isLoading, refetch };
}
