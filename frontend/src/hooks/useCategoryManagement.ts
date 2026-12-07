"use client";

import { useCallback } from 'react';
import type { CategoryTree, DeletedCategory, ManagedCategory, ManagedGroup } from '@/lib/categories';
import type { ExpenseType } from '@/lib/entries';
import type { EntryType } from '@/lib/format';
import { useApi, useRole } from '@/state/session';
import { useApiQuery } from './useApiQuery';

export interface CategoryChange {
  name: string;
  group_id: string;
  expense_type?: ExpenseType;
}

type Method = 'POST' | 'PATCH' | 'DELETE';

export function useCategoryManagement() {
  const { role } = useRole();
  const request = useApi();
  const { data, error, isLoading, refetch } = useApiQuery<CategoryTree>('/categories/manage', { enabled: role === 'owner' });

  const send = useCallback(
    async <T,>(method: Method, path: string, body: unknown): Promise<T> => {
      try {
        return await request<T>(path, { method, body });
      } finally {
        await refetch();
      }
    },
    [request, refetch],
  );

  const createGroup = useCallback(
    (name: string, direction: EntryType) => send<ManagedGroup>('POST', '/category-groups', { name, direction }),
    [send],
  );

  const renameGroup = useCallback(
    (group: ManagedGroup, name: string) =>
      send<ManagedGroup>('PATCH', `/category-groups/${encodeURIComponent(group.id)}`, { name, updated_at: group.updated_at }),
    [send],
  );

  const deleteGroup = useCallback(
    (group: ManagedGroup) =>
      send<{ deleted: boolean }>('DELETE', `/category-groups/${encodeURIComponent(group.id)}`, { updated_at: group.updated_at }),
    [send],
  );

  const createCategory = useCallback(
    (change: CategoryChange) => send<ManagedCategory>('POST', '/categories', change),
    [send],
  );

  const updateCategory = useCallback(
    (category: ManagedCategory, change: CategoryChange) =>
      send<ManagedCategory>('PATCH', `/categories/${encodeURIComponent(category.id)}`, {
        ...change,
        updated_at: category.updated_at,
      }),
    [send],
  );

  const deleteCategory = useCallback(
    (category: ManagedCategory) =>
      send<{ deleted: boolean }>('DELETE', `/categories/${encodeURIComponent(category.id)}`, { updated_at: category.updated_at }),
    [send],
  );

  const restoreCategory = useCallback(
    (category: DeletedCategory, groupId?: string) =>
      send<ManagedCategory>('POST', `/categories/${encodeURIComponent(category.id)}/restore`, {
        updated_at: category.updated_at,
        ...(groupId ? { group_id: groupId } : {}),
      }),
    [send],
  );

  return {
    tree: data,
    error,
    isLoading,
    refetch,
    createGroup,
    renameGroup,
    deleteGroup,
    createCategory,
    updateCategory,
    deleteCategory,
    restoreCategory,
  };
}
