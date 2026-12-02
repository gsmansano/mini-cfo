import {
  centsToAmount,
  formatCentsInput,
  formatDate,
  formatMoney,
  isValidISODate,
  parseMoneyInput,
  toCents,
  type EntryType,
} from './format';
import { DEFAULT_PAYMENT_METHOD, PAYMENT_METHODS, type EntryPayload, type LedgerEntryView } from './entries';

export const MAX_DESCRIPTION_LENGTH = 255;
const MIN_YEAR = 2000;
const MAX_YEAR = 2099;

export interface EntryFormState {
  entryType: EntryType;
  amount: string;
  categoryId: string;
  description: string;
  paymentMethod: string;
  date: string;
}

export type EntryFormField = 'amount' | 'categoryId' | 'description' | 'paymentMethod' | 'date';
export type EntryFormErrors = Partial<Record<EntryFormField, string>>;

export interface CategoryOption {
  id: string;
  name: string;
  direction: EntryType;
}

export type EntryFormResult = { ok: true; payload: EntryPayload } | { ok: false; errors: EntryFormErrors };

export function emptyEntryForm(today: string): EntryFormState {
  return {
    entryType: 'inflow',
    amount: '',
    categoryId: '',
    description: '',
    paymentMethod: DEFAULT_PAYMENT_METHOD,
    date: today,
  };
}

export function entryToFormState(entry: LedgerEntryView): EntryFormState {
  const cents = toCents(entry.amount);
  return {
    entryType: entry.entry_type,
    amount: cents === null ? '' : formatCentsInput(cents),
    categoryId: entry.category_id,
    description: entry.description,
    paymentMethod: entry.payment_method,
    date: entry.competence_date.slice(0, 10),
  };
}

export function paymentMethodsFor(current?: string): string[] {
  const methods: string[] = [...PAYMENT_METHODS];
  if (current && !methods.includes(current)) methods.push(current);
  return methods;
}

export function validateEntryForm(
  state: EntryFormState,
  categories: CategoryOption[],
  paymentMethods: readonly string[] = PAYMENT_METHODS,
): EntryFormResult {
  const errors: EntryFormErrors = {};

  const cents = parseMoneyInput(state.amount);
  if (cents === null) errors.amount = 'Informe um valor válido, como 150,00.';
  else if (cents <= 0) errors.amount = 'O valor precisa ser maior que zero.';

  const category = categories.find((option) => option.id === state.categoryId);
  if (!category || category.direction !== state.entryType) errors.categoryId = 'Escolha uma categoria.';

  const year = Number(state.date.slice(0, 4));
  if (!isValidISODate(state.date) || year < MIN_YEAR || year > MAX_YEAR) errors.date = 'Informe uma data válida.';

  if (!paymentMethods.includes(state.paymentMethod)) {
    errors.paymentMethod = 'Escolha a forma de pagamento.';
  }

  const description = state.description.trim();
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `Use no máximo ${MAX_DESCRIPTION_LENGTH} caracteres.`;
  }

  if (Object.keys(errors).length > 0 || cents === null || !category) return { ok: false, errors };

  return {
    ok: true,
    payload: {
      category_id: category.id,
      description: description || category.name,
      amount: centsToAmount(cents),
      entry_type: state.entryType,
      payment_method: state.paymentMethod,
      competence_date: state.date,
      payment_date: state.date,
    },
  };
}

export function buildEntryChanges(original: LedgerEntryView, payload: EntryPayload): Partial<EntryPayload> {
  const changes: Partial<EntryPayload> = {};
  if (payload.category_id !== original.category_id) changes.category_id = payload.category_id;
  if (payload.description !== original.description) changes.description = payload.description;
  if (Math.round(payload.amount * 100) !== toCents(original.amount)) changes.amount = payload.amount;
  if (payload.entry_type !== original.entry_type) changes.entry_type = payload.entry_type;
  if (payload.payment_method !== original.payment_method) changes.payment_method = payload.payment_method;

  const originalDate = original.competence_date.slice(0, 10);
  if (payload.competence_date !== originalDate) {
    changes.competence_date = payload.competence_date;
    if (original.payment_date?.slice(0, 10) === originalDate) changes.payment_date = payload.competence_date;
  }
  return changes;
}

type DuplicateFields = Pick<EntryPayload, 'amount' | 'entry_type' | 'competence_date' | 'category_id' | 'description'>;

export function duplicateCheckQuery(payload: DuplicateFields): string {
  const params = new URLSearchParams({
    amount: (Math.round(payload.amount * 100) / 100).toFixed(2),
    entry_type: payload.entry_type,
    competence_date: payload.competence_date,
    category_id: payload.category_id,
    description: payload.description,
  });
  return params.toString();
}

export function duplicateWarning(count: number, payload: DuplicateFields, categoryName?: string): string | null {
  if (count < 1) return null;
  const lead = count === 1 ? 'Já existe 1 lançamento igual ou parecido' : `Já existem ${count} lançamentos iguais ou parecidos`;
  const category = categoryName ? ` em ${categoryName}` : '';
  return `${lead} de ${formatMoney(payload.amount)}${category} no dia ${formatDate(payload.competence_date)}. Salvar mesmo assim?`;
}

export function duplicateFlag(count: number): string | null {
  if (count < 1) return null;
  return count === 1
    ? 'Possível duplicado: igual ou parecido com 1 lançamento.'
    : `Possível duplicado: igual ou parecido com ${count} lançamentos.`;
}
