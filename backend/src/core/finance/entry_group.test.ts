import { describe, expect, it } from 'vitest';
import { centsToDecimal, itemPaymentMethod, paymentsMatchItems, resolveExpenseTypes, samePayments, sumCents } from './entry_group';

describe('paymentsMatchItems', () => {
  it('accepts a split payment that equals the items total', () => {
    const items = [{ amount: 120 }, { amount: 50 }];
    const payments = [
      { payment_method: 'Dinheiro', amount: 85 },
      { payment_method: 'Cartão Crédito', amount: 85 },
    ];
    expect(paymentsMatchItems(items, payments)).toBe(true);
  });

  it('refuses a total that differs by one cent', () => {
    expect(paymentsMatchItems([{ amount: 100 }], [{ payment_method: 'Pix', amount: 99.99 }])).toBe(false);
  });

  it('sums in cents, so binary fractions do not break equality', () => {
    const items = [{ amount: 0.1 }, { amount: 0.2 }];
    expect(paymentsMatchItems(items, [{ payment_method: 'Pix', amount: 0.3 }])).toBe(true);
    expect(sumCents(items)).toBe(30);
  });

  it('refuses empty items or payments', () => {
    expect(paymentsMatchItems([], [])).toBe(false);
    expect(paymentsMatchItems([{ amount: 10 }], [])).toBe(false);
  });
});

describe('itemPaymentMethod', () => {
  it('keeps the method of a single payment and leaves a split empty', () => {
    expect(itemPaymentMethod([{ payment_method: 'Pix', amount: 10 }])).toBe('Pix');
    expect(
      itemPaymentMethod([
        { payment_method: 'Pix', amount: 5 },
        { payment_method: 'Dinheiro', amount: 5 },
      ])
    ).toBeNull();
  });
});

describe('centsToDecimal', () => {
  it('formats cents as decimal text', () => {
    expect(centsToDecimal(17000)).toBe('170.00');
    expect(centsToDecimal(5)).toBe('0.05');
    expect(centsToDecimal(0)).toBe('0.00');
  });
});

describe('samePayments', () => {
  it('ignores order but not method or amount', () => {
    const a = [
      { payment_method: 'Pix', amount: 10 },
      { payment_method: 'Dinheiro', amount: 5 },
    ];
    expect(samePayments(a, [...a].reverse())).toBe(true);
    expect(samePayments(a, [{ payment_method: 'Pix', amount: 15 }])).toBe(false);
    expect(samePayments(a, [{ payment_method: 'Pix', amount: 10 }, { payment_method: 'Pix', amount: 5 }])).toBe(false);
  });
});

describe('resolveExpenseTypes', () => {
  const defaults = new Map<string, 'fixed' | 'variable' | 'exceptional' | null>([
    ['aaaa', 'fixed'],
    ['bbbb', 'variable'],
    ['cccc', null],
  ]);

  it('takes the category type unless the item sets its own', () => {
    expect(resolveExpenseTypes('outflow', [{ category_id: 'AAAA' }, { category_id: 'bbbb', expense_type: 'exceptional' }], defaults)).toEqual([
      'fixed',
      'exceptional',
    ]);
  });

  it('gives income items no type and refuses one', () => {
    expect(resolveExpenseTypes('inflow', [{ category_id: 'cccc' }], defaults)).toEqual([null]);
    expect(resolveExpenseTypes('inflow', [{ category_id: 'cccc', expense_type: 'fixed' }], defaults)).toBeNull();
  });

  it('refuses an expense item left without any type', () => {
    expect(resolveExpenseTypes('outflow', [{ category_id: 'cccc' }], defaults)).toBeNull();
  });
});
