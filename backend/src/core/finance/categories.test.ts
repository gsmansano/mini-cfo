import { describe, expect, it } from 'vitest';
import { collapseSpaces, isCategoryInUse, resolveCategoryExpenseType } from './categories';

describe('isCategoryInUse', () => {
  it('is free when nothing uses it', () => {
    expect(isCategoryInUse({ recurring_count: 0, open_count: 0, pending_count: 0 })).toBe(false);
  });

  it('is in use with a live recurring entry, an open entry or a pending entry', () => {
    expect(isCategoryInUse({ recurring_count: 1, open_count: 0, pending_count: 0 })).toBe(true);
    expect(isCategoryInUse({ recurring_count: 0, open_count: 2, pending_count: 0 })).toBe(true);
    expect(isCategoryInUse({ recurring_count: 0, open_count: 0, pending_count: 1 })).toBe(true);
  });
});

describe('resolveCategoryExpenseType', () => {
  it('requires a type on a new expense category', () => {
    expect(resolveCategoryExpenseType('outflow', undefined)).toEqual({ ok: false, reason: 'missing' });
    expect(resolveCategoryExpenseType('outflow', 'fixed')).toEqual({ ok: true, value: 'fixed' });
  });

  it('keeps the current type when an edit sends none', () => {
    expect(resolveCategoryExpenseType('outflow', undefined, 'variable')).toEqual({ ok: true, value: 'variable' });
    expect(resolveCategoryExpenseType('outflow', 'exceptional', 'variable')).toEqual({ ok: true, value: 'exceptional' });
  });

  it('refuses a type on an income category', () => {
    expect(resolveCategoryExpenseType('inflow', 'fixed')).toEqual({ ok: false, reason: 'not_allowed' });
    expect(resolveCategoryExpenseType('inflow', undefined)).toEqual({ ok: true, value: null });
    expect(resolveCategoryExpenseType('inflow', null)).toEqual({ ok: true, value: null });
  });
});

describe('collapseSpaces', () => {
  it('trims and collapses inner spaces', () => {
    expect(collapseSpaces('  Contas   da casa ')).toBe('Contas da casa');
  });
});
