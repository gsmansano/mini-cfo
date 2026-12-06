import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import {
  cardErrorMessage,
  cardLabel,
  describeFeeChange,
  formatRate,
  interpolateRates,
  parseRate,
  rateInput,
  type FeeChange,
} from './cardFees';

describe('parseRate', () => {
  it('reads pt-BR and dot decimals with up to three places', () => {
    expect(parseRate('3,49')).toBe(3.49);
    expect(parseRate(' 4.308 % ')).toBe(4.308);
    expect(parseRate('0')).toBe(0);
    expect(parseRate('30')).toBe(30);
  });

  it('refuses empty text, too many places, negatives and rates above 30%', () => {
    expect(parseRate('')).toBeNull();
    expect(parseRate('1,2345')).toBeNull();
    expect(parseRate('-1')).toBeNull();
    expect(parseRate('49,9')).toBeNull();
    expect(parseRate('abc')).toBeNull();
  });
});

describe('rate formatting', () => {
  it('writes rates with a comma and no trailing zeros', () => {
    expect(rateInput(3.49)).toBe('3,49');
    expect(rateInput(16)).toBe('16');
    expect(formatRate(4.308)).toBe('4,308%');
  });
});

describe('interpolateRates', () => {
  it('matches the API straight line between 1x and 12x', () => {
    const rates = interpolateRates(3.49, 12.49);
    expect(rates).toHaveLength(12);
    expect(rates[0]).toBe(3.49);
    expect(rates[1]).toBe(4.308);
    expect(rates[2]).toBe(5.126);
    expect(rates[11]).toBe(12.49);
  });
});

describe('cardLabel', () => {
  it('names the card with its kind', () => {
    expect(cardLabel({ nickname: 'Nubank', kind: 'credit' })).toBe('Nubank (crédito)');
  });
});

describe('describeFeeChange', () => {
  const change = (overrides: Partial<FeeChange>): FeeChange => ({
    id: '1',
    subject: 'settings',
    table_id: null,
    table_name: null,
    old_values: null,
    new_values: {},
    changed_by_name: 'Dona',
    changed_at: '2026-12-06T10:00:00Z',
    ...overrides,
  });

  it('describes mode changes in plain words', () => {
    expect(describeFeeChange(change({ new_values: { mode: 'simple' } }))).toBe('Taxas ligadas no modo Simples');
    expect(describeFeeChange(change({ old_values: { mode: 'simple' }, new_values: { mode: 'off' } }))).toBe(
      'Modo: Simples → Desligado'
    );
  });

  it('describes table and rate changes, and skips the rows created with a table', () => {
    expect(describeFeeChange(change({ subject: 'table', table_name: 'Padrão', new_values: { name: 'Padrão' } }))).toBe(
      'Tabela criada: Padrão'
    );
    expect(
      describeFeeChange(
        change({ subject: 'table', table_name: 'Padrão', old_values: { name: 'Padrão', debit_rate: 1.99 }, new_values: { name: 'Padrão', debit_rate: 2.1 } })
      )
    ).toBe('Padrão · Débito: 1,99% → 2,1%');
    expect(
      describeFeeChange(
        change({ subject: 'rate', table_name: 'Simples', old_values: { installments: 3, rate: 5.126 }, new_values: { installments: 3, rate: 6 } })
      )
    ).toBe('Simples · Crédito 3x: 5,126% → 6%');
    expect(describeFeeChange(change({ subject: 'rate', new_values: { installments: 3, rate: 6 } }))).toBeNull();
  });
});

describe('cardErrorMessage', () => {
  it('maps API reasons to plain messages', () => {
    const error = (reason: string) => new ApiError(409, 'CONFLICT', 'x', { reason });
    expect(cardErrorMessage(error('name_taken'), 'card')).toBe('Já existe um cartão com esse apelido.');
    expect(cardErrorMessage(error('no_rates'))).toBe('Informe as taxas antes de ligar este modo.');
    expect(cardErrorMessage(error('last_table'))).toContain('única tabela');
  });
});
