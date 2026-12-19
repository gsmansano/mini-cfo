import { ApiError } from './api';
import { BILL_PAID_MESSAGE } from './entries';
import { PERSONAL_MIXED_MESSAGE } from './entryForm';
import { describeError } from './errors';
import { formatMoney } from './format';

type FeeChangeDetails = { reason?: string; old_fee?: string; new_fee?: string; count?: number };

export type FeeChange = { oldFee: string; newFee: string; count?: number };

function detailsOf(error: ApiError): FeeChangeDetails {
  return typeof error.details === 'object' && error.details !== null ? (error.details as FeeChangeDetails) : {};
}

export function feeChangeOf(error: unknown): FeeChange | null {
  if (!(error instanceof ApiError) || error.code !== 'CONFLICT') return null;
  const details = detailsOf(error);
  if (details.reason !== 'fee_change') return null;
  return {
    oldFee: details.old_fee ?? '0.00',
    newFee: details.new_fee ?? '0.00',
    ...(typeof details.count === 'number' ? { count: details.count } : {}),
  };
}

export function isStaleEntry(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (feeChangeOf(error)) return false;
  return error.code === 'CONFLICT' || error.code === 'NOT_FOUND';
}

export function feeChangeMessage(change: FeeChange): string {
  return `A taxa do cartão vai mudar de ${formatMoney(change.oldFee)} para ${formatMoney(change.newFee)}. Salvar com a nova taxa?`;
}

export function seriesFeeChangeMessage(change: FeeChange): string {
  const count = change.count ?? 1;
  const from = formatMoney(change.oldFee);
  const to = formatMoney(change.newFee);
  if (count === 1) return `A taxa do cartão da próxima venda em aberto vai mudar de ${from} para ${to}. Salvar com a nova taxa?`;
  return `As taxas do cartão das próximas ${count} vendas em aberto vão mudar de ${from} para ${to} no total. Salvar com as novas taxas?`;
}

export type EntryFormError =
  | { kind: 'form'; message: string }
  | { kind: 'payments'; message: string }
  | { kind: 'fee_change'; change: FeeChange };

export function entryFormErrorOf(error: unknown): EntryFormError {
  if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') {
    const details = (typeof error.details === 'object' && error.details !== null ? error.details : {}) as {
      field?: string;
      reason?: string;
    };
    if (details.reason === 'personal_mixed') {
      return { kind: 'form', message: PERSONAL_MIXED_MESSAGE };
    }
    if (details.field === 'items' || details.field === 'entry_type') {
      return { kind: 'form', message: 'Uma das categorias não está mais disponível. Escolha outra.' };
    }
    if (details.field === 'schedule') {
      return { kind: 'form', message: 'Confira as datas ou a repetição e tente de novo.' };
    }
    if (details.field === 'payments') {
      return {
        kind: 'payments',
        message: details.reason === 'boleto_paid'
          ? BILL_PAID_MESSAGE
          : details.reason
          ? 'Um cartão ou uma tabela da maquininha não está mais disponível. Escolha de novo.'
          : 'Os pagamentos precisam somar o total dos itens.',
      };
    }
  }
  const change = feeChangeOf(error);
  if (change) return { kind: 'fee_change', change };
  return { kind: 'form', message: describeError(error) };
}
