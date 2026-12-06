import { fetchUsableCardKinds } from '../db/saved_cards';
import { isOwner } from '../core/finance/permissions';
import { feeModeAt, fetchFeeConfig, pricedPayments, type PlannedPayment } from '../db/card_fees';
import type { EntryType, GroupPaymentInput } from '../db/entry_groups';
import {
  feeModeOn,
  paymentCardProblem,
  resolveCardFees,
  totalFeeCents,
  withoutFeeAmounts,
  type StoredCardFee,
} from '../core/finance/card_fees';
import { createError } from '../utils/errors';
import type { Failure } from './entry_checks';

export type PaymentLine = {
  payment_method: string;
  amount: number;
  card_installments?: number | null;
  card_fee_table_id?: string | null;
  saved_card_id?: string | null;
};


export async function checkPaymentCards(
  businessId: string,
  entryType: EntryType,
  payments: PaymentLine[],
  keptCardIds: (string | null)[] = []
): Promise<Failure | null> {
  const wanted = [...new Set(payments.flatMap((line) => (line.saved_card_id ? [line.saved_card_id.toLowerCase()] : [])))];
  const kept = keptCardIds.flatMap((id) => (id ? [id.toLowerCase()] : []));
  const kinds = await fetchUsableCardKinds(businessId, wanted, kept);
  for (const [index, line] of payments.entries()) {
    const reason = paymentCardProblem(entryType, line, kinds);
    if (reason) {
      return {
        status: 400,
        body: createError('VALIDATION_ERROR', 'Invalid card choice on a payment', { field: 'payments', index, reason }),
      };
    }
  }
  return null;
}

export function plannedPayments(payments: PaymentLine[]): PlannedPayment[] {
  return payments.map((payment) => ({
    paymentMethod: payment.payment_method,
    amount: payment.amount.toFixed(2),
    cardInstallments: payment.card_installments ?? null,
    cardFeeTableId: payment.card_fee_table_id ?? null,
    savedCardId: payment.saved_card_id ?? null,
  }));
}

export type PricedEntry = { ok: true; payments: GroupPaymentInput[]; feeCents: number } | { ok: false; failure: Failure };

export async function priceEntryPayments(
  businessId: string,
  entryType: EntryType,
  payments: PaymentLine[],
  previous: { createdAt: Date; lines: StoredCardFee[] } | null = null
): Promise<PricedEntry> {
  const planned = plannedPayments(payments);
  if (entryType === 'outflow') {
    return { ok: true, payments: pricedPayments(planned, []), feeCents: 0 };
  }
  let config = await fetchFeeConfig(businessId);
  if (config && previous && !feeModeOn(await feeModeAt(previous.createdAt))) {
    config = null;
  }
  const resolution = resolveCardFees(payments, config, previous?.lines ?? []);
  if (!resolution.ok) {
    return {
      ok: false,
      failure: {
        status: 400,
        body: createError('VALIDATION_ERROR', 'Card fee table not found', {
          field: 'payments',
          reason: resolution.reason,
        }),
      },
    };
  }
  return { ok: true, payments: pricedPayments(planned, resolution.fees), feeCents: totalFeeCents(resolution.fees) };
}

export function forRole<G extends { payments: object[] }>(role: string, group: G): G {
  return isOwner(role) ? group : withoutFeeAmounts(group);
}
