import { describe, expect, it } from 'vitest';
import type { ItemFact, MetricFacts, PaymentFact } from './metric_engine';
import type { Period } from './periods';
import { isPersonalGroup, mixesPersonal, personalOutflow, splitPersonal } from './personal';

const june: Period = { from: '2026-06-01', to: '2026-06-30', elapsedTo: '2026-06-30' };

function expense(entryGroupId: string, amountCents: number, personal: boolean, overrides: Partial<ItemFact> = {}): ItemFact {
  return {
    entryGroupId,
    entryType: 'outflow',
    amountCents,
    date: '2026-06-10',
    paid: true,
    categoryId: personal ? 'casa' : 'aluguel',
    categoryName: personal ? 'Casa' : 'Aluguel',
    categoryGroupId: personal ? 'pessoal' : 'imovel',
    categoryGroup: personal ? 'Pessoal' : 'Imóvel',
    expenseType: 'fixed',
    personal,
    ...overrides,
  };
}

function payment(entryGroupId: string, amountCents: number): PaymentFact {
  return { entryGroupId, entryType: 'outflow', method: 'Pix', amountCents, date: '2026-06-10' };
}

describe('isPersonalGroup', () => {
  it('matches the expense group named Pessoal, ignoring case, accents and extra spaces', () => {
    for (const name of ['Pessoal', 'pessoal', ' PESSOAL ', 'Pessóal']) {
      expect(isPersonalGroup({ name, direction: 'outflow' })).toBe(true);
    }
  });

  it('never matches an income group or another name', () => {
    expect(isPersonalGroup({ name: 'Pessoal', direction: 'inflow' })).toBe(false);
    expect(isPersonalGroup({ name: 'Pessoal e casa', direction: 'outflow' })).toBe(false);
    expect(isPersonalGroup({ name: 'Despesas pessoais', direction: 'outflow' })).toBe(false);
  });
});

describe('mixesPersonal', () => {
  it('is true only when personal and business items share an entry', () => {
    expect(mixesPersonal([true, false])).toBe(true);
    expect(mixesPersonal([true, true])).toBe(false);
    expect(mixesPersonal([false, false])).toBe(false);
    expect(mixesPersonal([])).toBe(false);
  });
});

describe('splitPersonal', () => {
  const facts: MetricFacts = {
    items: [expense('rent', 200000, false), expense('home', 30000, true), expense('school', 50000, true)],
    payments: [payment('rent', 200000), payment('home', 30000), payment('school', 50000)],
  };

  it('moves personal items and the payments of personal entries to their own side', () => {
    const { business, personal } = splitPersonal(facts);
    expect(business.items.map((item) => item.entryGroupId)).toEqual(['rent']);
    expect(business.payments.map((line) => line.entryGroupId)).toEqual(['rent']);
    expect(personal.items.map((item) => item.entryGroupId)).toEqual(['home', 'school']);
    expect(personal.payments.map((line) => line.entryGroupId)).toEqual(['home', 'school']);
  });

  it('keeps the payments of an older entry that mixes both sides with the business', () => {
    const mixed: MetricFacts = {
      items: [expense('trip', 10000, false), expense('trip', 5000, true)],
      payments: [payment('trip', 15000)],
    };
    const { business, personal } = splitPersonal(mixed);
    expect(business.items).toHaveLength(1);
    expect(business.payments).toHaveLength(1);
    expect(personal.items).toHaveLength(1);
    expect(personal.payments).toHaveLength(0);
  });

  it('treats items without the mark as business items', () => {
    const { business } = splitPersonal({ items: [{ ...expense('fee', 300, false), personal: undefined }], payments: [] });
    expect(business.items).toHaveLength(1);
  });
});

describe('personalOutflow', () => {
  it('adds up the paid personal spending inside the period only', () => {
    const facts: MetricFacts = {
      items: [
        expense('rent', 200000, false),
        expense('home', 30000, true),
        expense('school', 50000, true, { paid: false }),
        expense('july', 7000, true, { date: '2026-07-02' }),
      ],
      payments: [],
    };
    expect(personalOutflow(facts, june)).toBe(30000);
  });
});
