import { ApiError } from './api';
import { STALE_MESSAGE, isStale } from './categories';
import { describeError } from './errors';

export type FeeMode = 'off' | 'simple' | 'full';
export type CardKind = 'credit' | 'debit';

export const MAX_RATE = 30;
export const INSTALLMENTS = Array.from({ length: 12 }, (_, index) => index + 1);

export interface CreditRate {
  installments: number;
  rate: number;
  is_estimate: boolean;
}

export interface FeeTableView {
  id: string;
  name: string;
  kind: 'simple' | 'full';
  debit_rate: number;
  credit_rates: CreditRate[];
  updated_at: string;
}

export interface OwnerFeeSettings {
  mode: FeeMode;
  default_fee_table_id: string | null;
  updated_at: string | null;
  tables: FeeTableView[];
}

export interface StaffFeeSettings {
  mode: FeeMode;
  default_fee_table_id: string | null;
  tables: { id: string; name: string }[];
}

export interface SavedCard {
  id: string;
  nickname: string;
  bank: string | null;
  brand: string | null;
  kind: CardKind;
  updated_at: string;
  deleted_at: string | null;
}

export interface SavedCardList {
  cards: SavedCard[];
  deleted: SavedCard[];
}

export interface FeeChange {
  id: string;
  subject: 'settings' | 'table' | 'rate';
  table_id: string | null;
  table_name: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown>;
  changed_by_name: string | null;
  changed_at: string;
}

export const MODE_LABELS: Record<FeeMode, string> = {
  off: 'Desligado',
  simple: 'Simples',
  full: 'Completo',
};

export const MODE_HINTS: Record<FeeMode, string> = {
  off: 'Você lança as taxas da maquininha como despesa, como antes.',
  simple: 'Três taxas: débito, crédito à vista e crédito em 12x. O app estima as outras parcelas.',
  full: 'Uma tabela com débito e crédito de 1x a 12x para cada opção da maquininha.',
};

export const CARD_KIND_LABELS: Record<CardKind, string> = {
  credit: 'crédito',
  debit: 'débito',
};

export const TURN_ON_WARNING =
  'Com as taxas ligadas, o app desconta a taxa de cada venda no cartão. Pare de lançar as taxas da maquininha como despesa, senão elas contam duas vezes.';

export const TURN_OFF_TEXT =
  'As vendas já lançadas continuam com as taxas guardadas. As próximas vendas no cartão entram sem taxa, e você volta a lançar as taxas como despesa.';

export const ESTIMATE_WARNING =
  'As taxas de 2x a 11x são estimativas: o app traça uma linha reta entre 1x e 12x. A taxa da sua maquininha pode ser diferente. Para taxas exatas, use o modo completo. No painel, os valores com estimativa aparecem com ≈.';

export function parseRate(input: string): number | null {
  const text = input.trim().replace(/%$/, '').trim();
  if (!/^\d{1,2}([.,]\d{1,3})?$/.test(text)) return null;
  const value = Number(text.replace(',', '.'));
  return value <= MAX_RATE ? value : null;
}

export function rateInput(rate: number): string {
  return rate.toLocaleString('pt-BR', { maximumFractionDigits: 3, useGrouping: false });
}

export function formatRate(rate: number): string {
  return `${rateInput(rate)}%`;
}

export function interpolateRates(first: number, last: number): number[] {
  return INSTALLMENTS.map((installments, index) => {
    if (installments === 1) return first;
    if (installments === 12) return last;
    return Math.round((first + ((last - first) * index) / 11) * 1000) / 1000;
  });
}

export function rateOf(table: Pick<FeeTableView, 'credit_rates'>, installments: number): CreditRate | undefined {
  return table.credit_rates.find((rate) => rate.installments === installments);
}

export function cardLabel(card: Pick<SavedCard, 'nickname' | 'kind'>): string {
  return `${card.nickname} (${CARD_KIND_LABELS[card.kind]})`;
}

const numberOf = (value: unknown): number | null => (typeof value === 'number' ? value : value == null ? null : Number(value));

function rateChange(label: string, before: unknown, after: unknown): string {
  const from = numberOf(before);
  const to = numberOf(after);
  return `${label}: ${from === null ? '—' : formatRate(from)} → ${to === null ? '—' : formatRate(to)}`;
}

export function describeFeeChange(change: FeeChange): string | null {
  const before = change.old_values;
  const after = change.new_values;
  const name = change.table_name ?? String(after.name ?? 'Tabela');
  if (change.subject === 'settings') {
    const mode = after.mode as FeeMode;
    if (!before) return `Taxas ligadas no modo ${MODE_LABELS[mode]}`;
    if (before.mode !== mode) return `Modo: ${MODE_LABELS[before.mode as FeeMode]} → ${MODE_LABELS[mode]}`;
    return 'Tabela padrão trocada';
  }
  if (change.subject === 'table') {
    if (!before) return `Tabela criada: ${name}`;
    if (after.deleted_at && !before.deleted_at) return `Tabela excluída: ${name}`;
    if (before.name !== after.name) return `Tabela renomeada: ${String(before.name)} → ${String(after.name)}`;
    if (numberOf(before.debit_rate) !== numberOf(after.debit_rate)) {
      return `${name} · ${rateChange('Débito', before.debit_rate, after.debit_rate)}`;
    }
    return null;
  }
  if (!before) return null;
  if (numberOf(before.rate) === numberOf(after.rate)) return null;
  return `${name} · ${rateChange(`Crédito ${String(after.installments)}x`, before.rate, after.rate)}`;
}

function reasonOf(error: ApiError): string | undefined {
  return typeof error.details === 'object' && error.details !== null
    ? (error.details as { reason?: string }).reason
    : undefined;
}

export function cardErrorMessage(error: unknown, subject: 'table' | 'card' = 'table'): string {
  if (!(error instanceof ApiError)) return describeError(error);
  switch (reasonOf(error)) {
    case 'name_taken':
      return subject === 'card' ? 'Já existe um cartão com esse apelido.' : 'Já existe uma tabela com esse nome.';
    case 'no_rates':
      return 'Informe as taxas antes de ligar este modo.';
    case 'last_table':
      return 'Esta é a única tabela. Crie outra ou desligue as taxas antes de excluir.';
    case 'table_not_found':
      return 'Essa tabela não está mais disponível. A lista foi atualizada.';
  }
  if (isStale(error)) return STALE_MESSAGE;
  return describeError(error);
}

export function isNameTaken(error: unknown): boolean {
  return error instanceof ApiError && reasonOf(error) === 'name_taken';
}
