import { fetchActiveCategories } from '../db/entry_groups';
import {
  centsToDecimal,
  paymentsMatchItems,
  resolveExpenseTypes,
  sumCents,
  type ExpenseType,
  type TypedItem,
} from '../core/finance/entry_group';
import { createError } from '../utils/errors';

export type Failure = { status: 400 | 403 | 404 | 409; body: ReturnType<typeof createError> };

export type ItemTypes = { ok: true; types: (ExpenseType | null)[] } | { ok: false; failure: Failure };

export async function checkCategories(
  businessId: string,
  entryType: 'inflow' | 'outflow',
  items: TypedItem[],
  keptCategoryIds: string[] = []
): Promise<ItemTypes> {
  const wanted = [...new Set(items.map((item) => item.category_id.toLowerCase()))];
  const kept = [...new Set(keptCategoryIds.map((id) => id.toLowerCase()))];
  const found = await fetchActiveCategories(businessId, wanted, kept);
  if (found.length !== wanted.length) {
    return {
      ok: false,
      failure: {
        status: 400,
        body: createError('VALIDATION_ERROR', 'Category not found or not active', { field: 'items' }),
      },
    };
  }
  if (found.some((category) => category.direction !== entryType)) {
    return {
      ok: false,
      failure: {
        status: 400,
        body: createError('VALIDATION_ERROR', 'Entry type does not match the category direction', {
          field: 'entry_type',
        }),
      },
    };
  }
  const categoryTypes = new Map(found.map((category) => [category.id.toLowerCase(), category.expense_type]));
  const types = resolveExpenseTypes(entryType, items, categoryTypes);
  if (!types) {
    return {
      ok: false,
      failure: {
        status: 400,
        body: createError('VALIDATION_ERROR', 'Only expense items carry an expense type', { field: 'items' }),
      },
    };
  }
  return { ok: true, types };
}

export function checkTotals(input: { items: { amount: number }[]; payments: { payment_method: string; amount: number }[] }): Failure | null {
  if (paymentsMatchItems(input.items, input.payments)) {
    return null;
  }
  return {
    status: 400,
    body: createError('VALIDATION_ERROR', 'Payments must add up to the items total', {
      field: 'payments',
      items_total: centsToDecimal(sumCents(input.items)),
      payments_total: centsToDecimal(sumCents(input.payments)),
    }),
  };
}
