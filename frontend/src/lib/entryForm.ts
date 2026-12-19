import {
  centsToAmount,
  formatCents,
  formatCentsInput,
  formatDate,
  FIRST_YEAR,
  isValidISODate,
  LAST_YEAR,
  parseMoneyInput,
  toCents,
  type EntryType,
} from './format';
import {
  BILL_ONLY_METHOD,
  BILL_PAID_MESSAGE,
  cardKindOf,
  CREDIT_METHOD,
  DEBIT_METHOD,
  DEFAULT_PAYMENT_METHOD,
  PAYMENT_METHODS,
  type EntryGroupView,
  type EntryPaymentPayload,
  type EntryPayload,
  type ExpenseType,
} from './entries';

export const MAX_DESCRIPTION_LENGTH = 255;
export const MAX_ITEM_LINES = 20;
export const MAX_PAYMENT_LINES = 10;

export interface ItemLine {
  key: string;
  id?: string;
  categoryId: string;
  amount: string;
  expenseType: ExpenseType | '';
}

export interface PaymentLine {
  key: string;
  method: string;
  amount: string;
  installments: string;
  feeTableId: string;
  savedCardId: string;
}

export interface SavedCardOption {
  id: string;
  nickname: string;
  kind: 'credit' | 'debit';
}

export const SAVED_CARD_PREFIX = 'card:';

export type PaymentTiming = 'same_day' | 'other_day' | 'unpaid';

export interface EntryFormState {
  entryType: EntryType;
  description: string;
  date: string;
  timing: PaymentTiming;
  paymentDate: string;
  items: ItemLine[];
  payments: PaymentLine[];
}

export interface EntryFormErrors {
  date?: string;
  paymentDate?: string;
  description?: string;
  payments?: string;
  mixed?: string;
  items?: Record<string, { amount?: string; categoryId?: string }>;
  paymentLines?: Record<string, { amount?: string; method?: string }>;
}

export interface CategoryOption {
  id: string;
  name: string;
  direction: EntryType;
  expense_type?: ExpenseType | null;
  personal?: boolean;
}

export const PERSONAL_MIXED_MESSAGE =
  'Este lançamento mistura gasto pessoal com gasto do negócio. Se esse gasto foi misturado, faça dois lançamentos diferentes: um para o pessoal e outro para o negócio.';

export function isPersonalEntry(entry: { items: { category_id: string }[] }, categories: CategoryOption[]): boolean {
  const personal = new Set(categories.filter((category) => category.personal).map((category) => category.id.toLowerCase()));
  return entry.items.some((item) => personal.has(item.category_id.toLowerCase()));
}

export function mixesPersonal(categories: (CategoryOption | undefined)[]): boolean {
  const known = categories.filter((category): category is CategoryOption => category !== undefined);
  return known.some((category) => category.personal) && known.some((category) => !category.personal);
}

export function categoryExpenseType(categoryId: string, categories: CategoryOption[]): ExpenseType | '' {
  return categories.find((option) => option.id === categoryId)?.expense_type ?? '';
}

export type EntryFormResult = { ok: true; payload: EntryPayload } | { ok: false; errors: EntryFormErrors };

let lineCounter = 0;
const nextKey = () => `line-${++lineCounter}`;

export const emptyItemLine = (): ItemLine => ({ key: nextKey(), categoryId: '', amount: '', expenseType: '' });
export const emptyPaymentLine = (method: string = DEFAULT_PAYMENT_METHOD): PaymentLine => ({
  key: nextKey(),
  method,
  amount: '',
  installments: '',
  feeTableId: '',
  savedCardId: '',
});

export function methodValue(line: Pick<PaymentLine, 'method' | 'savedCardId'>): string {
  return line.savedCardId ? `${SAVED_CARD_PREFIX}${line.savedCardId}` : line.method;
}

export function withMethodValue(line: PaymentLine, value: string, cards: SavedCardOption[]): PaymentLine {
  if (value.startsWith(SAVED_CARD_PREFIX)) {
    const id = value.slice(SAVED_CARD_PREFIX.length);
    const card = cards.find((option) => option.id === id);
    const method = card?.kind === 'debit' ? DEBIT_METHOD : CREDIT_METHOD;
    return { ...line, method, savedCardId: id, installments: '', feeTableId: '' };
  }
  const kind = cardKindOf(value);
  return {
    ...line,
    method: value,
    savedCardId: '',
    installments: kind === 'credit' ? line.installments : '',
    feeTableId: kind ? line.feeTableId : '',
  };
}

export function withEntryType(line: PaymentLine, entryType: EntryType): PaymentLine {
  return entryType === 'inflow' ? { ...line, savedCardId: '' } : { ...line, installments: '', feeTableId: '' };
}

export function cardFieldsFor(
  line: Pick<PaymentLine, 'method'>,
  entryType: EntryType,
  mode: 'off' | 'simple' | 'full' | null,
): { installments: boolean; table: boolean } {
  const kind = cardKindOf(line.method);
  const on = entryType === 'inflow' && (mode === 'simple' || mode === 'full');
  return { installments: on && kind === 'credit', table: on && mode === 'full' && kind !== null };
}

export function emptyEntryForm(today: string): EntryFormState {
  return {
    entryType: 'inflow',
    description: '',
    date: today,
    timing: 'same_day',
    paymentDate: '',
    items: [emptyItemLine()],
    payments: [emptyPaymentLine()],
  };
}

export function dayEntryForm(day: string, today: string): EntryFormState {
  return { ...emptyEntryForm(day), timing: day > today ? 'unpaid' : 'same_day' };
}

export function timingAfterSave(date: string, today: string, fixedDay: boolean): PaymentTiming {
  return fixedDay && date > today ? 'unpaid' : 'same_day';
}

const centsInput = (amount: string) => {
  const cents = toCents(amount);
  return cents === null ? '' : formatCentsInput(cents);
};

function timingOf(entry: EntryGroupView): Pick<EntryFormState, 'timing' | 'paymentDate'> {
  if (entry.payment_date === null) return { timing: 'unpaid', paymentDate: '' };
  const paidOn = entry.payment_date.slice(0, 10);
  if (paidOn === entry.competence_date.slice(0, 10)) return { timing: 'same_day', paymentDate: '' };
  return { timing: 'other_day', paymentDate: paidOn };
}

export function entryToFormState(entry: EntryGroupView): EntryFormState {
  return {
    entryType: entry.entry_type,
    description: entry.description,
    date: entry.competence_date.slice(0, 10),
    ...timingOf(entry),
    items: entry.items.map((item) => ({
      key: nextKey(),
      id: item.id,
      categoryId: item.category_id,
      amount: centsInput(item.amount),
      expenseType: item.expense_type ?? '',
    })),
    payments:
      entry.payments.length > 0
        ? entry.payments.map((payment) => ({
            key: nextKey(),
            method: payment.payment_method,
            amount: centsInput(payment.amount),
            installments: payment.card_installments ? String(payment.card_installments) : '',
            feeTableId: payment.card_fee_table_id ?? '',
            savedCardId: payment.saved_card_id ?? '',
          }))
        : [emptyPaymentLine()],
  };
}

export function isSplitPayment(state: Pick<EntryFormState, 'payments'>): boolean {
  return state.payments.length > 1;
}

export function paymentMethodsFor(current: string[] = []): string[] {
  const methods: string[] = [...PAYMENT_METHODS];
  for (const method of current) {
    if (method && !methods.includes(method)) methods.push(method);
  }
  return methods;
}

function sumParsed(amounts: string[]): number | null {
  let total = 0;
  for (const amount of amounts) {
    const cents = parseMoneyInput(amount);
    if (cents === null || cents <= 0) return null;
    total += cents;
  }
  return total;
}

export type PaymentBalance = { itemsCents: number; paymentsCents: number; differenceCents: number };

export function paymentBalance(state: EntryFormState): PaymentBalance | null {
  if (!isSplitPayment(state)) return null;
  const itemsCents = sumParsed(state.items.map((item) => item.amount));
  if (itemsCents === null) return null;
  const paymentsCents = state.payments.reduce((total, payment) => {
    const cents = parseMoneyInput(payment.amount);
    return total + (cents !== null && cents > 0 ? cents : 0);
  }, 0);
  return { itemsCents, paymentsCents, differenceCents: itemsCents - paymentsCents };
}

export function balanceMessage(balance: PaymentBalance | null): string | null {
  if (!balance || balance.differenceCents === 0) return null;
  return balance.differenceCents > 0
    ? `Falta dividir ${formatCents(balance.differenceCents)}.`
    : `Os pagamentos passaram ${formatCents(-balance.differenceCents)} do total.`;
}

function fallbackDescription(names: string[]): string {
  return names.join(', ').slice(0, MAX_DESCRIPTION_LENGTH);
}

export function validateEntryForm(
  state: EntryFormState,
  categories: CategoryOption[],
  paymentMethods: readonly string[] = PAYMENT_METHODS,
): EntryFormResult {
  const errors: EntryFormErrors = {};
  const itemErrors: NonNullable<EntryFormErrors['items']> = {};
  const paymentErrors: NonNullable<EntryFormErrors['paymentLines']> = {};

  const items = state.items.map((line) => {
    const cents = parseMoneyInput(line.amount);
    const category = categories.find((option) => option.id === line.categoryId);
    const lineErrors: { amount?: string; categoryId?: string } = {};
    if (cents === null) lineErrors.amount = 'Informe um valor válido, como 150,00.';
    else if (cents <= 0) lineErrors.amount = 'O valor precisa ser maior que zero.';
    if (!category || category.direction !== state.entryType) lineErrors.categoryId = 'Escolha uma categoria.';
    if (Object.keys(lineErrors).length > 0) itemErrors[line.key] = lineErrors;
    return { line, cents, category };
  });
  if (Object.keys(itemErrors).length > 0) errors.items = itemErrors;
  if (mixesPersonal(items.map((item) => item.category))) errors.mixed = PERSONAL_MIXED_MESSAGE;

  const itemsCents = items.every((item) => item.cents !== null && item.cents > 0)
    ? items.reduce((total, item) => total + (item.cents as number), 0)
    : null;

  const split = isSplitPayment(state);
  const payments = state.payments.map((line) => {
    const lineErrors: { amount?: string; method?: string } = {};
    if (!paymentMethods.includes(line.method)) lineErrors.method = 'Escolha a forma de pagamento.';
    else if (line.method === BILL_ONLY_METHOD && paymentDateOf(state) !== null) lineErrors.method = BILL_PAID_MESSAGE;
    let cents: number | null = itemsCents;
    if (split) {
      cents = parseMoneyInput(line.amount);
      if (cents === null) lineErrors.amount = 'Informe um valor válido.';
      else if (cents <= 0) lineErrors.amount = 'O valor precisa ser maior que zero.';
    }
    if (Object.keys(lineErrors).length > 0) paymentErrors[line.key] = lineErrors;
    return { line, cents };
  });
  if (Object.keys(paymentErrors).length > 0) errors.paymentLines = paymentErrors;

  if (split && itemsCents !== null && !errors.paymentLines) {
    const paymentsCents = payments.reduce((total, payment) => total + (payment.cents as number), 0);
    if (paymentsCents !== itemsCents) {
      errors.payments = `Os pagamentos somam ${formatCents(paymentsCents)}, mas os itens somam ${formatCents(itemsCents)}.`;
    }
  }

  if (!isPlausibleDate(state.date)) errors.date = 'Informe uma data válida.';
  if (state.timing === 'other_day' && !isPlausibleDate(state.paymentDate)) {
    errors.paymentDate = 'Informe a data do pagamento.';
  }

  const description = state.description.trim();
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `Use no máximo ${MAX_DESCRIPTION_LENGTH} caracteres.`;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    payload: {
      description: description || fallbackDescription(items.map((item) => item.category!.name)),
      entry_type: state.entryType,
      competence_date: state.date,
      payment_date: paymentDateOf(state),
      items: items.map(({ line, cents, category }) => {
        const expenseType = state.entryType === 'outflow' ? line.expenseType || category!.expense_type || null : null;
        return {
          ...(line.id ? { id: line.id } : {}),
          category_id: category!.id,
          amount: centsToAmount(cents as number),
          ...(expenseType ? { expense_type: expenseType } : {}),
        };
      }),
      payments: payments.map(({ line, cents }) => paymentPayload(line, cents as number, state.entryType)),
    },
  };
}

function paymentPayload(line: PaymentLine, cents: number, entryType: EntryType): EntryPaymentPayload {
  const kind = cardKindOf(line.method);
  const installments = Number(line.installments);
  return {
    payment_method: line.method,
    amount: centsToAmount(cents),
    ...(entryType === 'inflow' && kind === 'credit' && installments >= 1 ? { card_installments: installments } : {}),
    ...(entryType === 'inflow' && kind && line.feeTableId ? { card_fee_table_id: line.feeTableId } : {}),
    ...(entryType === 'outflow' && line.savedCardId ? { saved_card_id: line.savedCardId } : {}),
  };
}

function isPlausibleDate(date: string): boolean {
  const year = Number(date.slice(0, 4));
  return isValidISODate(date) && year >= FIRST_YEAR && year <= LAST_YEAR;
}

function paymentDateOf(state: EntryFormState): string | null {
  if (state.timing === 'unpaid') return null;
  return state.timing === 'other_day' ? state.paymentDate : state.date;
}

const centsOf = (amount: number | string) => toCents(amount);

export function dateLabel(state: Pick<EntryFormState, 'entryType' | 'timing'>): string {
  if (state.timing === 'other_day') return state.entryType === 'inflow' ? 'Data da venda' : 'Data da despesa';
  if (state.timing === 'same_day') return 'Data';
  return state.entryType === 'inflow' ? 'Recebe em' : 'Vence em';
}

export function paymentDateLabel(entryType: EntryType): string {
  return entryType === 'inflow' ? 'Recebido em' : 'Pago em';
}

export function otherDayLabel(entryType: EntryType): string {
  return entryType === 'inflow' ? 'Recebido em outra data' : 'Pago em outra data';
}

export function sameDayLabel(entryType: EntryType): string {
  return entryType === 'inflow' ? 'Recebido no mesmo dia' : 'Pago no mesmo dia';
}

export function unpaidLabel(entryType: EntryType): string {
  return entryType === 'inflow' ? 'Ainda não recebido' : 'Ainda não pago';
}

export function paidLabel(entryType: EntryType): string {
  return entryType === 'inflow' ? 'Já foi recebido' : 'Já foi pago';
}

export function futurePaidHint(
  state: Pick<EntryFormState, 'entryType' | 'timing' | 'date' | 'paymentDate'>,
  today: string,
): string | undefined {
  if (state.timing === 'unpaid') return undefined;
  const paidOn = state.timing === 'other_day' ? state.paymentDate : state.date;
  if (!isValidISODate(paidOn) || paidOn <= today) return undefined;
  return `Data futura. Se ainda não aconteceu, use "${unpaidLabel(state.entryType)}".`;
}

export function isSameEntry(original: EntryGroupView, payload: EntryPayload): boolean {
  return (
    payload.description === original.description &&
    payload.entry_type === original.entry_type &&
    payload.competence_date === original.competence_date.slice(0, 10) &&
    payload.payment_date === (original.payment_date?.slice(0, 10) ?? null) &&
    payload.items.length === original.items.length &&
    payload.items.every((item, index) => {
      const stored = original.items[index];
      return (
        item.id === stored.id &&
        item.category_id === stored.category_id &&
        centsOf(item.amount) === centsOf(stored.amount) &&
        (item.expense_type ?? null) === (stored.expense_type ?? null)
      );
    }) &&
    payload.payments.length === original.payments.length &&
    payload.payments.every((payment, index) => {
      const stored = original.payments[index];
      return (
        payment.payment_method === stored.payment_method &&
        centsOf(payment.amount) === centsOf(stored.amount) &&
        (payment.card_installments ?? null) === (stored.card_installments ?? null) &&
        (payment.card_fee_table_id ?? null) === (stored.card_fee_table_id ?? null) &&
        (payment.saved_card_id ?? null) === (stored.saved_card_id ?? null)
      );
    })
  );
}

type DuplicateFields = Pick<EntryPayload, 'entry_type' | 'competence_date' | 'description' | 'items'>;

export function duplicateCheckBody(payload: DuplicateFields) {
  return {
    entry_type: payload.entry_type,
    competence_date: payload.competence_date,
    description: payload.description,
    items: payload.items.map((item) => ({ category_id: item.category_id, amount: item.amount })),
  };
}

export function payloadTotalCents(payload: Pick<EntryPayload, 'items'>): number {
  return payload.items.reduce((total, item) => total + Math.round(item.amount * 100), 0);
}

export function duplicateWarning(count: number, payload: DuplicateFields, categoryName?: string): string | null {
  if (count < 1) return null;
  const lead = count === 1 ? 'Já existe 1 lançamento igual ou parecido' : `Já existem ${count} lançamentos iguais ou parecidos`;
  const where =
    payload.items.length > 1 ? ` com os mesmos ${payload.items.length} itens` : categoryName ? ` em ${categoryName}` : '';
  return `${lead} de ${formatCents(payloadTotalCents(payload))}${where} no dia ${formatDate(payload.competence_date)}. Salvar mesmo assim?`;
}

export function duplicateFlag(count: number): string | null {
  if (count < 1) return null;
  return count === 1
    ? 'Parece repetido: igual ou parecido com 1 lançamento.'
    : `Parece repetido: igual ou parecido com ${count} lançamentos.`;
}

export interface EntryCategory extends CategoryOption {
  group_id: string;
  group_name: string;
}

export interface CategoryGroup {
  label: string;
  options: { value: string; label: string }[];
}

export function groupCategories(categories: EntryCategory[], entryType: EntryType): CategoryGroup[] {
  const groups = new Map<string, CategoryGroup>();
  for (const category of categories) {
    if (category.direction !== entryType) continue;
    if (!groups.has(category.group_id)) groups.set(category.group_id, { label: category.group_name, options: [] });
    groups.get(category.group_id)!.options.push({ value: category.id, label: category.name });
  }
  return Array.from(groups.values())
    .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
    .map((group) => ({ ...group, options: group.options.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR')) }));
}

export function itemsTotal(items: Pick<ItemLine, 'amount'>[]): number | null {
  let total = 0;
  for (const item of items) {
    const cents = parseMoneyInput(item.amount);
    if (cents === null || cents <= 0) return null;
    total += cents;
  }
  return total;
}

export function submitLabel(state: { saving: boolean; editing: boolean; feeChange: boolean; duplicate: boolean }): string {
  if (state.saving) return 'Salvando...';
  if (state.editing) return state.feeChange ? 'Salvar com a nova taxa' : 'Salvar alterações';
  return state.duplicate ? 'Salvar mesmo assim' : 'Salvar lançamento';
}
