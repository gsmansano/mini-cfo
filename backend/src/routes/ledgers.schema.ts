import { z } from 'zod';

const MAX_AMOUNT = 9999999999999.99;

const hasAtMostTwoDecimals = (value: number) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

export const MAX_GROUP_ITEMS = 20;
export const MAX_GROUP_PAYMENTS = 10;

const amountField = z
  .number()
  .positive()
  .max(MAX_AMOUNT)
  .refine(hasAtMostTwoDecimals, { message: 'Amount must have at most two decimal places' });

export const EXPENSE_TYPES = ['fixed', 'variable', 'exceptional'] as const;

const itemFields = {
  category_id: z.guid(),
  amount: amountField,
};

const duplicateItemSchema = z.strictObject(itemFields);

export const newItemSchema = z.strictObject({
  ...itemFields,
  expense_type: z.enum(EXPENSE_TYPES).optional(),
});

const itemSchema = newItemSchema.extend({ id: z.guid().optional() });

export const paymentSchema = z.strictObject({
  payment_method: z.string().trim().min(1).max(50),
  amount: amountField,
  card_installments: z.number().int().min(1).max(12).nullable().optional(),
  card_fee_table_id: z.guid().nullable().optional(),
  saved_card_id: z.guid().nullable().optional(),
});

const groupFields = {
  description: z.string().trim().min(1).max(255),
  entry_type: z.enum(['inflow', 'outflow']),
  competence_date: z.iso.date(),
  payment_date: z.iso.date().nullable().optional(),
  payments: z.array(paymentSchema).min(1).max(MAX_GROUP_PAYMENTS),
};

export const MAX_SCHEDULE_OCCURRENCES = 360;
export const MAX_SCHEDULE_INTERVAL = 365;

const recurringScheduleSchema = z.strictObject({
  kind: z.literal('recurring'),
  frequency: z.enum(['day', 'week', 'month', 'year']),
  interval: z.number().int().min(1).max(MAX_SCHEDULE_INTERVAL),
  end_date: z.iso.date().optional(),
  count: z.number().int().min(1).max(MAX_SCHEDULE_OCCURRENCES).optional(),
  amount_varies: z.boolean().optional(),
});

const installmentsScheduleSchema = z.strictObject({
  kind: z.literal('installments'),
  installments: z
    .array(z.strictObject({ date: z.iso.date(), amount: amountField }))
    .min(2)
    .max(MAX_SCHEDULE_OCCURRENCES),
});

export const scheduleSchema = z.discriminatedUnion('kind', [recurringScheduleSchema, installmentsScheduleSchema]);

export type ScheduleInput = z.infer<typeof scheduleSchema>;

export const createEntryGroupSchema = z.strictObject({
  ...groupFields,
  items: z.array(newItemSchema).min(1).max(MAX_GROUP_ITEMS),
  schedule: scheduleSchema.optional(),
});

export type CreateEntryGroupInput = z.infer<typeof createEntryGroupSchema>;

export const versionField = z.iso.datetime({ offset: true });

export const updateEntryGroupSchema = z
  .strictObject({
    ...groupFields,
    items: z.array(itemSchema).min(1).max(MAX_GROUP_ITEMS),
    updated_at: versionField,
    confirm_fee_change: z.boolean().optional(),
  })
  .refine(
    (input) => {
      const ids = input.items.flatMap((item) => (item.id ? [item.id.toLowerCase()] : []));
      return new Set(ids).size === ids.length;
    },
    { message: 'An item id may appear only once', path: ['items'] }
  );

export type UpdateEntryGroupInput = z.infer<typeof updateEntryGroupSchema>;

export const reviewEntryGroupSchema = z.strictObject({
  status: z.enum(['approved', 'rejected']),
  updated_at: versionField,
});

export type ReviewEntryGroupInput = z.infer<typeof reviewEntryGroupSchema>;

export const deleteEntryGroupSchema = z.strictObject({
  updated_at: versionField,
});

export type DeleteEntryGroupInput = z.infer<typeof deleteEntryGroupSchema>;

export const entryPaymentDateSchema = z.strictObject({
  payment_date: z.iso.date().nullable(),
  updated_at: versionField,
});

export type EntryPaymentDateInput = z.infer<typeof entryPaymentDateSchema>;

export const recentEntriesQuerySchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(20).default(5),
});

export type RecentEntriesQuery = z.infer<typeof recentEntriesQuerySchema>;

export const LEDGER_PAGE_MAX = 100;
export const LEDGER_OFFSET_MAX = 1_000_000;

export const ledgerListQuerySchema = z
  .strictObject({
    limit: z.coerce.number().int().min(1).max(LEDGER_PAGE_MAX).default(50),
    offset: z.coerce.number().int().min(0).max(LEDGER_OFFSET_MAX).default(0),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    q: z.string().trim().min(1).max(100).optional(),
    category_id: z.guid().optional(),
    entry_type: z.enum(['inflow', 'outflow']).optional(),
    status: z.enum(['pending', 'approved', 'rejected']).optional(),
    payment: z.enum(['paid', 'open']).optional(),
    order: z.enum(['newest', 'oldest']).default('newest'),
    include_deleted: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: 'from must not be after to',
    path: ['to'],
  });

export type LedgerListQuery = z.infer<typeof ledgerListQuerySchema>;

export const duplicateCheckSchema = z.strictObject({
  entry_type: z.enum(['inflow', 'outflow']),
  competence_date: z.iso.date(),
  description: z.string().trim().min(1).max(255),
  items: z.array(duplicateItemSchema).min(1).max(MAX_GROUP_ITEMS),
});

export type DuplicateCheckInput = z.infer<typeof duplicateCheckSchema>;
