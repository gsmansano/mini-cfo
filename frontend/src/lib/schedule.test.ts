import { describe, expect, it } from 'vitest';
import type { EntryGroupView } from './entries';
import {
  chooseInstallmentStep,
  chooseRecurringStep,
  emptySchedule,
  installmentStepChoice,
  recurringStepChoice,
  recurringPreview,
  type PreviewInput,
  groupInstallmentPlans,
  planTotalCents,
  planVersion,
  installmentsDifference,
  installmentsMessage,
  isEstimate,
  itemAmountLabel,
  withEstimate,
  ruleLabel,
  seriesTagLabel,
  splitInstallments,
  validateSchedule,
  withInstallmentLines,
  type ScheduleContext,
} from './schedule';

const context: ScheduleContext = { totalCents: 30000, entryDate: '2026-12-05', itemCount: 1, paymentCount: 1 };

describe('splitInstallments', () => {
  it('splits equally and puts the leftover cents on the first installment', () => {
    expect(splitInstallments(10000, 3, '2026-01-31', 1, 'month')).toEqual([
      { date: '2026-01-31', cents: 3334 },
      { date: '2026-02-28', cents: 3333 },
      { date: '2026-03-31', cents: 3333 },
    ]);
  });

  it('steps by days and weeks', () => {
    expect(splitInstallments(200, 2, '2026-12-05', 15, 'day').map((part) => part.date)).toEqual(['2026-12-05', '2026-12-20']);
    expect(splitInstallments(300, 3, '2026-12-05', 2, 'week').map((part) => part.date)).toEqual([
      '2026-12-05',
      '2026-12-19',
      '2027-01-02',
    ]);
  });
});

describe('withInstallmentLines', () => {
  it('fills the lines from the count and step until the user changes one', () => {
    const state = withInstallmentLines({ ...emptySchedule(), count: '3', every: '20', unit: 'day' }, 30000, '2026-12-05');
    expect(state.lines.map((line) => [line.date, line.amount])).toEqual([
      ['2026-12-05', '100,00'],
      ['2026-12-25', '100,00'],
      ['2027-01-14', '100,00'],
    ]);
    const customized = { ...state, customized: true };
    expect(withInstallmentLines(customized, 99900, '2026-12-06')).toBe(customized);
  });

  it('keeps the lines as they are while the count is not valid', () => {
    const state = emptySchedule();
    expect(withInstallmentLines({ ...state, count: '1' }, 30000, '2026-12-05').lines).toEqual([]);
  });
});

describe('installment balance', () => {
  it('reports what is missing or over', () => {
    const lines = [
      { key: 'a', date: '2026-12-05', amount: '100,00' },
      { key: 'b', date: '2026-12-25', amount: '150,00' },
    ];
    expect(installmentsDifference(lines, 30000)).toBe(5000);
    expect(installmentsMessage(5000)).toBe('Falta distribuir R$ 50,00 entre as datas.');
    expect(installmentsMessage(-100)).toBe('As datas passaram R$ 1,00 do total.');
    expect(installmentsMessage(0)).toBeNull();
  });
});

describe('validateSchedule for installments', () => {
  const filled = withInstallmentLines({ ...emptySchedule(), count: '3', every: '20', unit: 'day' }, 30000, '2026-12-05');

  it('builds the payload', () => {
    expect(validateSchedule(filled, context)).toEqual({
      ok: true,
      schedule: {
        kind: 'installments',
        installments: [
          { date: '2026-12-05', amount: 100 },
          { date: '2026-12-25', amount: 100 },
          { date: '2027-01-14', amount: 100 },
        ],
      },
    });
  });

  it('needs one category and one payment method', () => {
    const result = validateSchedule(filled, { ...context, paymentCount: 2 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.shape).toMatch(/uma categoria e uma forma de pagamento/);
  });

  it('flags a wrong total, dates out of order and empty amounts', () => {
    const wrong = { ...filled, lines: filled.lines.map((line, index) => (index === 2 ? { ...line, amount: '50,00' } : line)) };
    const total = validateSchedule(wrong, context);
    expect(!total.ok && total.errors.total).toBe('Falta distribuir R$ 50,00 entre as datas.');

    const reordered = { ...filled, lines: [filled.lines[1], filled.lines[0], filled.lines[2]] };
    const order = validateSchedule(reordered, context);
    expect(!order.ok && order.errors.lines?.[filled.lines[0].key]?.date).toBe('Use datas em ordem.');

    const blank = { ...filled, lines: filled.lines.map((line) => ({ ...line, amount: '' })) };
    const empty = validateSchedule(blank, context);
    expect(!empty.ok && Object.keys(empty.errors.lines ?? {})).toHaveLength(3);
  });
});

describe('validateSchedule for recurring entries', () => {
  const recurring = { ...emptySchedule('recurring'), interval: '1', frequency: 'month' as const };

  it('builds open-ended, dated and counted rules', () => {
    expect(validateSchedule(recurring, context)).toEqual({
      ok: true,
      schedule: { kind: 'recurring', frequency: 'month', interval: 1 },
    });
    expect(validateSchedule({ ...recurring, ends: 'date', endDate: '2027-06-30' }, context)).toEqual({
      ok: true,
      schedule: { kind: 'recurring', frequency: 'month', interval: 1, end_date: '2027-06-30' },
    });
    expect(validateSchedule({ ...recurring, ends: 'count', endCount: '12' }, context)).toEqual({
      ok: true,
      schedule: { kind: 'recurring', frequency: 'month', interval: 1, count: 12 },
    });
  });

  it('refuses a bad interval, an end before the start and a bad count', () => {
    const interval = validateSchedule({ ...recurring, interval: '0' }, context);
    expect(!interval.ok && interval.errors.interval).toBeTruthy();
    const before = validateSchedule({ ...recurring, ends: 'date', endDate: '2026-12-01' }, context);
    expect(!before.ok && before.errors.endDate).toBe('A data final não pode ser antes da primeira.');
    const count = validateSchedule({ ...recurring, ends: 'count', endCount: '400' }, context);
    expect(!count.ok && count.errors.endCount).toBeTruthy();
  });
});

describe('labels', () => {
  it('names an occurrence', () => {
    expect(seriesTagLabel({ id: 's', kind: 'installments', index: 1, count: 3 }, 'inflow')).toBe('Recebimento 2 de 3');
    expect(seriesTagLabel({ id: 's', kind: 'installments', index: 1, count: 3 }, 'outflow')).toBe('Pagamento 2 de 3');
    expect(seriesTagLabel({ id: 's', kind: 'recurring', index: 4, count: null }, 'inflow')).toBe('Recorrente');
  });

  it('describes a rule in plain words', () => {
    const base = { kind: 'recurring' as const, start_date: '2026-12-10', end_date: null, count: null, ended_on: null };
    expect(ruleLabel({ ...base, frequency: 'month', interval: 1 })).toBe('Todo mês, dia 10');
    expect(ruleLabel({ ...base, frequency: 'week', interval: 2 })).toBe('A cada 2 semanas');
    expect(ruleLabel({ ...base, frequency: 'year', interval: 1, count: 5 })).toBe('Todo ano, em 10/12 · 5 vezes');
    expect(ruleLabel({ ...base, frequency: 'day', interval: 15, end_date: '2027-03-01' })).toBe('A cada 15 dias · até 01/03/2027');
    expect(ruleLabel({ ...base, frequency: 'month', interval: 1, ended_on: '2027-01-10' })).toBe(
      'Todo mês, dia 10 · encerrado em 10/01/2027',
    );
    expect(ruleLabel({ ...base, kind: 'installments', frequency: null, interval: null, count: 3 })).toBe('Em 3 datas');
  });
});

describe('review plans', () => {
  const entry = (id: string, patch: Partial<EntryGroupView> = {}) =>
    ({ entry_group_id: id, total: '100.00', updated_at: '2026-12-05T10:00:00.000Z', series: null, ...patch }) as EntryGroupView;
  const installment = (id: string, index: number, updated = '2026-12-05T10:00:00.000Z') =>
    entry(id, { series: { id: 'plan', kind: 'installments', index, count: 3 }, updated_at: updated });

  it('joins the pending installments of one plan into one row, in order, where the first appears', () => {
    const rows = groupInstallmentPlans([
      entry('a'),
      installment('p2', 1),
      entry('b', { series: { id: 'rent', kind: 'recurring', index: 0, count: null } }),
      installment('p1', 0),
      installment('p3', 2),
    ]);
    expect(rows.map((row) => row.entries.map((item) => item.entry_group_id))).toEqual([['a'], ['p1', 'p2', 'p3'], ['b']]);
  });

  it('leaves a lone installment as its own row', () => {
    expect(groupInstallmentPlans([installment('p1', 0)]).map((row) => row.key)).toEqual(['p1']);
  });

  it('uses the latest version and the plan total', () => {
    const entries = [installment('p1', 0), installment('p2', 1, '2026-12-05T11:00:00.000Z')];
    expect(planVersion(entries)).toBe('2026-12-05T11:00:00.000Z');
    expect(planTotalCents(entries)).toBe(20000);
  });
});

describe('repeat choices', () => {
  it('reads every month by default and opens "A cada" for another interval', () => {
    const state = emptySchedule();
    expect(installmentStepChoice(state)).toBe('month');
    const custom = { ...state, ...chooseInstallmentStep('custom', state) };
    expect(custom).toMatchObject({ everyCustom: true, every: '15', unit: 'day' });
    expect(installmentStepChoice(custom)).toBe('custom');
    expect(installmentStepChoice({ ...custom, every: '1' })).toBe('custom');
    const weekly = { ...custom, ...chooseInstallmentStep('week', custom) };
    expect(weekly).toMatchObject({ everyCustom: false, every: '1', unit: 'week' });
    expect(installmentStepChoice(weekly)).toBe('week');
  });

  it('offers every year for recurring entries', () => {
    const state = emptySchedule('recurring');
    const yearly = { ...state, ...chooseRecurringStep('year', state) };
    expect(recurringStepChoice(yearly)).toBe('year');
    const custom = { ...yearly, ...chooseRecurringStep('custom', yearly) };
    expect(custom).toMatchObject({ intervalCustom: true, interval: '2', frequency: 'year' });
  });
});

describe('bills whose amount changes', () => {
  it('sends the flag only when the amount changes, and labels the amount as a guess', () => {
    const recurring = emptySchedule('recurring');
    expect(validateSchedule(recurring, context)).toEqual({ ok: true, schedule: { kind: 'recurring', frequency: 'month', interval: 1 } });
    const varies = { ...recurring, amountVaries: true };
    expect(validateSchedule(varies, context)).toEqual({
      ok: true,
      schedule: { kind: 'recurring', frequency: 'month', interval: 1, amount_varies: true },
    });
    expect(itemAmountLabel(varies)).toBe('Valor aproximado de cada vez (R$)');
    expect(itemAmountLabel(recurring)).toBe('Valor de cada vez (R$)');
  });

  it('marks only open entries of such a bill as a guess', () => {
    const tag = { id: 's', kind: 'recurring' as const, index: 1, count: null, amount_varies: true };
    expect(isEstimate({ payment_date: null, series: tag })).toBe(true);
    expect(isEstimate({ payment_date: '2026-12-10', series: tag })).toBe(false);
    expect(isEstimate({ payment_date: null, series: { ...tag, amount_varies: false } })).toBe(false);
    expect(withEstimate('-R$ 150,00', true)).toBe('≈ -R$ 150,00');
  });
});

describe('recurringPreview', () => {
  const input: PreviewInput = { startDate: '2027-01-10', totalCents: 12000, entryType: 'outflow', firstPaid: false, today: '2027-01-05' };
  const recurring = (patch: Partial<ReturnType<typeof emptySchedule>> = {}) => ({ ...emptySchedule('recurring'), ...patch });

  it('shows the next three dates and says it keeps going when there is no end', () => {
    expect(recurringPreview(recurring(), input)).toEqual({
      lines: [
        { date: '2027-01-10', amount: 'R$ 120,00', status: 'open', label: 'A pagar' },
        { date: '2027-02-10', amount: 'R$ 120,00', status: 'open', label: 'A pagar' },
        { date: '2027-03-10', amount: 'R$ 120,00', status: 'open', label: 'A pagar' },
      ],
      more: '… e continua todo mês',
    });
  });

  it('keeps the start day at month ends, like the server', () => {
    const dates = recurringPreview(recurring(), { ...input, startDate: '2027-01-31' })?.lines.map((line) => line.date);
    expect(dates).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
  });

  it('steps by the chosen interval and unit', () => {
    const preview = recurringPreview(recurring({ frequency: 'week', interval: '2', intervalCustom: true }), input);
    expect(preview?.lines.map((line) => line.date)).toEqual(['2027-01-10', '2027-01-24', '2027-02-07']);
    expect(preview?.more).toBe('… e continua a cada 2 semanas');
  });

  it('marks guessed amounts with ≈ but not the first one when it is already paid', () => {
    const preview = recurringPreview(recurring({ amountVaries: true }), { ...input, firstPaid: true, entryType: 'inflow' });
    expect(preview?.lines.map((line) => [line.amount, line.label])).toEqual([
      ['R$ 120,00', 'Recebido'],
      ['≈ R$ 120,00', 'A receber'],
      ['≈ R$ 120,00', 'A receber'],
    ]);
  });

  it('shows past open dates as overdue', () => {
    const preview = recurringPreview(recurring(), { ...input, today: '2027-02-20' });
    expect(preview?.lines.map((line) => line.status)).toEqual(['overdue', 'overdue', 'open']);
  });

  it('ends on the last time for a count or an end date', () => {
    expect(recurringPreview(recurring({ ends: 'count', endCount: '6' }), input)?.more).toBe('… até 10/06/2027 (6 vezes)');
    expect(recurringPreview(recurring({ ends: 'date', endDate: '2027-04-15' }), input)?.more).toBe('… até 10/04/2027 (4 vezes)');
    const short = recurringPreview(recurring({ ends: 'count', endCount: '2' }), input);
    expect(short?.lines).toHaveLength(2);
    expect(short?.more).toBeNull();
  });

  it('says when an end date goes past the limit', () => {
    const preview = recurringPreview(recurring({ frequency: 'day', ends: 'date', endDate: '2028-12-31' }), input);
    expect(preview?.more).toBe('… mais de 360 vezes');
  });

  it('shows a dash before the amount is typed and nothing while a field is incomplete', () => {
    expect(recurringPreview(recurring(), { ...input, totalCents: null })?.lines[0].amount).toBe('—');
    expect(recurringPreview(recurring({ ends: 'count', endCount: '' }), input)).toBeNull();
    expect(recurringPreview(recurring({ interval: '0', intervalCustom: true }), input)).toBeNull();
    expect(recurringPreview(recurring({ ends: 'date', endDate: '2026-12-01' }), input)).toBeNull();
  });
});
