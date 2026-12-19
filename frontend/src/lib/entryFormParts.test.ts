import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { entryFormErrorOf } from './entryErrors';
import { PERSONAL_MIXED_MESSAGE } from './entryForm';
import { groupCategories, itemsTotal, submitLabel, type EntryCategory } from './entryForm';

const category = (id: string, name: string, group: string, direction: 'inflow' | 'outflow' = 'outflow'): EntryCategory => ({
  id,
  name,
  direction,
  expense_type: direction === 'outflow' ? 'variable' : null,
  group_id: `g-${group}`,
  group_name: group,
});

describe('groupCategories', () => {
  it('keeps the entry type and sorts groups and names in Portuguese order', () => {
    const groups = groupCategories(
      [
        category('1', 'Água', 'Contas'),
        category('2', 'Aluguel', 'Casa'),
        category('3', 'Energia', 'Contas'),
        category('4', 'Vendas', 'Receitas', 'inflow'),
        category('5', 'Ábaco', 'Contas'),
      ],
      'outflow',
    );
    expect(groups.map((group) => group.label)).toEqual(['Casa', 'Contas']);
    expect(groups[1].options.map((option) => option.label)).toEqual(['Ábaco', 'Água', 'Energia']);
  });
});

describe('itemsTotal', () => {
  it('adds the items in cents', () => {
    expect(itemsTotal([{ amount: '10,50' }, { amount: '1.000,00' }])).toBe(101050);
  });

  it('gives no total while any amount is missing or not positive', () => {
    expect(itemsTotal([{ amount: '10,00' }, { amount: '' }])).toBeNull();
    expect(itemsTotal([{ amount: '0,00' }])).toBeNull();
  });
});

describe('submitLabel', () => {
  const base = { saving: false, editing: false, feeChange: false, duplicate: false };

  it('follows saving, editing, fee change and duplicate states', () => {
    expect(submitLabel({ ...base, saving: true, editing: true })).toBe('Salvando...');
    expect(submitLabel(base)).toBe('Salvar lançamento');
    expect(submitLabel({ ...base, duplicate: true })).toBe('Salvar mesmo assim');
    expect(submitLabel({ ...base, editing: true })).toBe('Salvar alterações');
    expect(submitLabel({ ...base, editing: true, feeChange: true })).toBe('Salvar com a nova taxa');
  });
});

describe('entryFormErrorOf', () => {
  const validation = (details: object) => new ApiError(400, 'VALIDATION_ERROR', 'x', details);

  it('explains unavailable categories and schedule problems on the form', () => {
    expect(entryFormErrorOf(validation({ field: 'items' }))).toEqual({
      kind: 'form',
      message: 'Uma das categorias não está mais disponível. Escolha outra.',
    });
    expect(entryFormErrorOf(validation({ field: 'schedule' })).kind).toBe('form');
  });

  it('asks for two entries when personal and business spending were mixed', () => {
    expect(entryFormErrorOf(validation({ field: 'items', reason: 'personal_mixed' }))).toEqual({
      kind: 'form',
      message: PERSONAL_MIXED_MESSAGE,
    });
  });

  it('puts payment problems on the payment lines', () => {
    expect(entryFormErrorOf(validation({ field: 'payments' }))).toEqual({
      kind: 'payments',
      message: 'Os pagamentos precisam somar o total dos itens.',
    });
    expect(entryFormErrorOf(validation({ field: 'payments', reason: 'card_not_found' }))).toEqual({
      kind: 'payments',
      message: 'Um cartão ou uma tabela da maquininha não está mais disponível. Escolha de novo.',
    });
  });

  it('turns a fee change answer into a confirmation', () => {
    const error = new ApiError(409, 'CONFLICT', 'x', { reason: 'fee_change', old_fee: '1.00', new_fee: '2.00' });
    expect(entryFormErrorOf(error)).toEqual({ kind: 'fee_change', change: { oldFee: '1.00', newFee: '2.00' } });
  });

  it('falls back to the general message', () => {
    expect(entryFormErrorOf(new Error('offline')).kind).toBe('form');
  });
});
