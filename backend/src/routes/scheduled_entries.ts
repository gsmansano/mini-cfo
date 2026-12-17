import { randomUUID } from 'crypto';
import { fetchEntryGroup, type EntryGroupView, type ExpenseType } from '../db/entry_groups';
import {
  generateOccurrences,
  insertSeries,
  lockSeriesGuess,
  rewriteOpenOccurrences,
  updateSeriesTemplate,
  setGeneratedThrough,
  templateOccurrence,
  type OccurrencePlan,
  type SeriesTemplate,
} from '../db/series';
import { centsToDecimal, sumCents } from '../core/finance/entry_group';
import { fetchFeeConfig } from '../db/card_fees';
import { plannedPayment } from '../db/series';
import {
  checkInstallments,
  checkRecurrence,
  finiteOccurrences,
  followPaidAmount,
  occurrencesBetween,
  recurringHorizon,
  type RecurrenceRule,
  type ScheduleProblem,
} from '../core/finance/schedule';
import { canReviewEntries, determineInitialApprovalStatus } from '../core/finance/permissions';
import { createError } from '../utils/errors';
import { serverToday } from '../utils/today';
import type { Failure } from '../utils/failure';
import type { CreateEntryGroupInput, ScheduleInput } from './ledgers.schema';

type User = { userId: string; role: string; businessId: string };

const PROBLEM_MESSAGES: Record<ScheduleProblem, string> = {
  too_many: 'A schedule may hold at most 360 occurrences',
  no_occurrence: 'The schedule has no occurrence',
  total_mismatch: 'Installments must add up to the entry total',
  dates_out_of_order: 'Installment dates must be in order',
};

const invalid = (message: string, details: Record<string, unknown> = {}): Failure => ({
  status: 400,
  body: createError('VALIDATION_ERROR', message, { field: 'schedule', ...details }),
});

export function buildTemplate(
  input: Pick<CreateEntryGroupInput, 'description' | 'entry_type' | 'items' | 'payments'>,
  types: (ExpenseType | null)[]
): SeriesTemplate {
  return {
    description: input.description,
    entry_type: input.entry_type,
    items: input.items.map((item, index) => ({
      category_id: item.category_id.toLowerCase(),
      amount: item.amount.toFixed(2),
      expense_type: types[index],
    })),
    payments: input.payments.map((payment) => ({
      payment_method: payment.payment_method,
      amount: payment.amount.toFixed(2),
      ...(payment.card_installments != null ? { card_installments: payment.card_installments } : {}),
      ...(payment.card_fee_table_id ? { card_fee_table_id: payment.card_fee_table_id.toLowerCase() } : {}),
      ...(payment.saved_card_id ? { saved_card_id: payment.saved_card_id.toLowerCase() } : {}),
    })),
  };
}

export function scheduleFailure(user: User, input: CreateEntryGroupInput, schedule: ScheduleInput): Failure | null {
  if (schedule.kind === 'recurring') {
    if (!canReviewEntries(user.role)) {
      return { status: 403, body: createError('FORBIDDEN', 'Only the owner can create recurring entries') };
    }
    if (schedule.end_date !== undefined && schedule.count !== undefined) {
      return invalid('Choose an end date or a number of times, not both');
    }
    if (schedule.end_date !== undefined && schedule.end_date < input.competence_date) {
      return invalid('The end date must not be before the entry date');
    }
    const problem = checkRecurrence(recurrenceRule(input, schedule));
    return problem ? invalid(PROBLEM_MESSAGES[problem], { reason: problem }) : null;
  }
  if (input.items.length !== 1 || input.payments.length !== 1) {
    return invalid('Installments need one item and one payment method');
  }
  const problem = checkInstallments(schedule.installments, sumCents(input.items));
  if (!problem) {
    return null;
  }
  return invalid(PROBLEM_MESSAGES[problem], {
    reason: problem,
    items_total: centsToDecimal(sumCents(input.items)),
    installments_total: centsToDecimal(sumCents(schedule.installments)),
  });
}

function recurrenceRule(
  input: CreateEntryGroupInput,
  schedule: Extract<ScheduleInput, { kind: 'recurring' }>
): RecurrenceRule {
  return {
    frequency: schedule.frequency,
    interval: schedule.interval,
    startDate: input.competence_date,
    endDate: schedule.end_date ?? null,
    count: schedule.count ?? null,
  };
}

export async function createScheduledEntry(
  user: User,
  input: CreateEntryGroupInput,
  schedule: ScheduleInput,
  types: (ExpenseType | null)[],
  today: string
): Promise<EntryGroupView> {
  const template = buildTemplate(input, types);
  const seriesId = randomUUID();
  let plans: OccurrencePlan[];
  let rule: RecurrenceRule | null = null;
  let generatedThrough: string | null = null;

  if (schedule.kind === 'recurring') {
    rule = recurrenceRule(input, schedule);
    const finite = finiteOccurrences(rule);
    const horizon = [recurringHorizon(today), rule.startDate].sort()[1];
    const occurrences = finite ?? occurrencesBetween(rule, 0, horizon);
    generatedThrough = finite ? finite[finite.length - 1].date : horizon;
    plans = occurrences.map((occurrence) => templateOccurrence(template, occurrence.index, occurrence.date));
  } else {
    const [item] = template.items;
    const [payment] = template.payments;
    plans = schedule.installments.map((installment, index) => {
      const amount = installment.amount.toFixed(2);
      return {
        index,
        date: installment.date,
        items: [{ categoryId: item.category_id, amount, expenseType: item.expense_type }],
        payments: [plannedPayment(payment, amount)],
      };
    });
  }

  await insertSeries({
    id: seriesId,
    businessId: user.businessId,
    userId: user.userId,
    kind: schedule.kind,
    template,
    startDate: input.competence_date,
    rule,
    occurrenceCount: schedule.kind === 'installments' ? plans.length : null,
    amountVaries: schedule.kind === 'recurring' && schedule.amount_varies === true,
  });
  const created = await generateOccurrences(
    {
      businessId: user.businessId,
      userId: user.userId,
      seriesId,
      approvalStatus: determineInitialApprovalStatus(user.role),
      description: template.description,
      entryType: template.entry_type,
      firstPaymentDate: input.payment_date ?? null,
      fees: template.entry_type === 'inflow' ? await fetchFeeConfig(user.businessId) : null,
    },
    plans
  );
  if (generatedThrough) {
    await setGeneratedThrough(user.businessId, seriesId, generatedThrough);
  }
  const first = await fetchEntryGroup(user.businessId, created[0].entry_group_id);
  if (!first) {
    throw new Error('Scheduled entry not readable after insert');
  }
  return first;
}

export async function followSeriesGuess(user: User, groupId: string, paidCents: number): Promise<void> {
  const series = await lockSeriesGuess(user.businessId, groupId);
  if (!series) {
    return;
  }
  const template = followPaidAmount(series.template, paidCents);
  if (!template) {
    return;
  }
  await updateSeriesTemplate(user.businessId, series.id, user.userId, template, true);
  await rewriteOpenOccurrences(user.businessId, series.id, user.userId, template, serverToday());
}
