import { z } from 'zod';
import { versionField } from './ledgers.schema';

const textField = z.string().trim().min(1).max(40);

const cardFields = {
  nickname: textField,
  bank: textField.nullable().optional(),
  brand: textField.nullable().optional(),
};

export const createSavedCardSchema = z.strictObject({
  ...cardFields,
  kind: z.enum(['credit', 'debit']),
});

export type CreateSavedCardInput = z.infer<typeof createSavedCardSchema>;

export const updateSavedCardSchema = z.strictObject({
  ...cardFields,
  updated_at: versionField,
});

export type UpdateSavedCardInput = z.infer<typeof updateSavedCardSchema>;
