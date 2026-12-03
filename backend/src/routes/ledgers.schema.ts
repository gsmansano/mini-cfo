import { z } from 'zod';

const MAX_AMOUNT = 9999999999999.99;

const hasAtMostTwoDecimals = (value: number) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

export const createLedgerEntrySchema = z.strictObject({
  category_id: z.guid(),
  description: z.string().trim().min(1).max(255),
  amount: z
    .number()
    .positive()
    .max(MAX_AMOUNT)
    .refine(hasAtMostTwoDecimals, { message: 'Amount must have at most two decimal places' }),
  entry_type: z.enum(['inflow', 'outflow']),
  payment_method: z.string().trim().min(1).max(50),
  competence_date: z.iso.date(),
  payment_date: z.iso.date().nullable().optional(),
});

export type CreateLedgerEntryInput = z.infer<typeof createLedgerEntrySchema>;

export const reviewLedgerEntrySchema = z.strictObject({
  status: z.enum(['approved', 'rejected']),
  updated_at: z.iso.datetime({ offset: true }),
});

export type ReviewLedgerEntryInput = z.infer<typeof reviewLedgerEntrySchema>;

const versionField = z.iso.datetime({ offset: true });

export const updateLedgerEntrySchema = createLedgerEntrySchema
  .partial()
  .extend({ updated_at: versionField })
  .refine((input) => Object.keys(input).some((key) => key !== 'updated_at'), {
    message: 'At least one field must change',
  });

export type UpdateLedgerEntryInput = z.infer<typeof updateLedgerEntrySchema>;

export const deleteLedgerEntrySchema = z.strictObject({
  updated_at: versionField,
});

export type DeleteLedgerEntryInput = z.infer<typeof deleteLedgerEntrySchema>;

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

export const duplicateCheckQuerySchema = z.strictObject({
  amount: z.coerce
    .number()
    .positive()
    .max(MAX_AMOUNT)
    .refine(hasAtMostTwoDecimals, { message: 'Amount must have at most two decimal places' }),
  entry_type: z.enum(['inflow', 'outflow']),
  competence_date: z.iso.date(),
  category_id: z.guid(),
  description: z.string().trim().min(1).max(255),
});

export type DuplicateCheckQuery = z.infer<typeof duplicateCheckQuerySchema>;
