import { describe, expect, it } from 'vitest';
import { itemsLabel, paymentsLabel, type EntryGroupView } from './entries';
import {
  balanceMessage,
  duplicateCheckBody,
  duplicateFlag,
  duplicateWarning,
  emptyEntryForm,
  emptyItemLine,
  emptyPaymentLine,
  entryToFormState,
  isSameEntry,
  paymentBalance,
  paymentMethodsFor,
  toEditPayload,
  validateEntryForm,
  type EntryFormState,
} from './entryForm';

const categories = [
  { id: 'cat-in', name: 'Consulta', direction: 'inflow' as const },
  { id: 'cat-in-2', name: 'Vacina', direction: 'inflow' as const },
  { id: 'cat-out', name: 'Aluguel', direction: 'outflow' as const },
];

const filled = (overrides: Partial<EntryFormState> = {}, amount = '150,00', categoryId = 'cat-in'): EntryFormState => {
  const base = emptyEntryForm('2026-12-02');
  return { ...base, items: [{ ...base.items[0], amount, categoryId }], ...overrides };
};

const split = (): EntryFormState => {
  const base = emptyEntryForm('2026-12-02');
  return {
    ...base,
    items: [
      { ...emptyItemLine(), categoryId: 'cat-in', amount: '120,00' },
      { ...emptyItemLine(), categoryId: 'cat-in-2', amount: '50,00' },
    ],
    payments: [
      { ...emptyPaymentLine('Dinheiro'), amount: '85,00' },
      { ...emptyPaymentLine('Cartão de crédito'), amount: '85,00' },
    ],
  };
};

const stored: EntryGroupView = {
  entry_group_id: 'g1',
  business_id: 'b1',
  description: 'Atendimento',
  entry_type: 'inflow',
  competence_date: '2026-12-01',
  payment_date: '2026-12-01',
  approval_status: 'pending',
  total: '150.00',
  items: [{ id: 'e1', category_id: 'cat-in', category_name: 'Consulta', amount: '150.00' }],
  payments: [{ id: 'p1', payment_method: 'Pix', amount: '150.00' }],
  created_by_user_id: 'u1',
  created_at: '2026-12-01T10:00:00.000Z',
  updated_at: '2026-12-01T10:00:00.000Z',
};

describe('emptyEntryForm', () => {
  it('defaults to one item and one Pix payment for an inflow today', () => {
    const form = emptyEntryForm('2026-12-02');
    expect(form).toMatchObject({ entryType: 'inflow', date: '2026-12-02' });
    expect(form.items).toHaveLength(1);
    expect(form.payments).toEqual([expect.objectContaining({ method: 'Pix' })]);
  });
});

describe('validateEntryForm, one item and one payment', () => {
  it('builds the API payload, the payment taking the item total, paid on the entry date', () => {
    const result = validateEntryForm(filled({ description: '  Consulta  ' }, '1.234,56'), categories);
    expect(result).toEqual({
      ok: true,
      payload: {
        description: 'Consulta',
        entry_type: 'inflow',
        competence_date: '2026-12-02',
        payment_date: '2026-12-02',
        items: [{ category_id: 'cat-in', amount: 1234.56 }],
        payments: [{ payment_method: 'Pix', amount: 1234.56 }],
      },
    });
  });

  it('uses the category name when the description is blank', () => {
    const result = validateEntryForm(filled({ description: '   ' }), categories);
    expect(result.ok && result.payload.description).toBe('Consulta');
  });

  it.each(['', 'abc', '0,00'])('rejects the amount %j on the item line', (amount) => {
    const state = filled({}, amount);
    const result = validateEntryForm(state, categories);
    expect(!result.ok && result.errors.items?.[state.items[0].key]?.amount).toBeTruthy();
  });

  it('rejects a missing category or one of the other type', () => {
    for (const categoryId of ['', 'cat-out', 'gone']) {
      const state = filled({}, '150,00', categoryId);
      const result = validateEntryForm(state, categories);
      expect(!result.ok && result.errors.items?.[state.items[0].key]?.categoryId).toBeTruthy();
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
    const state = filled({ description: 'x'.repeat(256), payments: [emptyPaymentLine('Cheque')] });
    const result = validateEntryForm(state, categories);
    expect(!result.ok && result.errors.description).toBeTruthy();
    expect(!result.ok && result.errors.paymentLines?.[state.payments[0].key]?.method).toBeTruthy();
  });
});

describe('validateEntryForm, several items and a split payment', () => {
  it('saves two items paid half in cash and half by card', () => {
    const result = validateEntryForm(split(), categories);
    expect(result.ok && result.payload).toMatchObject({
      description: 'Consulta, Vacina',
      items: [
        { category_id: 'cat-in', amount: 120 },
        { category_id: 'cat-in-2', amount: 50 },
      ],
      payments: [
        { payment_method: 'Dinheiro', amount: 85 },
        { payment_method: 'Cartão de crédito', amount: 85 },
      ],
    });
  });

  it('blocks payments that do not add up to the items, naming both totals', () => {
    const state = split();
    state.payments[1].amount = '80,00';
    const result = validateEntryForm(state, categories);
    expect(!result.ok && result.errors.payments).toBe('Os pagamentos somam R$ 165,00, mas os itens somam R$ 170,00.');
  });

  it('flags only the line with a bad amount', () => {
    const state = split();
    state.items[1].amount = '';
    state.payments[0].amount = '0';
    const result = validateEntryForm(state, categories);
    expect(!result.ok && Object.keys(result.errors.items ?? {})).toEqual([state.items[1].key]);
    expect(!result.ok && Object.keys(result.errors.paymentLines ?? {})).toEqual([state.payments[0].key]);
  });

  it('shows how much is still to split, or how much is over', () => {
    const state = split();
    expect(balanceMessage(paymentBalance(state))).toBeNull();
    state.payments[1].amount = '';
    expect(balanceMessage(paymentBalance(state))).toBe('Falta dividir R$ 85,00.');
    state.payments[1].amount = '100,00';
    expect(balanceMessage(paymentBalance(state))).toBe('Os pagamentos passaram R$ 15,00 do total.');
    expect(paymentBalance(filled())).toBeNull();
  });
});

describe('editing', () => {
  it('fills the form from a stored group', () => {
    const form = entryToFormState({ ...stored, items: [{ ...stored.items[0], amount: '1500.00' }] });
    expect(form).toMatchObject({ date: '2026-12-01', description: 'Atendimento' });
    expect(form.items).toEqual([expect.objectContaining({ id: 'e1', categoryId: 'cat-in', amount: '1.500,00' })]);
    expect(form.payments).toEqual([expect.objectContaining({ method: 'Pix' })]);
  });

  it('keeps item ids so the API changes rows instead of replacing them', () => {
    const state = entryToFormState(stored);
    state.items[0].amount = '160,00';
    state.items.push({ ...emptyItemLine(), categoryId: 'cat-in-2', amount: '10,00' });
    const result = validateEntryForm(state, categories);
    expect(result.ok && result.payload.items).toEqual([
      { id: 'e1', category_id: 'cat-in', amount: 160 },
      { category_id: 'cat-in-2', amount: 10 },
    ]);
    expect(result.ok && isSameEntry(stored, toEditPayload(stored, result.payload))).toBe(false);
  });

  it('knows when nothing changed', () => {
    const result = validateEntryForm(entryToFormState(stored), categories);
    expect(result.ok && isSameEntry(stored, toEditPayload(stored, result.payload))).toBe(true);
  });

  it('moves the payment date with the entry date only when they matched', () => {
    const moved = validateEntryForm({ ...entryToFormState(stored), date: '2026-12-03' }, categories);
    expect(moved.ok && toEditPayload(stored, moved.payload).payment_date).toBe('2026-12-03');

    const paidLater = { ...stored, payment_date: '2027-01-10' };
    const kept = validateEntryForm({ ...entryToFormState(paidLater), date: '2026-12-03' }, categories);
    expect(kept.ok && toEditPayload(paidLater, kept.payload).payment_date).toBe('2027-01-10');
  });
});

describe('paymentMethodsFor', () => {
  it('keeps older methods of the entry being edited', () => {
    const methods = paymentMethodsFor(['Cartão Crédito', 'Pix']);
    expect(methods).toContain('Cartão Crédito');
    expect(validateEntryForm(filled({ payments: [emptyPaymentLine('Cartão Crédito')] }), categories, methods).ok).toBe(true);
    expect(paymentMethodsFor(['Pix'])).toHaveLength(6);
  });
});

describe('group labels', () => {
  it('shows a single item and payment plainly, and several with their amounts', () => {
    expect(itemsLabel(stored)).toBe('Consulta');
    expect(paymentsLabel(stored)).toBe('Pix');
    const group = {
      items: [
        { id: 'a', category_id: 'x', category_name: 'Consulta', amount: '120.00' },
        { id: 'b', category_id: 'y', category_name: 'Vacina', amount: '50.00' },
      ],
      payments: [
        { id: 'c', payment_method: 'Dinheiro', amount: '85.00' },
        { id: 'd', payment_method: 'Cartão de crédito', amount: '85.00' },
      ],
    };
    expect(itemsLabel(group)).toBe('Consulta R$ 120,00 + Vacina R$ 50,00');
    expect(paymentsLabel(group)).toBe('Dinheiro R$ 85,00 + Cartão de crédito R$ 85,00');
  });
});

describe('duplicate check', () => {
  const payload = {
    entry_type: 'inflow' as const,
    competence_date: '2026-12-01',
    description: 'Pão francês',
    items: [{ category_id: 'cat-in', amount: 150.5 }],
  };

  it('sends the match fields and every item', () => {
    expect(duplicateCheckBody({ ...payload, items: [{ id: 'e1', category_id: 'cat-in', amount: 150.5 }] })).toEqual({
      entry_type: 'inflow',
      competence_date: '2026-12-01',
      description: 'Pão francês',
      items: [{ category_id: 'cat-in', amount: 150.5 }],
    });
  });

  it('has no warning without matches', () => {
    expect(duplicateWarning(0, payload, 'Consulta')).toBeNull();
    expect(duplicateFlag(0)).toBeNull();
  });

  it('uses the singular for one match', () => {
    expect(duplicateWarning(1, payload, 'Consulta')).toBe(
      'Já existe 1 lançamento igual ou parecido de R$ 150,50 em Consulta no dia 01/12/2026. Salvar mesmo assim?',
    );
    expect(duplicateFlag(1)).toBe('Possível duplicado: igual ou parecido com 1 lançamento.');
  });

  it('uses the plural and the true count for more', () => {
    expect(duplicateWarning(3, { ...payload, entry_type: 'outflow' })).toBe(
      'Já existem 3 lançamentos iguais ou parecidos de R$ 150,50 no dia 01/12/2026. Salvar mesmo assim?',
    );
    expect(duplicateFlag(12)).toBe('Possível duplicado: igual ou parecido com 12 lançamentos.');
  });

  it('describes a grouped entry by its total and item count', () => {
    const grouped = {
      ...payload,
      items: [
        { category_id: 'cat-in', amount: 120 },
        { category_id: 'cat-in-2', amount: 50 },
      ],
    };
    expect(duplicateWarning(1, grouped, 'Consulta')).toBe(
      'Já existe 1 lançamento igual ou parecido de R$ 170,00 com os mesmos 2 itens no dia 01/12/2026. Salvar mesmo assim?',
    );
  });
});
