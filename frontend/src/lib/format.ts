export type EntryType = 'inflow' | 'outflow';

export const FIRST_YEAR = 2000;
export const LAST_YEAR = 2099;
export const MIN_DATE = `${FIRST_YEAR}-01-01`;
export const MAX_DATE = `${LAST_YEAR}-12-31`;

const MAX_INTEGER_DIGITS = 13;

const currency = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function toCents(amount: number | string): number | null {
  if (typeof amount === 'number') {
    return Number.isFinite(amount) ? Math.round(amount * 100) : null;
  }
  const match = /^(-)?(\d+)(?:\.(\d{1,}))?$/.exec(amount.trim());
  if (!match) return null;
  const [, minus, whole, fraction = ''] = match;
  const padded = (fraction + '00').slice(0, 2);
  const roundUp = fraction.length > 2 && Number(fraction[2]) >= 5 ? 1 : 0;
  const cents = Number(whole) * 100 + Number(padded) + roundUp;
  return minus ? -cents : cents;
}

export function centsToAmount(cents: number): number {
  return Math.round(cents) / 100;
}

export function formatCents(cents: number): string {
  return currency.format(cents / 100).replace(/\u00a0/g, ' ');
}

const plainDecimal = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatCentsInput(cents: number): string {
  return plainDecimal.format(cents / 100);
}

export function formatMoney(amount: number | string): string {
  const cents = toCents(amount);
  return cents === null ? '—' : formatCents(cents);
}

export function formatSignedMoney(amount: number | string, entryType: EntryType): string {
  const cents = toCents(amount);
  if (cents === null) return '—';
  const sign = entryType === 'inflow' ? '+' : '-';
  return `${sign}${formatCents(Math.abs(cents))}`;
}

export function parseMoneyInput(input: string): number | null {
  const cleaned = input.replace(/R\$/gi, '').replace(/[\s\u00a0]/g, '');
  if (!cleaned || /[^\d.,]/.test(cleaned)) return null;

  let whole: string;
  let fraction = '';

  const commaIndex = cleaned.lastIndexOf(',');
  if (commaIndex !== -1) {
    whole = cleaned.slice(0, commaIndex);
    fraction = cleaned.slice(commaIndex + 1);
    if (!/^\d{0,2}$/.test(fraction)) return null;
    if (/^\d{1,3}(\.\d{3})+$/.test(whole)) whole = whole.replace(/\./g, '');
    else if (!/^\d*$/.test(whole)) return null;
  } else if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    whole = cleaned.replace(/\./g, '');
  } else if (/^\d*\.\d{1,2}$/.test(cleaned)) {
    [whole, fraction] = cleaned.split('.');
  } else if (/^\d+$/.test(cleaned)) {
    whole = cleaned;
  } else {
    return null;
  }

  if (!whole && !fraction) return null;
  const digits = whole.replace(/^0+(?=\d)/, '');
  if (digits.length > MAX_INTEGER_DIGITS) return null;
  return Number(digits || '0') * 100 + Number((fraction + '00').slice(0, 2));
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})/;

export function isValidISODate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function formatDate(value: string): string {
  const match = ISO_DATE.exec(value);
  if (!match) return '—';
  const [, y, m, d] = match;
  return `${d}/${m}/${y}`;
}

export function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const dateTime = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const parts = Object.fromEntries(dateTime.formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.day}/${parts.month}/${parts.year} às ${parts.hour}:${parts.minute}`;
}
