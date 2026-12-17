export type GroupItem = { amount: number };
export type GroupPayment = {
  payment_method: string;
  amount: number;
  card_installments?: number | null;
  card_fee_table_id?: string | null;
  saved_card_id?: string | null;
};

export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

export function sumCents(lines: { amount: number }[]): number {
  return lines.reduce((total, line) => total + toCents(line.amount), 0);
}

export function paymentsMatchItems(items: GroupItem[], payments: GroupPayment[]): boolean {
  return items.length > 0 && payments.length > 0 && sumCents(items) === sumCents(payments);
}

export const BILL_ONLY_METHOD = 'Boleto';

export function paidAsBill(paymentDate: string | null | undefined, payments: { payment_method: string }[]): boolean {
  const bill = BILL_ONLY_METHOD.toLowerCase();
  return paymentDate != null && payments.some((line) => line.payment_method.trim().toLowerCase() === bill);
}

export function itemPaymentMethod(payments: GroupPayment[]): string | null {
  return payments.length === 1 ? payments[0].payment_method : null;
}

export function centsToDecimal(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const absolute = Math.abs(cents);
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, '0')}`;
}

export function samePayments(a: GroupPayment[], b: GroupPayment[]): boolean {
  const key = (lines: GroupPayment[]) =>
    lines
      .map((line) =>
        [
          line.payment_method,
          toCents(line.amount),
          line.card_installments ?? '',
          line.card_fee_table_id?.toLowerCase() ?? '',
          line.saved_card_id?.toLowerCase() ?? '',
        ].join('\u0000')
      )
      .sort()
      .join('\u0001');
  return a.length === b.length && key(a) === key(b);
}

export type ExpenseType = 'fixed' | 'variable' | 'exceptional';

export type TypedItem = { category_id: string; expense_type?: ExpenseType };

export function resolveExpenseTypes(
  entryType: 'inflow' | 'outflow',
  items: TypedItem[],
  categoryTypes: Map<string, ExpenseType | null>
): (ExpenseType | null)[] | null {
  if (entryType === 'inflow') {
    return items.some((item) => item.expense_type !== undefined) ? null : items.map(() => null);
  }
  const types = items.map((item) => item.expense_type ?? categoryTypes.get(item.category_id.toLowerCase()) ?? null);
  return types.every((type) => type !== null) ? types : null;
}
