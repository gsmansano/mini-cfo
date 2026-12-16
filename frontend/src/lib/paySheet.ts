import { BILL_ONLY_METHOD, BILL_PAID_MESSAGE, type EntryGroupView, type EntryPaymentPayload, type EntryPayload, type EntryPaymentView } from './entries';
import { paymentMethodsFor } from './entryForm';
import { centsToAmount, formatCentsInput, isValidISODate, parseMoneyInput, toCents } from './format';
import { isEstimate } from './schedule';

export interface PaySheetState {
  date: string;
  amount: string;
  method: string;
}

export interface PaySheetErrors {
  date?: string;
  amount?: string;
  method?: string;
}

export type PayPlan = { kind: 'date'; paymentDate: string } | { kind: 'edit'; payload: EntryPayload };

export type PayResult = { ok: true; plan: PayPlan } | { ok: false; errors: PaySheetErrors };

type PayableEntry = Pick<
  EntryGroupView,
  'description' | 'entry_type' | 'competence_date' | 'total' | 'items' | 'payments' | 'payment_date' | 'series'
>;

export function canChangeOnPay(entry: Pick<EntryGroupView, 'items' | 'payments'>): boolean {
  return entry.items.length === 1 && entry.payments.length === 1;
}

export function payMethods(entry: Pick<EntryGroupView, 'payments'>): string[] {
  return paymentMethodsFor(entry.payments.map((line) => line.payment_method)).filter((method) => method !== BILL_ONLY_METHOD);
}

export function paySheetStart(entry: PayableEntry, today: string): PaySheetState {
  const method = entry.payments.length === 1 ? entry.payments[0].payment_method : '';
  return {
    date: today,
    amount: isEstimate(entry) ? '' : formatCentsInput(toCents(entry.total) ?? 0),
    method: method === BILL_ONLY_METHOD ? '' : method,
  };
}

function keptPayment(line: EntryPaymentView, cents: number): EntryPaymentPayload {
  return {
    payment_method: line.payment_method,
    amount: centsToAmount(cents),
    ...(line.card_installments ? { card_installments: line.card_installments } : {}),
    ...(line.card_fee_table_id ? { card_fee_table_id: line.card_fee_table_id } : {}),
    ...(line.saved_card_id ? { saved_card_id: line.saved_card_id } : {}),
  };
}

export function estimatePlaceholder(entry: PayableEntry): string | undefined {
  return isEstimate(entry) ? `≈ ${formatCentsInput(toCents(entry.total) ?? 0)}` : undefined;
}

export function planPayment(entry: PayableEntry, state: PaySheetState): PayResult {
  const errors: PaySheetErrors = {};
  if (!isValidISODate(state.date)) errors.date = 'Informe uma data válida.';

  if (!canChangeOnPay(entry)) {
    if (entry.payments.some((line) => line.payment_method === BILL_ONLY_METHOD)) {
      errors.method = `${BILL_PAID_MESSAGE} Use "Editar" para trocar, porque este lançamento tem mais de uma parte.`;
    }
    return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, plan: { kind: 'date', paymentDate: state.date } };
  }

  const cents = parseMoneyInput(state.amount);
  if (cents === null) errors.amount = 'Informe um valor válido, como 150,00.';
  else if (cents <= 0) errors.amount = 'O valor precisa ser maior que zero.';
  if (!payMethods(entry).includes(state.method)) errors.method = 'Escolha como foi pago.';
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const [item] = entry.items;
  const [payment] = entry.payments;
  const sameAmount = cents === toCents(entry.total);
  const sameMethod = state.method === payment.payment_method;
  if (sameAmount && sameMethod) return { ok: true, plan: { kind: 'date', paymentDate: state.date } };

  const amount = centsToAmount(cents as number);
  return {
    ok: true,
    plan: {
      kind: 'edit',
      payload: {
        description: entry.description,
        entry_type: entry.entry_type,
        competence_date: entry.competence_date,
        payment_date: state.date,
        items: [
          {
            id: item.id,
            category_id: item.category_id,
            amount,
            ...(item.expense_type ? { expense_type: item.expense_type } : {}),
          },
        ],
        payments: [sameMethod ? keptPayment(payment, cents as number) : { payment_method: state.method, amount }],
      },
    },
  };
}

export function paidAmountOf(entry: Pick<EntryGroupView, 'total'>, plan: PayPlan): string {
  if (plan.kind === 'date') return entry.total;
  const cents = plan.payload.items.reduce((total, item) => total + (toCents(item.amount) ?? 0), 0);
  return String(centsToAmount(cents));
}

export function paidDateOf(plan: PayPlan): string {
  return plan.kind === 'date' ? plan.paymentDate : (plan.payload.payment_date as string);
}
