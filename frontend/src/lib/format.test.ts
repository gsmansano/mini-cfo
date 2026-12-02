import { describe, expect, it } from 'vitest';
import {
  centsToAmount,
  formatCentsInput,
  formatDate,
  formatMoney,
  formatSignedMoney,
  isValidISODate,
  parseMoneyInput,
  toCents,
  todayISO,
} from './format';

describe('parseMoneyInput', () => {
  it.each([
    ['1.234,56', 123456],
    ['1234,56', 123456],
    ['1234', 123400],
    ['R$ 12,5', 1250],
    ['12,', 1200],
    [',50', 50],
    ['12.5', 1250],
    ['12.50', 1250],
    ['1.500', 150000],
    ['1.000.000,00', 100000000],
    ['0,01', 1],
    ['007', 700],
    [' 45,90 ', 4590],
  ])('parses %s as %i cents', (input, cents) => {
    expect(parseMoneyInput(input)).toBe(cents);
  });

  it.each(['', 'R$', 'abc', '12,345', '1,2,3', '-10', '1.23.4', '12.345,6.7', '1e5', '12..5', '.', ',', '12.3456'])(
    'rejects %j',
    (input) => {
      expect(parseMoneyInput(input)).toBeNull();
    },
  );

  it('rejects more than 13 integer digits', () => {
    expect(parseMoneyInput('99999999999999')).toBeNull();
    expect(parseMoneyInput('9999999999999,99')).toBe(999999999999999);
  });

  it('returns zero for a zero amount so the form can reject it', () => {
    expect(parseMoneyInput('0,00')).toBe(0);
  });
});

describe('toCents', () => {
  it('reads Postgres decimal strings exactly', () => {
    expect(toCents('1500.00')).toBe(150000);
    expect(toCents('0.07')).toBe(7);
    expect(toCents('10')).toBe(1000);
    expect(toCents('-3.5')).toBe(-350);
    expect(toCents('1.005')).toBe(101);
  });

  it('reads numbers without float drift', () => {
    expect(toCents(0.07)).toBe(7);
    expect(toCents(19.99)).toBe(1999);
  });

  it('rejects invalid values', () => {
    expect(toCents('abc')).toBeNull();
    expect(toCents(Number.NaN)).toBeNull();
  });
});

describe('centsToAmount', () => {
  it('returns a two-decimal number for the API', () => {
    expect(centsToAmount(4590)).toBe(45.9);
    expect(centsToAmount(7)).toBe(0.07);
  });
});

describe('formatMoney', () => {
  it('formats BRL in pt-BR with a plain space', () => {
    expect(formatMoney(1500)).toBe('R$ 1.500,00');
    expect(formatMoney('120.5')).toBe('R$ 120,50');
  });

  it('signs by entry type', () => {
    expect(formatSignedMoney('120.00', 'inflow')).toBe('+R$ 120,00');
    expect(formatSignedMoney(1500, 'outflow')).toBe('-R$ 1.500,00');
  });

  it('shows a dash for invalid amounts', () => {
    expect(formatMoney('x')).toBe('—');
  });
});

describe('dates', () => {
  it('formats ISO dates and timestamps without a timezone shift', () => {
    expect(formatDate('2026-12-02')).toBe('02/12/2026');
    expect(formatDate('2026-12-02T00:00:00.000Z')).toBe('02/12/2026');
    expect(formatDate('nope')).toBe('—');
  });

  it('validates calendar dates', () => {
    expect(isValidISODate('2026-02-28')).toBe(true);
    expect(isValidISODate('2026-02-29')).toBe(false);
    expect(isValidISODate('2028-02-29')).toBe(true);
    expect(isValidISODate('2026-13-01')).toBe(false);
    expect(isValidISODate('02/12/2026')).toBe(false);
  });

  it('uses the local date for today', () => {
    expect(todayISO(new Date(2026, 11, 2, 23, 30))).toBe('2026-12-02');
  });
});

describe('formatCentsInput', () => {
  it('formats cents for an editable field that parses back', () => {
    expect(formatCentsInput(150000)).toBe('1.500,00');
    expect(formatCentsInput(7)).toBe('0,07');
    expect(parseMoneyInput(formatCentsInput(123456))).toBe(123456);
  });
});
