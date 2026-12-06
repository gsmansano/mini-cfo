import { describe, expect, it } from 'vitest';
import {
  applyCardFees,
  feeCents,
  feesTurnedOnWithin,
  interpolateCreditRates,
  splitCents,
  summarizeCardFees,
  paymentCardProblem,
  resolveCardFees,
  storedFeeCents,
  typedCreditRates,
  withoutFeeAmounts,
  type FeeConfig,
  type StoredCardFee,
} from './card_fees';
import { samePayments } from './entry_group';

const CREDIT = 'Cartão de crédito';
const DEBIT = 'Cartão de débito';

const simpleConfig: FeeConfig = {
  mode: 'simple',
  defaultTableId: null,
  tables: [{ id: 'simple-1', kind: 'simple', debit_rate: 1.99, credit_rates: interpolateCreditRates(3.49, 12.49) }],
};

const fullConfig: FeeConfig = {
  mode: 'full',
  defaultTableId: 'full-b',
  tables: [
    { id: 'full-a', kind: 'full', debit_rate: 1, credit_rates: typedCreditRates(Array(12).fill(2)) },
    { id: 'full-b', kind: 'full', debit_rate: 1.5, credit_rates: typedCreditRates(Array(12).fill(4)) },
  ],
};

const stored = (overrides: Partial<StoredCardFee> = {}): StoredCardFee => ({
  payment_method: CREDIT,
  card_installments: 3,
  card_fee_table_id: 'simple-1',
  card_fee_rate: 5,
  card_fee_amount: 5,
  card_fee_estimated: true,
  ...overrides,
});

describe('interpolateCreditRates', () => {
  it('keeps 1x and 12x as typed and estimates 2x to 11x on a straight line', () => {
    const rates = interpolateCreditRates(3.49, 12.49);
    expect(rates).toHaveLength(12);
    expect(rates[0]).toEqual({ installments: 1, rate: 3.49, is_estimate: false });
    expect(rates[11]).toEqual({ installments: 12, rate: 12.49, is_estimate: false });
    expect(rates[1]).toEqual({ installments: 2, rate: 4.308, is_estimate: true });
    expect(rates.slice(1, 11).every((rate) => rate.is_estimate)).toBe(true);
  });
});

describe('feeCents', () => {
  it('rounds the fee to the nearest cent', () => {
    expect(feeCents(10000, 3.49)).toBe(349);
    expect(feeCents(12345, 4.308)).toBe(532);
    expect(feeCents(1, 1.99)).toBe(0);
  });
});

describe('paymentCardProblem', () => {
  const cards = new Map([['card-1', 'credit' as const]]);

  it('refuses fee choices on expenses and saved cards on sales', () => {
    expect(paymentCardProblem('outflow', { payment_method: CREDIT, amount: 10, card_installments: 2 }, cards)).toBe(
      'fee_on_expense'
    );
    expect(paymentCardProblem('inflow', { payment_method: CREDIT, amount: 10, saved_card_id: 'card-1' }, cards)).toBe(
      'card_on_income'
    );
  });

  it('refuses installments outside a credit card and fee tables outside a card', () => {
    expect(paymentCardProblem('inflow', { payment_method: 'Pix', amount: 10, card_installments: 2 }, cards)).toBe(
      'not_a_card'
    );
    expect(paymentCardProblem('inflow', { payment_method: DEBIT, amount: 10, card_installments: 2 }, cards)).toBe(
      'installments_need_credit'
    );
  });

  it('checks the saved card exists and matches the method', () => {
    expect(paymentCardProblem('outflow', { payment_method: CREDIT, amount: 10, saved_card_id: 'CARD-1' }, cards)).toBeNull();
    expect(paymentCardProblem('outflow', { payment_method: DEBIT, amount: 10, saved_card_id: 'card-1' }, cards)).toBe(
      'card_method_mismatch'
    );
    expect(paymentCardProblem('outflow', { payment_method: CREDIT, amount: 10, saved_card_id: 'other' }, cards)).toBe(
      'card_not_found'
    );
  });
});

describe('resolveCardFees', () => {
  it('prices new card lines with the current rates and leaves other methods alone', () => {
    const result = resolveCardFees(
      [
        { payment_method: CREDIT, amount: 100, card_installments: 2 },
        { payment_method: DEBIT, amount: 50 },
        { payment_method: 'Pix', amount: 10 },
      ],
      simpleConfig
    );
    expect(result).toEqual({
      ok: true,
      fees: [
        { card_installments: 2, card_fee_table_id: 'simple-1', card_fee_rate: 4.308, card_fee_cents: 431, card_fee_estimated: true },
        { card_installments: null, card_fee_table_id: 'simple-1', card_fee_rate: 1.99, card_fee_cents: 100, card_fee_estimated: false },
        { card_installments: null, card_fee_table_id: null, card_fee_rate: null, card_fee_cents: null, card_fee_estimated: false },
      ],
    });
  });

  it('treats a credit line without installments as 1x', () => {
    const result = resolveCardFees([{ payment_method: CREDIT, amount: 100 }], simpleConfig);
    expect(result.ok && result.fees[0]).toMatchObject({ card_installments: 1, card_fee_rate: 3.49 });
  });

  it('charges nothing when fees are off', () => {
    const result = resolveCardFees([{ payment_method: CREDIT, amount: 100, card_installments: 3 }], null);
    expect(result.ok && result.fees[0].card_fee_cents).toBeNull();
  });

  it('recalculates a changed amount with the stored rate, even after the rates changed', () => {
    const result = resolveCardFees([{ payment_method: CREDIT, amount: 200, card_installments: 3 }], simpleConfig, [stored()]);
    expect(result.ok && result.fees[0]).toEqual({
      card_installments: 3,
      card_fee_table_id: 'simple-1',
      card_fee_rate: 5,
      card_fee_cents: 1000,
      card_fee_estimated: true,
    });
  });

  it('keeps the stored rate when fees were turned off later', () => {
    const result = resolveCardFees([{ payment_method: CREDIT, amount: 100, card_installments: 3 }], null, [stored()]);
    expect(result.ok && result.fees[0].card_fee_cents).toBe(500);
  });

  it('takes the current rate when the installments change', () => {
    const result = resolveCardFees([{ payment_method: CREDIT, amount: 100, card_installments: 12 }], simpleConfig, [stored()]);
    expect(result.ok && result.fees[0]).toMatchObject({ card_fee_rate: 12.49, card_fee_cents: 1249 });
  });

  it('uses each stored line once', () => {
    const result = resolveCardFees(
      [
        { payment_method: CREDIT, amount: 100, card_installments: 3 },
        { payment_method: CREDIT, amount: 100, card_installments: 3 },
      ],
      simpleConfig,
      [stored()]
    );
    expect(result.ok && result.fees.map((fee) => fee.card_fee_rate)).toEqual([5, 5.126]);
  });

  it('in full mode uses the chosen table, or the default', () => {
    const chosen = resolveCardFees([{ payment_method: CREDIT, amount: 100, card_fee_table_id: 'FULL-A' }], fullConfig);
    expect(chosen.ok && chosen.fees[0]).toMatchObject({ card_fee_table_id: 'full-a', card_fee_cents: 200 });
    const fallback = resolveCardFees([{ payment_method: DEBIT, amount: 100 }], fullConfig);
    expect(fallback.ok && fallback.fees[0]).toMatchObject({ card_fee_table_id: 'full-b', card_fee_cents: 150 });
  });

  it('refuses an unknown table unless asked to fall back to the default', () => {
    const line = { payment_method: CREDIT, amount: 100, card_fee_table_id: 'gone' };
    expect(resolveCardFees([line], fullConfig)).toEqual({ ok: false, reason: 'table_not_found' });
    const generated = resolveCardFees([line], fullConfig, [], { fallbackToDefault: true });
    expect(generated.ok && generated.fees[0].card_fee_table_id).toBe('full-b');
  });
});

describe('storedFeeCents', () => {
  it('adds the stored fees in cents', () => {
    expect(storedFeeCents([{ card_fee_amount: 4.31 }, { card_fee_amount: null }, { card_fee_amount: 1 }])).toBe(531);
  });
});

describe('withoutFeeAmounts', () => {
  it('drops rates and fees but keeps the card choice', () => {
    const group = {
      total: '100.00',
      payments: [
        { payment_method: CREDIT, card_installments: 3, card_fee_rate: '5.000', card_fee_amount: '5.00', card_fee_estimated: true },
      ],
    };
    expect(withoutFeeAmounts(group)).toEqual({ total: '100.00', payments: [{ payment_method: CREDIT, card_installments: 3 }] });
  });
});

describe('samePayments with cards', () => {
  it('sees a change of installments, fee table or saved card', () => {
    const base = { payment_method: CREDIT, amount: 100, card_installments: 3 };
    expect(samePayments([base], [{ ...base }])).toBe(true);
    expect(samePayments([base], [{ ...base, card_installments: 4 }])).toBe(false);
    expect(samePayments([base], [{ ...base, card_fee_table_id: 'x' }])).toBe(false);
    expect(samePayments([base], [{ ...base, saved_card_id: 'x' }])).toBe(false);
  });
});

describe('splitCents', () => {
  it('splits by weight and hands the leftover cents to the largest remainders', () => {
    expect(splitCents(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(splitCents(431, [10000, 5000])).toEqual([287, 144]);
    expect(splitCents(5, [0, 0])).toEqual([0, 0]);
  });
});

describe('applyCardFees', () => {
  const item = (entryGroupId: string, amountCents: number, paid = true) => ({
    entryGroupId,
    entryType: 'inflow' as const,
    amountCents,
    date: '2026-06-01',
    paid,
    categoryId: 'c',
    categoryName: 'C',
    categoryGroupId: 'g',
    categoryGroup: 'G',
    expenseType: null,
  });

  it('adds a negative fee fact per item and lowers the card payment line', () => {
    const facts = applyCardFees(
      {
        items: [item('a', 10000), item('a', 5000), item('b', 3000)],
        payments: [{ entryGroupId: 'a', entryType: 'inflow', method: CREDIT, amountCents: 15000, date: '2026-06-01', feeCents: 431 }],
      },
      [{ entryGroupId: 'a', cents: 431, estimated: false }]
    );
    expect(facts.items.filter((fact) => fact.cardFee).map((fact) => fact.amountCents)).toEqual([-287, -144]);
    expect(facts.payments[0].amountCents).toBe(14569);
  });

  it('sums only paid fees inside the period and says when any was estimated', () => {
    const facts = applyCardFees(
      { items: [item('a', 10000), item('b', 10000, false)], payments: [] },
      [
        { entryGroupId: 'a', cents: 300, estimated: true },
        { entryGroupId: 'b', cents: 500, estimated: false },
      ]
    );
    const period = { from: '2026-06-01', to: '2026-06-30', elapsedTo: '2026-06-15' };
    expect(summarizeCardFees(facts, period)).toEqual({ total: 300, estimated: true });
    expect(summarizeCardFees(facts, { ...period, from: '2026-07-01', to: '2026-07-31' })).toEqual({ total: 0, estimated: false });
  });
});

describe('feesTurnedOnWithin', () => {
  const period = { from: '2026-06-01', to: '2026-06-30', elapsedTo: null };
  it('returns the latest day fees were turned on after the period starts', () => {
    expect(feesTurnedOnWithin(['2026-06-10', '2026-06-20', '2026-07-02'], period)).toBe('2026-06-20');
    expect(feesTurnedOnWithin(['2026-06-01'], period)).toBeNull();
    expect(feesTurnedOnWithin([], period)).toBeNull();
  });
});
