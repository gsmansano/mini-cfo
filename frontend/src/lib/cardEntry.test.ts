import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { cardFeeLabel, paymentsLabel, type EntryGroupView } from './entries';
import { feeChangeMessage, feeChangeOf, isStaleEntry, seriesFeeChangeMessage } from './entryErrors';
import {
  cardFieldsFor,
  emptyEntryForm,
  emptyPaymentLine,
  entryToFormState,
  isSameEntry,
  methodValue,
  validateEntryForm,
  withEntryType,
  withMethodValue,
  type EntryFormState,
} from './entryForm';

const CREDIT = 'Cartão de crédito';
const DEBIT = 'Cartão de débito';
const categories = [
  { id: 'cat-in', name: 'Consulta', direction: 'inflow' as const },
  { id: 'cat-out', name: 'Material', direction: 'outflow' as const, expense_type: 'variable' as const },
];
const cards = [{ id: 'card-1', nickname: 'Nubank', kind: 'credit' as const }];

const form = (entryType: 'inflow' | 'outflow', payment: Partial<ReturnType<typeof emptyPaymentLine>>): EntryFormState => {
  const base = emptyEntryForm('2026-12-02');
  return {
    ...base,
    entryType,
    items: [{ ...base.items[0], amount: '100,00', categoryId: entryType === 'inflow' ? 'cat-in' : 'cat-out' }],
    payments: [{ ...emptyPaymentLine(), ...payment }],
  };
};

const stored: EntryGroupView = {
  entry_group_id: 'g',
  business_id: 'b',
  description: 'Venda',
  entry_type: 'inflow',
  competence_date: '2026-12-02',
  payment_date: '2026-12-02',
  approval_status: 'approved',
  total: '100.00',
  items: [{ id: 'i', category_id: 'cat-in', category_name: 'Consulta', amount: '100.00', expense_type: null }],
  payments: [
    {
      id: 'p',
      payment_method: CREDIT,
      amount: '100.00',
      card_installments: 3,
      card_fee_table_id: 'table-1',
      card_fee_table_name: 'Simples',
      card_fee_rate: '5.126',
      card_fee_amount: '5.13',
      card_fee_estimated: true,
      saved_card_id: null,
      saved_card_nickname: null,
    },
  ],
  created_by_user_id: 'u',
  created_at: '2026-12-02T10:00:00Z',
  updated_at: '2026-12-02T10:00:00Z',
};

describe('card choices on a payment line', () => {
  it('picks a saved card through the method list and clears fee choices', () => {
    const line = { ...emptyPaymentLine(CREDIT), installments: '3', feeTableId: 't' };
    const picked = withMethodValue(line, 'card:card-1', cards);
    expect(picked).toMatchObject({ method: CREDIT, savedCardId: 'card-1', installments: '', feeTableId: '' });
    expect(methodValue(picked)).toBe('card:card-1');
  });

  it('keeps installments only on credit and the table only on cards', () => {
    const line = { ...emptyPaymentLine(CREDIT), installments: '3', feeTableId: 't' };
    expect(withMethodValue(line, DEBIT, cards)).toMatchObject({ installments: '', feeTableId: 't' });
    expect(withMethodValue(line, 'Pix', cards)).toMatchObject({ installments: '', feeTableId: '' });
  });

  it('drops saved cards on sales and fee choices on expenses', () => {
    const line = { ...emptyPaymentLine(CREDIT), installments: '3', feeTableId: 't', savedCardId: 'card-1' };
    expect(withEntryType(line, 'inflow')).toMatchObject({ savedCardId: '', installments: '3' });
    expect(withEntryType(line, 'outflow')).toMatchObject({ savedCardId: 'card-1', installments: '', feeTableId: '' });
  });

  it('shows the pickers only on sales with fees on', () => {
    expect(cardFieldsFor({ method: CREDIT }, 'inflow', 'simple')).toEqual({ installments: true, table: false });
    expect(cardFieldsFor({ method: DEBIT }, 'inflow', 'full')).toEqual({ installments: false, table: true });
    expect(cardFieldsFor({ method: CREDIT }, 'inflow', 'off')).toEqual({ installments: false, table: false });
    expect(cardFieldsFor({ method: CREDIT }, 'outflow', 'full')).toEqual({ installments: false, table: false });
  });
});

describe('card choices in the payload', () => {
  it('sends installments and the table on a card sale', () => {
    const result = validateEntryForm(form('inflow', { method: CREDIT, installments: '3', feeTableId: 't' }), categories);
    expect(result.ok && result.payload.payments[0]).toEqual({
      payment_method: CREDIT,
      amount: 100,
      card_installments: 3,
      card_fee_table_id: 't',
    });
  });

  it('sends the saved card on spending', () => {
    const result = validateEntryForm(form('outflow', { method: CREDIT, savedCardId: 'card-1' }), categories);
    expect(result.ok && result.payload.payments[0]).toEqual({ payment_method: CREDIT, amount: 100, saved_card_id: 'card-1' });
  });

  it('sends nothing extra when no choice was made', () => {
    const result = validateEntryForm(form('inflow', { method: CREDIT }), categories);
    expect(result.ok && result.payload.payments[0]).toEqual({ payment_method: CREDIT, amount: 100 });
  });

  it('loads the stored choices for an edit and sends them back unchanged', () => {
    const state = entryToFormState(stored);
    expect(state.payments[0]).toMatchObject({ installments: '3', feeTableId: 'table-1' });
    const result = validateEntryForm(state, categories);
    expect(result.ok && isSameEntry(stored, result.payload)).toBe(true);
    const changed = validateEntryForm({ ...state, payments: [{ ...state.payments[0], installments: '6' }] }, categories);
    expect(changed.ok && isSameEntry(stored, changed.payload)).toBe(false);
  });
});

describe('card labels', () => {
  it('shows installments, the saved card and the stored fee', () => {
    expect(paymentsLabel(stored)).toBe('Cartão de crédito 3x · taxa do cartão ≈ R$ 5,13');
    const spending = {
      payments: [{ id: 'p', payment_method: DEBIT, amount: '50.00', saved_card_id: 'c', saved_card_nickname: 'Itaú' }],
    };
    expect(paymentsLabel(spending)).toBe('Itaú (débito)');
    expect(cardFeeLabel(spending)).toBeNull();
  });
});

describe('fee change answers', () => {
  const feeError = new ApiError(409, 'CONFLICT', 'x', { reason: 'fee_change', old_fee: '4.31', new_fee: '8.62' });

  it('reads the old and new fee and is not a stale entry', () => {
    expect(feeChangeOf(feeError)).toEqual({ oldFee: '4.31', newFee: '8.62' });
    expect(isStaleEntry(feeError)).toBe(false);
    expect(isStaleEntry(new ApiError(409, 'CONFLICT', 'x', { updated_at: 'x' }))).toBe(true);
    const seriesError = new ApiError(409, 'CONFLICT', 'x', { reason: 'fee_change', old_fee: '10.00', new_fee: '12.00', count: 2 });
    expect(feeChangeOf(seriesError)).toEqual({ oldFee: '10.00', newFee: '12.00', count: 2 });
    expect(seriesFeeChangeMessage({ oldFee: '10.00', newFee: '12.00', count: 2 })).toBe(
      'As taxas do cartão das próximas 2 vendas em aberto vão mudar de R$ 10,00 para R$ 12,00 no total. Salvar com as novas taxas?'
    );
    expect(seriesFeeChangeMessage({ oldFee: '5.00', newFee: '6.00', count: 1 })).toBe(
      'A taxa do cartão da próxima venda em aberto vai mudar de R$ 5,00 para R$ 6,00. Salvar com a nova taxa?'
    );
    expect(feeChangeMessage({ oldFee: '4.31', newFee: '8.62' })).toBe(
      'A taxa do cartão vai mudar de R$ 4,31 para R$ 8,62. Salvar com a nova taxa?'
    );
  });
});
