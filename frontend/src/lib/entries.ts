import type { EntryType } from './format';
import { formatDate, formatMoney } from './format';
import type { Role } from './identity';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type ExpenseType = 'fixed' | 'variable' | 'exceptional';

export const EXPENSE_TYPES: readonly ExpenseType[] = ['fixed', 'variable', 'exceptional'];

export const EXPENSE_TYPE_LABELS: Record<ExpenseType, string> = {
  fixed: 'Fixa',
  variable: 'Variável',
  exceptional: 'Excepcional',
};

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
}

export type SeriesKind = 'recurring' | 'installments';

export interface EntrySeriesTag {
  id: string;
  kind: SeriesKind;
  index: number;
  count: number | null;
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
}

export type Frequency = 'day' | 'week' | 'month' | 'year';

export type SchedulePayload =
  | { kind: 'recurring'; frequency: Frequency; interval: number; end_date?: string; count?: number }
  | { kind: 'installments'; installments: { date: string; amount: number }[] };

export interface EntryPayload {
  description: string;
  entry_type: EntryType;
  competence_date: string;
  payment_date: string | null;
  items: EntryItemPayload[];
  payments: EntryPaymentPayload[];
  schedule?: SchedulePayload;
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

export const STATUS_LABELS: Record<ApprovalStatus, string> = {
  pending: 'Aguardando',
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

export function paymentsLabel(group: Pick<EntryGroupView, 'payments'>): string {
  if (group.payments.length === 1) return group.payments[0].payment_method;
  return group.payments.map((payment) => `${payment.payment_method} ${formatMoney(payment.amount)}`).join(' + ');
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
