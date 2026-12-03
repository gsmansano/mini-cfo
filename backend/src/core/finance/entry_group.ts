export type GroupItem = { amount: number };
export type GroupPayment = { payment_method: string; amount: number };

export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

export function sumCents(lines: { amount: number }[]): number {
  return lines.reduce((total, line) => total + toCents(line.amount), 0);
}

export function paymentsMatchItems(items: GroupItem[], payments: GroupPayment[]): boolean {
  return items.length > 0 && payments.length > 0 && sumCents(items) === sumCents(payments);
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
      .map((line) => `${line.payment_method}\u0000${toCents(line.amount)}`)
      .sort()
      .join('\u0001');
  return a.length === b.length && key(a) === key(b);
}
