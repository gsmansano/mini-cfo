import { addDays, addMonths } from './calendar';
import type { EntryGroupView, EntrySeriesTag, Frequency, SchedulePayload, SeriesKind } from './entries';
import { centsToAmount, toCents, formatCents, formatCentsInput, formatDate, isValidISODate, parseMoneyInput, type EntryType } from './format';

export const MAX_OCCURRENCES = 360;
export const MAX_INTERVAL = 365;

export type InstallmentUnit = 'day' | 'week' | 'month';
export type RecurringEnd = 'never' | 'date' | 'count';

export interface InstallmentLine {
  key: string;
  date: string;
  amount: string;
}

export interface ScheduleState {
  kind: SeriesKind;
  count: string;
  every: string;
  unit: InstallmentUnit;
  everyCustom: boolean;
  lines: InstallmentLine[];
  customized: boolean;
  frequency: Frequency;
  interval: string;
  intervalCustom: boolean;
  ends: RecurringEnd;
  endDate: string;
  endCount: string;
  amountVaries: boolean;
}

export interface ScheduleErrors {
  shape?: string;
  count?: string;
  every?: string;
  total?: string;
  lines?: Record<string, { date?: string; amount?: string }>;
  interval?: string;
  endDate?: string;
  endCount?: string;
}

export interface ScheduleContext {
  totalCents: number | null;
  entryDate: string;
  itemCount: number;
  paymentCount: number;
}

export type ScheduleResult = { ok: true; schedule: SchedulePayload } | { ok: false; errors: ScheduleErrors };

export const INSTALLMENT_UNIT_OPTIONS: { value: InstallmentUnit; label: string }[] = [
  { value: 'day', label: 'dias' },
  { value: 'week', label: 'semanas' },
  { value: 'month', label: 'meses' },
];

export const FREQUENCY_OPTIONS: { value: Frequency; label: string }[] = [
  { value: 'day', label: 'dias' },
  { value: 'week', label: 'semanas' },
  { value: 'month', label: 'meses' },
  { value: 'year', label: 'anos' },
];

export const CUSTOM_STEP = 'custom';

export const INSTALLMENT_STEP_OPTIONS: { value: InstallmentUnit | typeof CUSTOM_STEP; label: string }[] = [
  { value: 'month', label: 'Todo mês' },
  { value: 'week', label: 'Toda semana' },
  { value: 'day', label: 'Todo dia' },
  { value: CUSTOM_STEP, label: 'Outro intervalo' },
];

export const RECURRING_STEP_OPTIONS: { value: Frequency | typeof CUSTOM_STEP; label: string }[] = [
  { value: 'month', label: 'Todo mês' },
  { value: 'week', label: 'Toda semana' },
  { value: 'day', label: 'Todo dia' },
  { value: 'year', label: 'Todo ano' },
  { value: CUSTOM_STEP, label: 'Outro intervalo' },
];

export function installmentStepChoice(state: Pick<ScheduleState, 'unit' | 'every' | 'everyCustom'>): string {
  return state.everyCustom || state.every !== '1' ? CUSTOM_STEP : state.unit;
}

export function chooseInstallmentStep(choice: string, state: ScheduleState): Partial<ScheduleState> {
  if (choice === CUSTOM_STEP) return { everyCustom: true, every: state.every === '1' ? '15' : state.every, unit: 'day', customized: false };
  return { everyCustom: false, every: '1', unit: choice as InstallmentUnit, customized: false };
}

export function recurringStepChoice(state: Pick<ScheduleState, 'frequency' | 'interval' | 'intervalCustom'>): string {
  return state.intervalCustom || state.interval !== '1' ? CUSTOM_STEP : state.frequency;
}

export function chooseRecurringStep(choice: string, state: ScheduleState): Partial<ScheduleState> {
  if (choice === CUSTOM_STEP) return { intervalCustom: true, interval: state.interval === '1' ? '2' : state.interval };
  return { intervalCustom: false, interval: '1', frequency: choice as Frequency };
}

export const END_OPTIONS: { value: RecurringEnd; label: string }[] = [
  { value: 'never', label: 'Sem data para acabar' },
  { value: 'date', label: 'Em uma data' },
  { value: 'count', label: 'Depois de algumas vezes' },
];

let lineCounter = 0;
const nextKey = () => `installment-${++lineCounter}`;

export function emptySchedule(kind: SeriesKind = 'installments'): ScheduleState {
  return {
    kind,
    count: '2',
    every: '1',
    unit: 'month',
    everyCustom: false,
    lines: [],
    customized: false,
    frequency: 'month',
    interval: '1',
    intervalCustom: false,
    ends: 'never',
    endDate: '',
    endCount: '',
    amountVaries: false,
  };
}

export function itemAmountLabel(schedule: ScheduleState | null): string {
  if (schedule?.kind === 'recurring') return schedule.amountVaries ? 'Valor aproximado de cada vez (R$)' : 'Valor de cada vez (R$)';
  if (schedule?.kind === 'installments') return 'Valor total (R$)';
  return 'Valor (R$)';
}

export const INSTALLMENTS_HINT = 'Um valor total dividido em partes, cada uma na sua data.';

export const AMOUNT_VARIES_HINT = 'Cada vez fica com ≈ este valor até ser paga. Na hora de pagar, você coloca o valor certo, e as próximas passam a usar esse valor.';

export function isEstimate(entry: Pick<EntryGroupView, 'payment_date' | 'series'>): boolean {
  return entry.payment_date === null && entry.series?.amount_varies === true;
}

export function withEstimate(text: string, estimate: boolean): string {
  return estimate ? `≈ ${text}` : text;
}

export function scheduleToggleLabel(entryType: EntryType, allowRecurring = true): string {
  const paid = entryType === 'inflow' ? 'recebido' : 'pago';
  return allowRecurring ? `Repete ou é ${paid} em várias datas?` : `${entryType === 'inflow' ? 'Recebido' : 'Pago'} em várias datas?`;
}

function wholeNumber(value: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const number = Number(value);
  return number >= min && number <= max ? number : null;
}

function stepDate(start: string, unit: InstallmentUnit, steps: number): string {
  if (unit === 'month') return addMonths(start, steps);
  return addDays(start, unit === 'week' ? steps * 7 : steps);
}

export function splitInstallments(
  totalCents: number,
  count: number,
  firstDate: string,
  every: number,
  unit: InstallmentUnit,
): { date: string; cents: number }[] {
  const base = Math.floor(totalCents / count);
  const remainder = totalCents - base * count;
  return Array.from({ length: count }, (_, index) => ({
    date: stepDate(firstDate, unit, index * every),
    cents: index === 0 ? base + remainder : base,
  }));
}

export function withInstallmentLines(state: ScheduleState, totalCents: number | null, firstDate: string): ScheduleState {
  if (state.kind !== 'installments' || state.customized) return state;
  const count = wholeNumber(state.count, 2, MAX_OCCURRENCES);
  const every = wholeNumber(state.every, 1, MAX_INTERVAL);
  if (count === null || every === null || !isValidISODate(firstDate)) return state;
  const parts = splitInstallments(totalCents ?? 0, count, firstDate, every, state.unit);
  const lines = parts.map((part, index) => ({
    key: state.lines[index]?.key ?? nextKey(),
    date: part.date,
    amount: totalCents ? formatCentsInput(part.cents) : '',
  }));
  return { ...state, lines };
}

export function installmentsDifference(lines: InstallmentLine[], totalCents: number | null): number | null {
  if (totalCents === null || lines.length === 0) return null;
  const sum = lines.reduce((total, line) => {
    const cents = parseMoneyInput(line.amount);
    return total + (cents !== null && cents > 0 ? cents : 0);
  }, 0);
  return totalCents - sum;
}

export function installmentsMessage(difference: number | null): string | null {
  if (difference === null || difference === 0) return null;
  return difference > 0
    ? `Falta distribuir ${formatCents(difference)} entre as datas.`
    : `As datas passaram ${formatCents(-difference)} do total.`;
}

function validateInstallments(state: ScheduleState, context: ScheduleContext): ScheduleResult {
  const errors: ScheduleErrors = {};
  if (context.itemCount !== 1 || context.paymentCount !== 1) {
    return { ok: false, errors: { shape: 'Para dividir em várias datas, use uma categoria e uma forma de pagamento.' } };
  }
  if (state.lines.length < 2) errors.count = 'Use pelo menos 2 datas.';
  if (state.lines.length > MAX_OCCURRENCES) errors.count = `Use no máximo ${MAX_OCCURRENCES} datas.`;

  const lineErrors: NonNullable<ScheduleErrors['lines']> = {};
  const installments = state.lines.map((line, index) => {
    const cents = parseMoneyInput(line.amount);
    const problems: { date?: string; amount?: string } = {};
    if (!isValidISODate(line.date)) problems.date = 'Informe a data.';
    else if (index > 0 && line.date < state.lines[index - 1].date) problems.date = 'Use datas em ordem.';
    if (cents === null || cents <= 0) problems.amount = 'Informe o valor.';
    if (Object.keys(problems).length > 0) lineErrors[line.key] = problems;
    return { date: line.date, cents: cents ?? 0 };
  });
  if (Object.keys(lineErrors).length > 0) errors.lines = lineErrors;

  const difference = installmentsDifference(state.lines, context.totalCents);
  if (!errors.lines && difference !== null && difference !== 0) {
    errors.total = installmentsMessage(difference) ?? undefined;
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    schedule: {
      kind: 'installments',
      installments: installments.map((installment) => ({ date: installment.date, amount: centsToAmount(installment.cents) })),
    },
  };
}

function validateRecurring(state: ScheduleState, context: ScheduleContext): ScheduleResult {
  const errors: ScheduleErrors = {};
  const interval = wholeNumber(state.interval, 1, MAX_INTERVAL);
  if (interval === null) errors.interval = `Use um número de 1 a ${MAX_INTERVAL}.`;
  let end: { end_date?: string; count?: number } = {};
  if (state.ends === 'date') {
    if (!isValidISODate(state.endDate)) errors.endDate = 'Informe a data.';
    else if (state.endDate < context.entryDate) errors.endDate = 'A data final não pode ser antes da primeira.';
    else end = { end_date: state.endDate };
  }
  if (state.ends === 'count') {
    const count = wholeNumber(state.endCount, 1, MAX_OCCURRENCES);
    if (count === null) errors.endCount = `Use um número de 1 a ${MAX_OCCURRENCES}.`;
    else end = { count };
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const varies = state.amountVaries ? { amount_varies: true } : {};
  return { ok: true, schedule: { kind: 'recurring', frequency: state.frequency, interval: interval as number, ...end, ...varies } };
}

export function validateSchedule(state: ScheduleState, context: ScheduleContext): ScheduleResult {
  return state.kind === 'installments' ? validateInstallments(state, context) : validateRecurring(state, context);
}

export const PREVIEW_LINES = 3;

export type PreviewStatus = 'paid' | 'open' | 'overdue';

export interface PreviewLine {
  date: string;
  amount: string;
  status: PreviewStatus;
  label: string;
}

export interface RecurringPreview {
  lines: PreviewLine[];
  more: string | null;
}

export interface PreviewInput {
  startDate: string;
  totalCents: number | null;
  entryType: EntryType;
  firstPaid: boolean;
  today: string;
}

function recurringDate(start: string, frequency: Frequency, steps: number): string {
  if (frequency === 'month') return addMonths(start, steps);
  if (frequency === 'year') return addMonths(start, steps * 12);
  return addDays(start, frequency === 'week' ? steps * 7 : steps);
}

function previewStatus(index: number, date: string, input: PreviewInput): { status: PreviewStatus; label: string } {
  const inflow = input.entryType === 'inflow';
  if (index === 0 && input.firstPaid) return { status: 'paid', label: inflow ? 'Recebido' : 'Pago' };
  if (date < input.today) return { status: 'overdue', label: inflow ? 'Atrasado' : 'Vencido' };
  return { status: 'open', label: inflow ? 'A receber' : 'A pagar' };
}

function repeatPhrase(frequency: Frequency, interval: number): string {
  return interval === 1 ? EVERY_ONE[frequency].toLowerCase() : `a cada ${interval} ${EVERY_MANY[frequency]}`;
}

export function recurringPreview(state: ScheduleState, input: PreviewInput, shown = PREVIEW_LINES): RecurringPreview | null {
  const interval = wholeNumber(state.interval, 1, MAX_INTERVAL);
  if (interval === null || !isValidISODate(input.startDate)) return null;
  const endDate = state.ends === 'date' && isValidISODate(state.endDate) ? state.endDate : null;
  const endCount = state.ends === 'count' ? wholeNumber(state.endCount, 1, MAX_OCCURRENCES) : null;
  if ((state.ends === 'date' && endDate === null) || (state.ends === 'count' && endCount === null)) return null;

  const dates: string[] = [];
  const limit = state.ends === 'never' ? shown : (endCount ?? MAX_OCCURRENCES + 1);
  for (let index = 0; index < limit; index += 1) {
    const date = recurringDate(input.startDate, state.frequency, index * interval);
    if (endDate !== null && date > endDate) break;
    dates.push(date);
  }
  if (dates.length === 0) return null;

  const lines = dates.slice(0, shown).map((date, index) => {
    const { status, label } = previewStatus(index, date, input);
    const amount = input.totalCents === null ? '—' : withEstimate(formatCents(input.totalCents), state.amountVaries && status !== 'paid');
    return { date, amount, status, label };
  });

  let more: string | null = null;
  if (state.ends === 'never') more = `… e continua ${repeatPhrase(state.frequency, interval)}`;
  else if (dates.length > MAX_OCCURRENCES) more = `… mais de ${MAX_OCCURRENCES} vezes`;
  else if (dates.length > shown) more = `… até ${formatDate(dates[dates.length - 1])} (${dates.length} vezes)`;
  return { lines, more };
}

export function seriesTagLabel(tag: EntrySeriesTag, entryType: EntryType): string {
  if (tag.kind === 'installments') {
    return `${entryType === 'inflow' ? 'Recebimento' : 'Pagamento'} ${tag.index + 1} de ${tag.count ?? '?'}`;
  }
  return 'Recorrente';
}

export interface SeriesPayment {
  payment_method: string;
  amount: string;
  card_installments?: number | null;
  card_fee_table_id?: string | null;
  saved_card_id?: string | null;
}

export interface SeriesView {
  id: string;
  kind: SeriesKind;
  description: string;
  entry_type: EntryType;
  total: string;
  items: { category_id: string; amount: string; expense_type: string | null }[];
  payments: SeriesPayment[];
  frequency: Frequency | null;
  interval: number | null;
  start_date: string;
  end_date: string | null;
  count: number | null;
  ended_on: string | null;
  amount_varies?: boolean;
  paid_count: number;
  open_count: number;
  next_open_date: string | null;
  open_total: string;
  created_at: string;
  updated_at: string;
}

const EVERY_ONE: Record<Frequency, string> = { day: 'Todo dia', week: 'Toda semana', month: 'Todo mês', year: 'Todo ano' };
const EVERY_MANY: Record<Frequency, string> = { day: 'dias', week: 'semanas', month: 'meses', year: 'anos' };

export function ruleLabel(series: Pick<SeriesView, 'kind' | 'frequency' | 'interval' | 'start_date' | 'end_date' | 'count' | 'ended_on'>): string {
  if (series.kind === 'installments') return `Em ${series.count ?? 0} datas`;
  const frequency = series.frequency ?? 'month';
  const interval = series.interval ?? 1;
  const day = Number(series.start_date.slice(8, 10));
  const parts = [interval === 1 ? EVERY_ONE[frequency] : `A cada ${interval} ${EVERY_MANY[frequency]}`];
  if (frequency === 'month') parts[0] += `, dia ${day}`;
  if (frequency === 'year') parts[0] += `, em ${formatDate(series.start_date).slice(0, 5)}`;
  if (series.ended_on) parts.push(`encerrado em ${formatDate(series.ended_on)}`);
  else if (series.end_date) parts.push(`até ${formatDate(series.end_date)}`);
  else if (series.count) parts.push(`${series.count} vezes`);
  return parts.join(' · ');
}

export function savedVerb(schedule: SchedulePayload | undefined): string {
  if (!schedule) return 'Lançamento salvo';
  if (schedule.kind === 'installments') return `Em ${schedule.installments.length} datas`;
  return 'Recorrente salvo';
}

export interface ReviewRow<T extends EntryGroupView> {
  key: string;
  entries: T[];
}

export function groupInstallmentPlans<T extends EntryGroupView>(entries: T[]): ReviewRow<T>[] {
  const planSizes = new Map<string, number>();
  for (const entry of entries) {
    if (entry.series?.kind === 'installments') planSizes.set(entry.series.id, (planSizes.get(entry.series.id) ?? 0) + 1);
  }
  const rows: ReviewRow<T>[] = [];
  const plans = new Map<string, ReviewRow<T>>();
  for (const entry of entries) {
    const planId = entry.series?.kind === 'installments' && (planSizes.get(entry.series.id) ?? 0) > 1 ? entry.series.id : null;
    if (!planId) {
      rows.push({ key: entry.entry_group_id, entries: [entry] });
      continue;
    }
    const existing = plans.get(planId);
    if (existing) {
      existing.entries.push(entry);
      continue;
    }
    const row = { key: `plan-${planId}`, entries: [entry] };
    plans.set(planId, row);
    rows.push(row);
  }
  plans.forEach((row) => row.entries.sort((a, b) => (a.series?.index ?? 0) - (b.series?.index ?? 0)));
  return rows;
}

export function planVersion(entries: Pick<EntryGroupView, 'updated_at'>[]): string {
  return entries.reduce((latest, entry) => (entry.updated_at > latest ? entry.updated_at : latest), entries[0]?.updated_at ?? '');
}

export function planTotalCents(entries: Pick<EntryGroupView, 'total'>[]): number {
  return entries.reduce((total, entry) => total + (toCents(entry.total) ?? 0), 0);
}
