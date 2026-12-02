import { describe, expect, it } from 'vitest';
import type { LedgerEntryView } from './entries';
import {
  buildEntryChanges,
  duplicateCheckQuery,
  duplicateFlag,
  duplicateWarning,
  emptyEntryForm,
  entryToFormState,
  paymentMethodsFor,
  validateEntryForm,
  type EntryFormState,
} from './entryForm';

const categories = [
  { id: 'cat-in', name: 'Serviço', direction: 'inflow' as const },
  { id: 'cat-out', name: 'Aluguel', direction: 'outflow' as const },
];

const filled = (overrides: Partial<EntryFormState> = {}): EntryFormState => ({
  ...emptyEntryForm('2026-12-02'),
  amount: '150,00',
  categoryId: 'cat-in',
  ...overrides,
});

const stored: LedgerEntryView = {
  id: 'e1',
  business_id: 'b1',
  category_id: 'cat-in',
  category_name: 'Serviço',
  description: 'Atendimento',
  amount: '150.00',
  entry_type: 'inflow',
  payment_method: 'Pix',
  competence_date: '2026-12-01',
  payment_date: '2026-12-01',
  approval_status: 'pending',
  created_by_user_id: 'u1',
  created_at: '2026-12-01T10:00:00.000Z',
  updated_at: '2026-12-01T10:00:00.000Z',
};

describe('emptyEntryForm', () => {
  it('defaults to an inflow today paid by Pix', () => {
    expect(emptyEntryForm('2026-12-02')).toMatchObject({ entryType: 'inflow', date: '2026-12-02', paymentMethod: 'Pix' });
  });
});

describe('validateEntryForm', () => {
  it('builds the API payload, paid on the entry date', () => {
    const result = validateEntryForm(filled({ amount: '1.234,56', description: '  Consulta  ' }), categories);
    expect(result).toEqual({
      ok: true,
      payload: {
        category_id: 'cat-in',
        description: 'Consulta',
        amount: 1234.56,
        entry_type: 'inflow',
        payment_method: 'Pix',
        competence_date: '2026-12-02',
        payment_date: '2026-12-02',
      },
    });
  });

  it('uses the category name when the description is blank', () => {
    const result = validateEntryForm(filled({ description: '   ' }), categories);
    expect(result.ok && result.payload.description).toBe('Serviço');
  });

  it.each([
    ['', 'amount'],
    ['abc', 'amount'],
    ['0,00', 'amount'],
  ])('rejects the amount %j', (amount, field) => {
    const result = validateEntryForm(filled({ amount }), categories);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.errors).toHaveProperty(field);
  });

  it('rejects a missing category or one of the other type', () => {
    for (const state of [filled({ categoryId: '' }), filled({ categoryId: 'cat-out' }), filled({ categoryId: 'gone' })]) {
      const result = validateEntryForm(state, categories);
      expect(!result.ok && result.errors.categoryId).toBeTruthy();
    }
  });

  it('rejects impossible or implausible dates', () => {
    for (const date of ['', '2026-02-30', '1999-12-31', '2100-01-01', '02/12/2026']) {
      const result = validateEntryForm(filled({ date }), categories);
      expect(!result.ok && result.errors.date).toBeTruthy();
    }
    expect(validateEntryForm(filled({ date: '2027-01-15' }), categories).ok).toBe(true);
  });

  it('rejects an unknown payment method and a long description', () => {
    const result = validateEntryForm(filled({ paymentMethod: 'Cheque', description: 'x'.repeat(256) }), categories);
    expect(!result.ok && Object.keys(result.errors).sort()).toEqual(['description', 'paymentMethod']);
  });

  it('reports every error at once', () => {
    const result = validateEntryForm(filled({ amount: '', categoryId: '', date: '' }), categories);
    expect(!result.ok && Object.keys(result.errors).sort()).toEqual(['amount', 'categoryId', 'date']);
  });
});

describe('editing', () => {
  it('fills the form from a stored entry', () => {
    expect(entryToFormState({ ...stored, amount: '1500.00' })).toMatchObject({
      amount: '1.500,00',
      categoryId: 'cat-in',
      date: '2026-12-01',
    });
  });

  it('sends only what changed', () => {
    const result = validateEntryForm({ ...entryToFormState(stored), amount: '160,00' }, categories);
    expect(result.ok && buildEntryChanges(stored, result.payload)).toEqual({ amount: 160 });
  });

  it('sends nothing when nothing changed', () => {
    const result = validateEntryForm(entryToFormState(stored), categories);
    expect(result.ok && buildEntryChanges(stored, result.payload)).toEqual({});
  });

  it('moves the payment date with the entry date only when they matched', () => {
    const moved = validateEntryForm({ ...entryToFormState(stored), date: '2026-12-03' }, categories);
    expect(moved.ok && buildEntryChanges(stored, moved.payload)).toEqual({
      competence_date: '2026-12-03',
      payment_date: '2026-12-03',
    });

    const paidLater = { ...stored, payment_date: '2027-01-10' };
    const kept = validateEntryForm({ ...entryToFormState(paidLater), date: '2026-12-03' }, categories);
    expect(kept.ok && buildEntryChanges(paidLater, kept.payload)).toEqual({ competence_date: '2026-12-03' });
  });
});

describe('paymentMethodsFor', () => {
  it('keeps an older method of the entry being edited', () => {
    const methods = paymentMethodsFor('Cartão Crédito');
    expect(methods).toContain('Cartão Crédito');
    expect(validateEntryForm(filled({ paymentMethod: 'Cartão Crédito' }), categories, methods).ok).toBe(true);
    expect(paymentMethodsFor('Pix')).toHaveLength(6);
  });
});

describe('duplicate check', () => {
  const payload = {
    amount: 150.5,
    entry_type: 'inflow' as const,
    competence_date: '2026-12-01',
    category_id: 'cat-in',
    description: 'Pão francês',
  };

  it('sends every match field, amount with two decimals', () => {
    const params = new URLSearchParams(duplicateCheckQuery(payload));
    expect(Object.fromEntries(params)).toEqual({
      amount: '150.50',
      entry_type: 'inflow',
      competence_date: '2026-12-01',
      category_id: 'cat-in',
      description: 'Pão francês',
    });
  });

  it('has no warning without matches', () => {
    expect(duplicateWarning(0, payload, 'Serviço')).toBeNull();
    expect(duplicateFlag(0)).toBeNull();
  });

  it('uses the singular for one match', () => {
    expect(duplicateWarning(1, payload, 'Serviço')).toBe(
      'Já existe 1 lançamento igual ou parecido de R$ 150,50 em Serviço no dia 01/12/2026. Salvar mesmo assim?',
    );
    expect(duplicateFlag(1)).toBe('Possível duplicado: igual ou parecido com 1 lançamento.');
  });

  it('uses the plural and the true count for more', () => {
    expect(duplicateWarning(3, { ...payload, entry_type: 'outflow' })).toBe(
      'Já existem 3 lançamentos iguais ou parecidos de R$ 150,50 no dia 01/12/2026. Salvar mesmo assim?',
    );
    expect(duplicateFlag(12)).toBe('Possível duplicado: igual ou parecido com 12 lançamentos.');
  });
});
