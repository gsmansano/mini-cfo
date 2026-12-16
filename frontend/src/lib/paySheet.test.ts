import { describe, expect, it } from 'vitest';
import { canChangeOnPay, estimatePlaceholder, paidAmountOf, payMethods, paySheetStart, planPayment } from './paySheet';
import type { EntryGroupView } from './entries';

const bill = {
  description: 'Conta de água',
  entry_type: 'outflow',
  competence_date: '2026-12-10',
  total: '150.00',
  items: [{ id: 'row-1', category_id: 'cat-1', category_name: 'Água', amount: '150.00', expense_type: 'fixed' }],
  payments: [{ id: 'pay-1', payment_method: 'Boleto', amount: '150.00' }],
} as unknown as EntryGroupView;

const withPayment = (payment: Partial<EntryGroupView['payments'][number]>) =>
  ({ ...bill, payments: [{ ...bill.payments[0], ...payment }] }) as EntryGroupView;

describe('pay sheet', () => {
  it('starts on today with the amount, and asks how a boleto was paid', () => {
    expect(paySheetStart(bill, '2026-12-16')).toEqual({ date: '2026-12-16', amount: '150,00', method: '' });
    expect(paySheetStart(withPayment({ payment_method: 'Pix' }), '2026-12-16').method).toBe('Pix');
  });

  it('asks for the real amount of a bill whose amount changes, showing the guess', () => {
    const water = {
      ...withPayment({ payment_method: 'Pix' }),
      payment_date: null,
      series: { id: 's1', kind: 'recurring', index: 2, count: null, amount_varies: true },
    } as EntryGroupView;
    expect(paySheetStart(water, '2026-12-16').amount).toBe('');
    expect(estimatePlaceholder(water)).toBe('≈ 150,00');
    expect(estimatePlaceholder(withPayment({ payment_method: 'Pix' }))).toBeUndefined();
    expect(planPayment(water, { date: '2026-12-16', amount: '', method: 'Pix' })).toMatchObject({ ok: false, errors: { amount: expect.any(String) } });
    expect(planPayment(water, { date: '2026-12-16', amount: '150,00', method: 'Pix' })).toMatchObject({ ok: true, plan: { kind: 'date' } });
  });

  it('never offers Boleto as the way it was paid', () => {
    expect(payMethods(bill)).not.toContain('Boleto');
    expect(payMethods(bill)).toContain('Pix');
    expect(payMethods(withPayment({ payment_method: 'Vale' }))).toContain('Vale');
  });

  it('only marks the date when nothing else changed', () => {
    const pix = withPayment({ payment_method: 'Pix' });
    expect(planPayment(pix, { date: '2026-12-16', amount: '150,00', method: 'Pix' })).toEqual({
      ok: true,
      plan: { kind: 'date', paymentDate: '2026-12-16' },
    });
  });

  it('saves the real amount and method of a boleto bill as one edit', () => {
    const result = planPayment(bill, { date: '2026-12-16', amount: '163,47', method: 'Dinheiro' });
    expect(result).toEqual({
      ok: true,
      plan: {
        kind: 'edit',
        payload: {
          description: 'Conta de água',
          entry_type: 'outflow',
          competence_date: '2026-12-10',
          payment_date: '2026-12-16',
          items: [{ id: 'row-1', category_id: 'cat-1', amount: 163.47, expense_type: 'fixed' }],
          payments: [{ payment_method: 'Dinheiro', amount: 163.47 }],
        },
      },
    });
    if (result.ok) expect(paidAmountOf(bill, result.plan)).toBe('163.47');
  });

  it('keeps the card details when only the amount changes, and drops them with a new method', () => {
    const card = withPayment({ payment_method: 'Cartão de crédito', saved_card_id: 'card-1', card_installments: null });
    const sameMethod = planPayment(card, { date: '2026-12-16', amount: '120,00', method: 'Cartão de crédito' });
    expect(sameMethod.ok && sameMethod.plan.kind === 'edit' && sameMethod.plan.payload.payments).toEqual([
      { payment_method: 'Cartão de crédito', amount: 120, saved_card_id: 'card-1' },
    ]);
    const newMethod = planPayment(card, { date: '2026-12-16', amount: '150,00', method: 'Pix' });
    expect(newMethod.ok && newMethod.plan.kind === 'edit' && newMethod.plan.payload.payments).toEqual([
      { payment_method: 'Pix', amount: 150 },
    ]);
  });

  it('refuses a bad date, amount or a missing method', () => {
    expect(planPayment(bill, { date: '2026-02-30', amount: '0', method: '' })).toEqual({
      ok: false,
      errors: {
        date: 'Informe uma data válida.',
        amount: 'O valor precisa ser maior que zero.',
        method: 'Escolha como foi pago.',
      },
    });
    expect(planPayment(bill, { date: '2026-12-16', amount: 'abc', method: 'Pix' })).toMatchObject({
      ok: false,
      errors: { amount: expect.any(String) },
    });
  });

  it('only sets the date on entries with several parts, and sends a boleto among them to the edit form', () => {
    const split = {
      ...bill,
      payments: [
        { id: 'p1', payment_method: 'Pix', amount: '100.00' },
        { id: 'p2', payment_method: 'Dinheiro', amount: '50.00' },
      ],
    } as EntryGroupView;
    expect(canChangeOnPay(split)).toBe(false);
    expect(planPayment(split, { date: '2026-12-16', amount: '', method: '' })).toEqual({
      ok: true,
      plan: { kind: 'date', paymentDate: '2026-12-16' },
    });
    const withBoleto = { ...split, payments: [split.payments[0], { ...split.payments[1], payment_method: 'Boleto' }] } as EntryGroupView;
    expect(planPayment(withBoleto, { date: '2026-12-16', amount: '', method: '' })).toMatchObject({
      ok: false,
      errors: { method: expect.stringContaining('Editar') },
    });
  });
});
