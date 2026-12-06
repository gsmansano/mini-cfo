import { ApiError } from './api';
import { formatMoney } from './format';

type FeeChangeDetails = { reason?: string; old_fee?: string; new_fee?: string };

export type FeeChange = { oldFee: string; newFee: string };

function detailsOf(error: ApiError): FeeChangeDetails {
  return typeof error.details === 'object' && error.details !== null ? (error.details as FeeChangeDetails) : {};
}

export function feeChangeOf(error: unknown): FeeChange | null {
  if (!(error instanceof ApiError) || error.code !== 'CONFLICT') return null;
  const details = detailsOf(error);
  if (details.reason !== 'fee_change') return null;
  return { oldFee: details.old_fee ?? '0.00', newFee: details.new_fee ?? '0.00' };
}

export function isStaleEntry(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (feeChangeOf(error)) return false;
  return error.code === 'CONFLICT' || error.code === 'NOT_FOUND';
}

export function feeChangeMessage(change: FeeChange): string {
  return `A taxa do cartão vai mudar de ${formatMoney(change.oldFee)} para ${formatMoney(change.newFee)}. Salvar com a nova taxa?`;
}
