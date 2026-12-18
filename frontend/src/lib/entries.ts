import type { EntryType } from './format';
import { formatCents, formatDate, formatMoney, toCents } from './format';
import type { Role } from './identity';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type ExpenseType = 'fixed' | 'variable' | 'exceptional';

export const EXPENSE_TYPES: readonly ExpenseType[] = ['fixed', 'variable', 'exceptional'];

export const EXPENSE_TYPE_LABELS: Record<ExpenseType, string> = {
  fixed: 'Fixa',
  variable: 'Variável',
  exceptional: 'Fora do comum',
};

export const EXPENSE_TYPE_HINT =
  'Fixa: para manter o negócio aberto, mesmo sem clientes (aluguel, luz, internet). Variável: cresce com o movimento. Fora do comum: não se repete, como um conserto.';

export interface EntryItemView {
  id: string;
  category_id: string;
  category_name: string | null;
  amount: string;
  expense_type: ExpenseType | null;
}

export interface EntryPaymentView {
  id: string;
  payment_method: string;
  amount: string;
  card_installments?: number | null;
  card_fee_table_id?: string | null;
  card_fee_table_name?: string | null;
  card_fee_rate?: string | null;
  card_fee_amount?: string | null;
  card_fee_estimated?: boolean;
  saved_card_id?: string | null;
  saved_card_nickname?: string | null;
}

export type SeriesKind = 'recurring' | 'installments';

export interface EntrySeriesTag {
  id: string;
  kind: SeriesKind;
  index: number;
  count: number | null;
  amount_varies?: boolean;
}

export interface EntryGroupView {
  entry_group_id: string;
  business_id: string;
  description: string;
  entry_type: EntryType;
  competence_date: string;
  payment_date: string | null;
  approval_status: ApprovalStatus;
  total: string;
  items: EntryItemView[];
  payments: EntryPaymentView[];
  series?: EntrySeriesTag | null;
  created_by_user_id: string;
  created_at: string;
  updated_at: string;
}

export interface PendingEntryGroupView extends EntryGroupView {
  possible_duplicates: number;
}

export interface EntryItemPayload {
  id?: string;
  category_id: string;
  amount: number;
  expense_type?: ExpenseType;
}

export interface EntryPaymentPayload {
  payment_method: string;
  amount: number;
  card_installments?: number;
  card_fee_table_id?: string;
  saved_card_id?: string;
}

export type Frequency = 'day' | 'week' | 'month' | 'year';

export type SchedulePayload =
  | { kind: 'recurring'; frequency: Frequency; interval: number; end_date?: string; count?: number; amount_varies?: boolean }
  | { kind: 'installments'; installments: { date: string; amount: number }[] };

export interface EntryPayload {
  description: string;
  entry_type: EntryType;
  competence_date: string;
  payment_date: string | null;
  items: EntryItemPayload[];
  payments: EntryPaymentPayload[];
  schedule?: SchedulePayload;
  confirm_fee_change?: boolean;
}

export const PAYMENT_METHODS = [
  'Pix',
  'Dinheiro',
  'Cartão de débito',
  'Cartão de crédito',
  'Boleto',
  'Transferência',
] as const;

export const DEFAULT_PAYMENT_METHOD = PAYMENT_METHODS[0];

export const BILL_ONLY_METHOD = 'Boleto';

export const BILL_PAID_MESSAGE = 'Boleto é como a conta chega. Já pagou? Escolha como (Pix, dinheiro...). Ainda não? Deixe em aberto.';

export const DEBIT_METHOD = 'Cartão de débito';
export const CREDIT_METHOD = 'Cartão de crédito';

export function cardKindOf(method: string): 'credit' | 'debit' | null {
  if (method === CREDIT_METHOD) return 'credit';
  if (method === DEBIT_METHOD) return 'debit';
  return null;
}

export const STATUS_LABELS: Record<ApprovalStatus, string> = {
  pending: 'Esperando aprovação',
  approved: 'Aprovado',
  rejected: 'Recusado',
};

export const ENTRY_TYPE_LABELS: Record<EntryType, string> = {
  inflow: 'Entrada',
  outflow: 'Saída',
};

export function canChangeEntry(role: Role, entry: Pick<EntryGroupView, 'approval_status'>): boolean {
  return role === 'owner' || entry.approval_status === 'pending';
}

export function itemsLabel(group: Pick<EntryGroupView, 'items'>): string {
  if (group.items.length === 1) return group.items[0].category_name ?? '';
  return group.items
    .map((item) => `${item.category_name ?? 'Sem categoria'} ${formatMoney(item.amount)}`)
    .join(' + ');
}

export function paymentName(payment: EntryPaymentView): string {
  const kind = cardKindOf(payment.payment_method);
  if (payment.saved_card_nickname) {
    return `${payment.saved_card_nickname} (${kind === 'debit' ? 'débito' : 'crédito'})`;
  }
  if (kind === 'credit' && payment.card_installments && payment.card_installments > 1) {
    return `${payment.payment_method} ${payment.card_installments}x`;
  }
  return payment.payment_method;
}

export function cardFeeLabel(group: Pick<EntryGroupView, 'payments'>): string | null {
  const withFee = group.payments.filter((payment) => payment.card_fee_amount != null);
  if (withFee.length === 0) return null;
  const cents = withFee.reduce((total, payment) => total + (toCents(payment.card_fee_amount as string) ?? 0), 0);
  const estimated = withFee.some((payment) => payment.card_fee_estimated);
  return `taxa do cartão ${estimated ? '≈ ' : ''}${formatCents(cents)}`;
}

export function paymentsLabel(group: Pick<EntryGroupView, 'payments'>): string {
  const names =
    group.payments.length === 1
      ? paymentName(group.payments[0])
      : group.payments.map((payment) => `${paymentName(payment)} ${formatMoney(payment.amount)}`).join(' + ');
  const fee = cardFeeLabel(group);
  return fee ? `${names} · ${fee}` : names;
}

export type OpenState = { label: string; overdue: boolean };

export function openState(
  entry: Pick<EntryGroupView, 'payment_date' | 'approval_status' | 'entry_type' | 'competence_date'>,
  today: string,
): OpenState | null {
  if (entry.payment_date !== null || entry.approval_status === 'rejected') return null;
  const overdue = entry.competence_date.slice(0, 10) < today;
  if (entry.entry_type === 'inflow') return { label: overdue ? 'Atrasado' : 'A receber', overdue };
  return { label: overdue ? 'Vencido' : 'A pagar', overdue };
}

export function markPaidLabel(entryType: EntryType): string {
  return entryType === 'inflow' ? 'Marcar como recebido' : 'Marcar como pago';
}

export function paidOnLabel(entry: Pick<EntryGroupView, 'payment_date' | 'competence_date' | 'entry_type'>): string | null {
  if (!entry.payment_date) return null;
  const paidOn = entry.payment_date.slice(0, 10);
  if (paidOn === entry.competence_date.slice(0, 10)) return null;
  return `${entry.entry_type === 'inflow' ? 'Recebido' : 'Pago'} em ${formatDate(paidOn)}`;
}
