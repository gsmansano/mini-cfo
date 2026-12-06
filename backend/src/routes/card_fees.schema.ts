import { z } from 'zod';
import { MAX_CARD_INSTALLMENTS, MAX_FEE_RATE } from '../core/finance/card_fees';
import { versionField } from './ledgers.schema';

const hasAtMostThreeDecimals = (value: number) => Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-6;

const rateField = z
  .number()
  .min(0)
  .max(MAX_FEE_RATE)
  .refine(hasAtMostThreeDecimals, { message: 'Rate must have at most three decimal places' });

export const simpleRatesSchema = z.strictObject({
  debit_rate: rateField,
  credit_1x_rate: rateField,
  credit_12x_rate: rateField,
  updated_at: versionField.nullable(),
});

export type SimpleRatesInput = z.infer<typeof simpleRatesSchema>;

export const feeTableSchema = z.strictObject({
  name: z.string().trim().min(1).max(60),
  debit_rate: rateField,
  credit_rates: z.array(rateField).length(MAX_CARD_INSTALLMENTS),
});

export type FeeTableBody = z.infer<typeof feeTableSchema>;

export const updateFeeTableSchema = feeTableSchema.extend({ updated_at: versionField });

export type UpdateFeeTableInput = z.infer<typeof updateFeeTableSchema>;

export const feeModeSchema = z.strictObject({
  mode: z.enum(['off', 'simple', 'full']),
  default_fee_table_id: z.guid().nullable().optional(),
  updated_at: versionField.nullable(),
});

export type FeeModeInput = z.infer<typeof feeModeSchema>;

export const feeChangesQuerySchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export type FeeChangesQuery = z.infer<typeof feeChangesQuerySchema>;
