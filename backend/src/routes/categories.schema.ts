import { z } from 'zod';
import { EXPENSE_TYPES, versionField } from './ledgers.schema';

export const MAX_NAME_LENGTH = 60;

const nameField = z.string().trim().min(1).max(MAX_NAME_LENGTH);

export const createCategorySchema = z.strictObject({
  name: nameField,
  group_id: z.guid(),
  expense_type: z.enum(EXPENSE_TYPES).optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = createCategorySchema.extend({ updated_at: versionField });

export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

export const versionOnlySchema = z.strictObject({ updated_at: versionField });

export type VersionOnlyInput = z.infer<typeof versionOnlySchema>;

export const restoreCategorySchema = z.strictObject({
  updated_at: versionField,
  group_id: z.guid().optional(),
});

export type RestoreCategoryInput = z.infer<typeof restoreCategorySchema>;

export const createGroupSchema = z.strictObject({
  name: nameField,
  direction: z.enum(['inflow', 'outflow']),
});

export type CreateGroupInput = z.infer<typeof createGroupSchema>;

export const renameGroupSchema = z.strictObject({
  name: nameField,
  updated_at: versionField,
});

export type RenameGroupInput = z.infer<typeof renameGroupSchema>;
