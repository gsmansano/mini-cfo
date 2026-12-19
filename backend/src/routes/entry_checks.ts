import { fetchActiveCategories } from '../db/entry_groups';
import {
  centsToDecimal,
  paidAsBill,
  paymentsMatchItems,
  resolveExpenseTypes,
  sumCents,
  type ExpenseType,
  type TypedItem,
} from '../core/finance/entry_group';
import { isPersonalGroup, mixesPersonal } from '../core/finance/personal';
import { createError } from '../utils/errors';
import type { Checked, Failure } from '../utils/failure';

export type ItemTypes = Checked<{ types: (ExpenseType | null)[] }>;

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
  if (mixesPersonal(found.map((category) => isPersonalGroup({ name: category.group_name, direction: category.direction })))) {
    return {
      ok: false,
      failure: {
        status: 400,
        body: createError('VALIDATION_ERROR', 'Personal and business items cannot share an entry', {
          field: 'items',
          reason: 'personal_mixed',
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

export function checkPaidMethod(paymentDate: string | null | undefined, payments: { payment_method: string }[]): Failure | null {
  if (!paidAsBill(paymentDate, payments)) {
    return null;
  }
  return {
    status: 400,
    body: createError('VALIDATION_ERROR', 'A paid entry needs the method it was paid with, not Boleto', {
      field: 'payments',
      reason: 'boleto_paid',
    }),
  };
}
