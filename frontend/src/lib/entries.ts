import type { EntryType } from './format';
import type { Role } from './identity';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface LedgerEntryView {
  id: string;
  business_id: string;
  category_id: string;
  category_name: string | null;
  description: string;
  amount: string;
  entry_type: EntryType;
  payment_method: string;
  competence_date: string;
  payment_date: string | null;
  approval_status: ApprovalStatus;
  created_by_user_id: string;
  created_at: string;
  updated_at: string;
}

export interface PendingEntryView extends LedgerEntryView {
  possible_duplicates: number;
}

export interface EntryPayload {
  category_id: string;
  description: string;
  amount: number;
  entry_type: EntryType;
  payment_method: string;
  competence_date: string;
  payment_date: string | null;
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

export function canChangeEntry(role: Role, entry: Pick<LedgerEntryView, 'approval_status'>): boolean {
  return role === 'owner' || entry.approval_status === 'pending';
}
