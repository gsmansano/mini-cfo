import { toCents } from './entry_group';
import type { ItemFact, MetricFacts } from './metric_engine';
import type { Period } from './periods';

export type FeeMode = 'off' | 'simple' | 'full';

export const CARD_METHODS = { debit: 'Cartão de débito', credit: 'Cartão de crédito' } as const;

export type CardKind = keyof typeof CARD_METHODS;

export const MAX_CARD_INSTALLMENTS = 12;
export const MAX_FEE_RATE = 30;
export const COPIED_TABLE_NAME = 'Padrão';

export type CreditRate = { installments: number; rate: number; is_estimate: boolean };

export type FeeTable = {
  id: string;
  kind: 'simple' | 'full';
  debit_rate: number;
  credit_rates: CreditRate[];
};

export type FeeConfig = {
  mode: Exclude<FeeMode, 'off'>;
  defaultTableId: string | null;
  tables: FeeTable[];
};

export type CardChoice = {
  payment_method: string;
  amount: number;
  card_installments?: number | null;
  card_fee_table_id?: string | null;
  saved_card_id?: string | null;
};

export type StoredCardFee = {
  payment_method: string;
  card_installments: number | null;
  card_fee_table_id: string | null;
  card_fee_rate: number | null;
  card_fee_amount: number | null;
  card_fee_estimated: boolean;
};

export type CardFee = {
  card_installments: number | null;
  card_fee_table_id: string | null;
  card_fee_rate: number | null;
  card_fee_cents: number | null;
  card_fee_estimated: boolean;
};

export const NO_FEE: CardFee = {
  card_installments: null,
  card_fee_table_id: null,
  card_fee_rate: null,
  card_fee_cents: null,
  card_fee_estimated: false,
};

const sameId = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.toLowerCase() === b.toLowerCase();

export function cardKind(method: string): CardKind | null {
  if (method === CARD_METHODS.debit) return 'debit';
  if (method === CARD_METHODS.credit) return 'credit';
  return null;
}

export function roundRate(rate: number): number {
  return Math.round(rate * 1000) / 1000;
}

export function interpolateCreditRates(first: number, last: number): CreditRate[] {
  return Array.from({ length: MAX_CARD_INSTALLMENTS }, (_, index) => {
    const installments = index + 1;
    if (installments === 1) return { installments, rate: first, is_estimate: false };
    if (installments === MAX_CARD_INSTALLMENTS) return { installments, rate: last, is_estimate: false };
    const rate = roundRate(first + ((last - first) * index) / (MAX_CARD_INSTALLMENTS - 1));
    return { installments, rate, is_estimate: true };
  });
}

export function typedCreditRates(rates: number[]): CreditRate[] {
  return rates.map((rate, index) => ({ installments: index + 1, rate, is_estimate: false }));
}

export function feeCents(amountCents: number, rate: number): number {
  return Math.round((amountCents * Math.round(rate * 1000)) / 100000);
}

export type PaymentCardProblem =
  | 'not_a_card'
  | 'installments_need_credit'
  | 'fee_on_expense'
  | 'card_on_income'
  | 'card_not_found'
  | 'card_method_mismatch';

export function paymentCardProblem(
  entryType: 'inflow' | 'outflow',
  line: CardChoice,
  savedCards: Map<string, CardKind>
): PaymentCardProblem | null {
  const kind = cardKind(line.payment_method);
  const hasFeeChoice = line.card_installments != null || line.card_fee_table_id != null;
  if (entryType === 'outflow' && hasFeeChoice) return 'fee_on_expense';
  if (entryType === 'inflow' && line.saved_card_id) return 'card_on_income';
  if (hasFeeChoice && !kind) return 'not_a_card';
  if (line.card_installments != null && kind !== 'credit') return 'installments_need_credit';
  if (line.saved_card_id) {
    const savedKind = savedCards.get(line.saved_card_id.toLowerCase());
    if (!savedKind) return 'card_not_found';
    if (savedKind !== kind) return 'card_method_mismatch';
  }
  return null;
}

function pickTable(config: FeeConfig, requested: string | null | undefined, fallbackToDefault: boolean): FeeTable | null {
  if (config.mode === 'simple') {
    return config.tables.find((table) => table.kind === 'simple') ?? null;
  }
  const full = config.tables.filter((table) => table.kind === 'full');
  const byId = (id: string | null | undefined) => full.find((table) => sameId(table.id, id)) ?? null;
  if (requested) {
    const table = byId(requested);
    if (table || !fallbackToDefault) return table;
  }
  return byId(config.defaultTableId) ?? full[0] ?? null;
}

export type FeeResolution = { ok: true; fees: CardFee[] } | { ok: false; reason: 'table_not_found' | 'rate_missing' };

export function resolveCardFees(
  lines: CardChoice[],
  config: FeeConfig | null,
  previous: StoredCardFee[] = [],
  options: { fallbackToDefault?: boolean } = {}
): FeeResolution {
  const unused = previous.filter((line) => line.card_fee_rate !== null);
  const fees: CardFee[] = [];
  for (const line of lines) {
    const kind = cardKind(line.payment_method);
    if (!kind) {
      fees.push(NO_FEE);
      continue;
    }
    const installments = kind === 'credit' ? line.card_installments ?? 1 : null;
    const cents = toCents(line.amount);
    const match = unused.findIndex(
      (stored) =>
        stored.payment_method === line.payment_method &&
        stored.card_installments === installments &&
        (line.card_fee_table_id == null || sameId(stored.card_fee_table_id, line.card_fee_table_id))
    );
    if (match >= 0) {
      const [stored] = unused.splice(match, 1);
      const rate = stored.card_fee_rate as number;
      fees.push({
        card_installments: installments,
        card_fee_table_id: stored.card_fee_table_id,
        card_fee_rate: rate,
        card_fee_cents: feeCents(cents, rate),
        card_fee_estimated: stored.card_fee_estimated,
      });
      continue;
    }
    if (!config) {
      fees.push(NO_FEE);
      continue;
    }
    const table = pickTable(config, line.card_fee_table_id, options.fallbackToDefault ?? false);
    if (!table) return { ok: false, reason: 'table_not_found' };
    const rate =
      kind === 'debit'
        ? { rate: table.debit_rate, is_estimate: false }
        : table.credit_rates.find((credit) => credit.installments === installments);
    if (!rate) return { ok: false, reason: 'rate_missing' };
    fees.push({
      card_installments: installments,
      card_fee_table_id: table.id,
      card_fee_rate: rate.rate,
      card_fee_cents: feeCents(cents, rate.rate),
      card_fee_estimated: rate.is_estimate,
    });
  }
  return { ok: true, fees };
}

export function totalFeeCents(fees: { card_fee_cents: number | null }[]): number {
  return fees.reduce((total, fee) => total + (fee.card_fee_cents ?? 0), 0);
}

export function storedFeeCents(lines: { card_fee_amount: number | null }[]): number {
  return lines.reduce((total, line) => total + (line.card_fee_amount === null ? 0 : toCents(line.card_fee_amount)), 0);
}

export function feeModeOn(mode: FeeMode | null | undefined): mode is Exclude<FeeMode, 'off'> {
  return mode === 'simple' || mode === 'full';
}

type FeeFields = { card_fee_rate?: unknown; card_fee_amount?: unknown; card_fee_estimated?: unknown };

export function withoutFeeAmounts<G extends { payments: FeeFields[] }>(group: G): G {
  return {
    ...group,
    payments: group.payments.map(({ card_fee_rate, card_fee_amount, card_fee_estimated, ...payment }) => payment),
  };
}

export function splitCents(total: number, weights: number[]): number[] {
  const sum = weights.reduce((acc, weight) => acc + weight, 0);
  if (sum <= 0) return weights.map(() => 0);
  const exact = weights.map((weight) => (total * weight) / sum);
  const shares = exact.map(Math.floor);
  let left = total - shares.reduce((acc, share) => acc + share, 0);
  const order = exact
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const { index } of order) {
    if (left <= 0) break;
    shares[index] += 1;
    left -= 1;
  }
  return shares;
}

export type GroupCardFee = { entryGroupId: string; cents: number; estimated: boolean };

export function applyCardFees(facts: MetricFacts, fees: GroupCardFee[]): MetricFacts {
  const byGroup = new Map(fees.filter((fee) => fee.cents > 0).map((fee) => [fee.entryGroupId, fee]));
  if (byGroup.size === 0) return facts;
  const itemsByGroup = new Map<string, ItemFact[]>();
  for (const item of facts.items) {
    if (item.entryType !== 'inflow' || !byGroup.has(item.entryGroupId)) continue;
    itemsByGroup.set(item.entryGroupId, [...(itemsByGroup.get(item.entryGroupId) ?? []), item]);
  }
  const feeFacts: ItemFact[] = [];
  for (const [groupId, items] of itemsByGroup) {
    const fee = byGroup.get(groupId)!;
    const shares = splitCents(fee.cents, items.map((item) => item.amountCents));
    items.forEach((item, index) => {
      if (shares[index] > 0) {
        feeFacts.push({ ...item, amountCents: -shares[index], cardFee: true, cardFeeEstimated: fee.estimated });
      }
    });
  }
  return {
    items: [...facts.items, ...feeFacts],
    payments: facts.payments.map((payment) =>
      payment.entryType === 'inflow' && payment.feeCents ? { ...payment, amountCents: payment.amountCents - payment.feeCents } : payment
    ),
  };
}

export type CardFeeSummary = { total: number; estimated: boolean };

export function summarizeCardFees(facts: MetricFacts, period: Period): CardFeeSummary {
  const paid = facts.items.filter(
    (item) => item.cardFee && item.paid && item.date >= period.from && item.date <= period.to
  );
  return {
    total: paid.reduce((total, item) => total - item.amountCents, 0),
    estimated: paid.some((item) => item.cardFeeEstimated),
  };
}

export function feesTurnedOnWithin(days: string[], period: Period): string | null {
  const inside = days.filter((day) => day > period.from && day <= period.to).sort();
  return inside.length > 0 ? inside[inside.length - 1] : null;
}
