import type { ExpenseType } from './entry_group';

export type Direction = 'inflow' | 'outflow';

export type CategoryUsage = {
  recurring_count: number;
  open_count: number;
  pending_count: number;
};

export type ExpenseTypeCheck =
  | { ok: true; value: ExpenseType | null }
  | { ok: false; reason: 'missing' | 'not_allowed' };

export function isCategoryInUse(usage: CategoryUsage): boolean {
  return usage.recurring_count > 0 || usage.open_count > 0 || usage.pending_count > 0;
}

export function resolveCategoryExpenseType(
  direction: Direction,
  requested: ExpenseType | null | undefined,
  current: ExpenseType | null = null
): ExpenseTypeCheck {
  if (direction === 'inflow') {
    return requested ? { ok: false, reason: 'not_allowed' } : { ok: true, value: null };
  }
  const value = requested ?? current;
  return value ? { ok: true, value } : { ok: false, reason: 'missing' };
}

export function collapseSpaces(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}
