import { z } from 'zod';
import { MAX_GROUP_ITEMS, MAX_GROUP_PAYMENTS, newItemSchema, paymentSchema, versionField } from './ledgers.schema';

export const updateSeriesSchema = z.strictObject({
  description: z.string().trim().min(1).max(255),
  items: z.array(newItemSchema).min(1).max(MAX_GROUP_ITEMS),
  payments: z.array(paymentSchema).min(1).max(MAX_GROUP_PAYMENTS),
  updated_at: versionField,
  confirm_fee_change: z.boolean().optional(),
  amount_varies: z.boolean().optional(),
});

export type UpdateSeriesInput = z.infer<typeof updateSeriesSchema>;

export const endSeriesSchema = z.strictObject({
  end_date: z.iso.date(),
  updated_at: versionField,
});

export type EndSeriesInput = z.infer<typeof endSeriesSchema>;
