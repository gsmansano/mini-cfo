import { z } from 'zod';
import { daysBetween, type PeriodInput } from '../core/finance/periods';

export const METRICS_MAX_SPAN_DAYS = 366;

export const metricsQuerySchema = z
  .strictObject({
    period: z.enum(['this_week', 'this_month', 'this_quarter', 'ytd', 'last_year', 'month', 'year', 'range']).default('this_month'),
    year: z.coerce.number().int().min(2000).max(2099).optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    today: z.iso.date().optional(),
    personal: z.enum(['show', 'hide']).default('show'),
  })
  .superRefine((query, ctx) => {
    const require = (field: 'year' | 'month' | 'from' | 'to') => {
      if (query[field] === undefined) {
        ctx.addIssue({ code: 'custom', message: `${field} is required for period ${query.period}`, path: [field] });
      }
    };
    if (query.period === 'month') {
      require('year');
      require('month');
    }
    if (query.period === 'year') require('year');
    if (query.period === 'range') {
      require('from');
      require('to');
      if (query.from && query.to) {
        if (query.from > query.to) {
          ctx.addIssue({ code: 'custom', message: 'from must not be after to', path: ['to'] });
        } else if (daysBetween(query.from, query.to) > METRICS_MAX_SPAN_DAYS) {
          ctx.addIssue({ code: 'custom', message: `The range may span at most ${METRICS_MAX_SPAN_DAYS} days`, path: ['to'] });
        }
      }
    }
  });

export type MetricsQuery = z.infer<typeof metricsQuerySchema>;

export function toPeriodInput(query: MetricsQuery): PeriodInput {
  switch (query.period) {
    case 'month':
      return { period: 'month', year: query.year!, month: query.month! };
    case 'year':
      return { period: 'year', year: query.year! };
    case 'range':
      return { period: 'range', from: query.from!, to: query.to! };
    default:
      return { period: query.period };
  }
}
