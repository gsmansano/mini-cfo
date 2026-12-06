import { Context, Hono, Next } from 'hono';
import { z } from 'zod';
import {
  fetchSeriesList,
  fetchSeriesSummary,
  lockSeries,
  markSeriesEnded,
  removeOpenOccurrencesAfter,
  rewriteOpenOccurrences,
  updateSeriesTemplate,
  type LockedSeries,
  type SeriesSummary,
  previewOpenOccurrenceFees,
} from '../db/series';
import { canReviewEntries } from '../core/finance/permissions';
import { centsToDecimal, toCents } from '../core/finance/entry_group';
import { validateBody } from '../middleware/validate';
import { createError } from '../utils/errors';
import { serverToday } from '../utils/today';
import { checkCategories, checkTotals, type Failure } from './entry_checks';
import { buildTemplate } from './scheduled_entries';
import { checkPaymentCards, priceEntryPayments } from './card_checks';
import { endSeriesSchema, updateSeriesSchema, type EndSeriesInput, type UpdateSeriesInput } from './series.schema';

export const seriesRoute = new Hono();

type User = { userId: string; role: string; businessId: string };

const ownerOnly = async (c: Context, next: Next) => {
  if (!canReviewEntries(c.get('user').role)) {
    return c.json(createError('FORBIDDEN', 'Only the owner can do this'), 403);
  }
  await next();
};

seriesRoute.use('*', ownerOnly);

const seriesNotFound = (): Failure => ({ status: 404, body: createError('NOT_FOUND', 'Recurring entry not found') });

export function toSeriesResponse(series: SeriesSummary) {
  const { template } = series;
  return {
    id: series.id,
    kind: series.kind,
    description: template.description,
    entry_type: template.entry_type,
    total: centsToDecimal(template.items.reduce((sum, item) => sum + toCents(Number(item.amount)), 0)),
    items: template.items,
    payments: template.payments,
    frequency: series.frequency,
    interval: series.interval_count,
    start_date: series.start_date,
    end_date: series.end_date,
    count: series.occurrence_count,
    ended_on: series.ended_on,
    paid_count: series.paid_count,
    open_count: series.open_count,
    next_open_date: series.next_open_date,
    open_total: series.open_total,
    created_at: series.created_at,
    updated_at: series.updated_at,
  };
}

async function checkSeriesChange(
  id: string | undefined,
  user: User,
  version: string
): Promise<{ ok: true; series: LockedSeries; id: string } | { ok: false; failure: Failure }> {
  if (!z.guid().safeParse(id).success || !id) {
    return { ok: false, failure: seriesNotFound() };
  }
  const series = await lockSeries(user.businessId, id, version);
  if (!series) {
    return { ok: false, failure: seriesNotFound() };
  }
  if (series.ended_on) {
    return {
      ok: false,
      failure: { status: 409, body: createError('CONFLICT', 'Recurring entry already ended', { ended_on: series.ended_on }) },
    };
  }
  if (!series.version_matches) {
    return {
      ok: false,
      failure: {
        status: 409,
        body: createError('CONFLICT', 'Recurring entry changed since it was loaded', { updated_at: series.updated_at }),
      },
    };
  }
  return { ok: true, series, id };
}

async function respondWithSeries(c: Context, businessId: string, id: string) {
  const summary = await fetchSeriesSummary(businessId, id);
  return summary ? c.json(toSeriesResponse(summary)) : c.json(seriesNotFound().body, 404);
}

seriesRoute.get('/', async (c) => {
  const list = await fetchSeriesList(c.get('user').businessId);
  return c.json(list.map(toSeriesResponse));
});

seriesRoute.patch('/:id', validateBody(updateSeriesSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as UpdateSeriesInput;

  const totals = checkTotals(input);
  if (totals) {
    return c.json(totals.body, totals.status);
  }
  const check = await checkSeriesChange(c.req.param('id'), user, input.updated_at);
  if (!check.ok) {
    return c.json(check.failure.body, check.failure.status);
  }
  if (check.series.kind !== 'recurring') {
    return c.json(
      createError('VALIDATION_ERROR', 'Installments are changed one by one', { field: 'kind' }),
      400
    );
  }
  const entryType = check.series.template.entry_type;
  const categories = await checkCategories(
    user.businessId,
    entryType,
    input.items,
    check.series.template.items.map((item) => item.category_id)
  );
  if (!categories.ok) {
    return c.json(categories.failure.body, categories.failure.status);
  }
  const cards = await checkPaymentCards(
    user.businessId,
    entryType,
    input.payments,
    check.series.template.payments.map((payment) => payment.saved_card_id ?? null)
  );
  if (cards) {
    return c.json(cards.body, cards.status);
  }
  const priced = await priceEntryPayments(user.businessId, entryType, input.payments);
  if (!priced.ok) {
    return c.json(priced.failure.body, priced.failure.status);
  }

  const template = buildTemplate({ ...input, entry_type: entryType }, categories.types);
  if (!input.confirm_fee_change) {
    const fees = await previewOpenOccurrenceFees(user.businessId, check.id, template, serverToday());
    if (fees.count > 0) {
      return c.json(
        createError('CONFLICT', 'The card fee of the next open entries would change', {
          reason: 'fee_change',
          old_fee: centsToDecimal(fees.oldCents),
          new_fee: centsToDecimal(fees.newCents),
          count: fees.count,
        }),
        409
      );
    }
  }
  await updateSeriesTemplate(user.businessId, check.id, user.userId, template);
  await rewriteOpenOccurrences(user.businessId, check.id, user.userId, template, serverToday());
  return respondWithSeries(c, user.businessId, check.id);
});

seriesRoute.post('/:id/end', validateBody(endSeriesSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as EndSeriesInput;

  const check = await checkSeriesChange(c.req.param('id'), user, input.updated_at);
  if (!check.ok) {
    return c.json(check.failure.body, check.failure.status);
  }

  await markSeriesEnded(user.businessId, check.id, user.userId, input.end_date);
  await removeOpenOccurrencesAfter(user.businessId, check.id, user.userId, input.end_date);
  return respondWithSeries(c, user.businessId, check.id);
});
