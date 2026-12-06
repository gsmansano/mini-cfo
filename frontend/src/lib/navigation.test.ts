import { describe, expect, it } from 'vitest';
import { canAccess, findNavItem, isActive, navItemsFor } from './navigation';

describe('navItemsFor', () => {
  it('gives staff only quick entry', () => {
    expect(navItemsFor('staff').map((item) => item.href)).toEqual(['/entry']);
  });

  it('gives the owner every screen', () => {
    expect(navItemsFor('owner').map((item) => item.href)).toEqual(['/entry', '/review', '/calendar', '/ledger', '/dashboard', '/settings']);
  });
});

describe('canAccess', () => {
  it.each(['/review', '/ledger', '/dashboard', '/settings', '/ledger/123', '/unknown'])('blocks staff from %s', (path) => {
    expect(canAccess('staff', path)).toBe(false);
  });

  it.each(['/entry', '/entry/', '/'])('lets staff reach %s', (path) => {
    expect(canAccess('staff', path)).toBe(true);
  });

  it('does not treat a shared prefix as the same route', () => {
    expect(findNavItem('/entry-history')).toBeUndefined();
    expect(canAccess('staff', '/entry-history')).toBe(false);
  });

  it('lets the owner reach everything', () => {
    for (const path of ['/entry', '/review', '/ledger', '/dashboard', '/unknown']) {
      expect(canAccess('owner', path)).toBe(true);
    }
  });
});

describe('isActive', () => {
  it('matches the route and its children only', () => {
    expect(isActive('/ledger/abc', '/ledger')).toBe(true);
    expect(isActive('/ledgers', '/ledger')).toBe(false);
  });
});
