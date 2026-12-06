import { z } from 'zod';

export const CALENDAR_MAX_SPAN_DAYS = 366;

const DAY_MS = 24 * 60 * 60 * 1000;

const spanDays = (from: string, to: string) =>
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS;

export const calendarTotalsQuerySchema = z
  .strictObject({
    from: z.iso.date(),
    to: z.iso.date(),
    by: z.enum(['day', 'month']).default('day'),
  })
  .refine((query) => query.from <= query.to, { message: 'from must not be after to', path: ['to'] })
  .refine((query) => spanDays(query.from, query.to) <= CALENDAR_MAX_SPAN_DAYS, {
    message: `The range may span at most ${CALENDAR_MAX_SPAN_DAYS} days`,
    path: ['to'],
  });

export type CalendarTotalsQuery = z.infer<typeof calendarTotalsQuerySchema>;
