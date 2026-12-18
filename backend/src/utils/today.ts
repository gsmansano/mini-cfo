const DEFAULT_TIME_ZONE = 'America/Sao_Paulo';

export function appTimeZone(): string {
  return process.env.APP_TIME_ZONE || DEFAULT_TIME_ZONE;
}

export function serverToday(now: Date = new Date(), timeZone: string = appTimeZone()): string {
  return businessDate(now, timeZone);
}

export function businessDate(when: Date, timeZone: string = appTimeZone()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(when);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
