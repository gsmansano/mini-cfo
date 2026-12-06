import type { ApprovalStatus, EntryGroupView } from './entries';
import type { EntryType } from './format';
import { formatDateTime, isValidISODate } from './format';

export interface AuditedEntryView extends EntryGroupView {
  created_by_name: string | null;
  updated_by_user_id: string | null;
  updated_by_name: string | null;
  approved_by_user_id: string | null;
  approved_by_name: string | null;
  approved_at: string | null;
  deleted_at: string | null;
  deleted_by_user_id: string | null;
  deleted_by_name: string | null;
}

export interface LedgerPage {
  items: AuditedEntryView[];
  total: number;
  limit: number;
  offset: number;
}

export interface LedgerFilters {
  q: string;
  from: string;
  to: string;
  categoryId: string;
  entryType: EntryType | '';
  status: ApprovalStatus | '';
}

export const EMPTY_FILTERS: LedgerFilters = { q: '', from: '', to: '', categoryId: '', entryType: '', status: '' };

export const LEDGER_PAGE_SIZE = 20;

export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

export function readPageSize(raw: string | null): number {
  const size = Number(raw);
  return (PAGE_SIZE_OPTIONS as readonly number[]).includes(size) ? size : LEDGER_PAGE_SIZE;
}

export function filterError(filters: LedgerFilters): string | null {
  if (filters.from && !isValidISODate(filters.from)) return 'Data inicial inválida.';
  if (filters.to && !isValidISODate(filters.to)) return 'Data final inválida.';
  if (filters.from && filters.to && filters.from > filters.to) return 'A data inicial vem depois da final.';
  if (filters.q.trim().length > 100) return 'A busca aceita até 100 caracteres.';
  return null;
}

export function hasFilters(filters: LedgerFilters): boolean {
  return Object.values(filters).some((value) => value.trim() !== '');
}

export function activeFilterCount(filters: LedgerFilters): number {
  const range = filters.from || filters.to ? 1 : 0;
  const others = [filters.q, filters.categoryId, filters.entryType, filters.status].filter((value) => value.trim() !== '').length;
  return range + others;
}

export function ledgerQuery(
  filters: LedgerFilters,
  offset: number,
  includeDeleted: boolean,
  openOnly = false,
  pageSize = LEDGER_PAGE_SIZE,
): string {
  const params = new URLSearchParams({ limit: String(pageSize), offset: String(offset) });
  if (openOnly) {
    params.set('payment', 'open');
    params.set('order', 'oldest');
  }
  const q = filters.q.trim();
  if (q) params.set('q', q);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.categoryId) params.set('category_id', filters.categoryId);
  if (filters.entryType) params.set('entry_type', filters.entryType);
  if (filters.status) params.set('status', filters.status);
  if (includeDeleted) params.set('include_deleted', 'true');
  return `/ledgers?${params.toString()}`;
}

export function pageSummary(page: Pick<LedgerPage, 'total' | 'offset'>, shown: number): string {
  if (page.total === 0 || shown === 0) return 'Nenhum lançamento.';
  const first = page.offset + 1;
  const last = page.offset + shown;
  const noun = page.total === 1 ? 'lançamento' : 'lançamentos';
  return `${first}–${last} de ${page.total} ${noun}`;
}

export type AuditEvent = { at: string; text: string };

const UNKNOWN_PERSON = 'pessoa desconhecida';

const sameMoment = (a: string | null, b: string | null) =>
  a !== null && b !== null && new Date(a).getTime() === new Date(b).getTime();

function event(verb: string, name: string | null, at: string): AuditEvent {
  return { at, text: `${verb} por ${name ?? UNKNOWN_PERSON} em ${formatDateTime(at)}` };
}

export function auditTrail(entry: AuditedEntryView): AuditEvent[] {
  const events: AuditEvent[] = [event('Criado', entry.created_by_name, entry.created_at)];
  const reviewed = entry.approval_status !== 'pending' && entry.approved_at && entry.approved_by_user_id;
  if (reviewed) {
    const verb = entry.approval_status === 'rejected' ? 'Recusado' : 'Aprovado';
    events.push(event(verb, entry.approved_by_name, entry.approved_at as string));
  }
  const changedLater =
    entry.updated_by_user_id !== null &&
    !sameMoment(entry.updated_at, entry.created_at) &&
    !sameMoment(entry.updated_at, entry.approved_at) &&
    !sameMoment(entry.updated_at, entry.deleted_at);
  if (changedLater) {
    events.push(event('Alterado', entry.updated_by_name, entry.updated_at));
  }
  if (entry.deleted_at) {
    events.push(event('Excluído', entry.deleted_by_name, entry.deleted_at));
  }
  return events.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}
