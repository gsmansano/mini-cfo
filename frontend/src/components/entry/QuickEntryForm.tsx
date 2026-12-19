"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/design-system/Button';
import { Field } from '@/design-system/Field';
import { Input } from '@/design-system/Input';
import { TOKENS } from '@/design-system/tokens';
import { EntryDates } from '@/components/entry/EntryDates';
import { EntryTypeToggle } from '@/components/entry/EntryTypeToggle';
import { ItemLines } from '@/components/entry/ItemLines';
import { PaymentLines } from '@/components/entry/PaymentLines';
import { ScheduleFields } from '@/components/entry/ScheduleFields';
import { useCardChoices } from '@/hooks/useCardChoices';
import { entryFormErrorOf, feeChangeMessage, type FeeChange } from '@/lib/entryErrors';
import type { EntryGroupView, EntryPayload } from '@/lib/entries';
import {
  balanceMessage,
  categoryExpenseType,
  dayEntryForm,
  duplicateWarning,
  emptyEntryForm,
  emptyItemLine,
  emptyPaymentLine,
  entryToFormState,
  groupCategories,
  isSameEntry,
  isSplitPayment,
  itemsTotal,
  MAX_DESCRIPTION_LENGTH,
  paymentBalance,
  paymentMethodsFor,
  submitLabel,
  timingAfterSave,
  validateEntryForm,
  withEntryType,
  withMethodValue,
  type EntryCategory,
  type EntryFormErrors,
  type EntryFormState,
  type ItemLine,
  type PaymentLine,
  type PaymentTiming,
} from '@/lib/entryForm';
import { todayISO, type EntryType } from '@/lib/format';
import {
  emptySchedule,
  itemAmountLabel,
  scheduleToggleLabel,
  validateSchedule,
  withInstallmentLines,
  type ScheduleErrors,
  type ScheduleState,
} from '@/lib/schedule';
import { keptCategoryOptions } from '@/lib/categories';
import { useRole } from '@/state/session';

interface QuickEntryFormProps {
  categories: EntryCategory[];
  categoriesLoading: boolean;
  editing: EntryGroupView | null;
  title?: string;
  day?: string;
  onCreate: (payload: EntryPayload) => Promise<void>;
  onFindDuplicates?: (payload: EntryPayload) => Promise<number>;
  onUpdate: (entry: EntryGroupView, payload: EntryPayload) => Promise<void>;
  onCancelEdit: () => void;
}

export function QuickEntryForm({
  categories,
  categoriesLoading,
  editing,
  title,
  day,
  onCreate,
  onFindDuplicates,
  onUpdate,
  onCancelEdit,
}: QuickEntryFormProps) {
  const [state, setState] = useState<EntryFormState>(() =>
    editing ? entryToFormState(editing) : day ? dayEntryForm(day, todayISO()) : emptyEntryForm(todayISO()),
  );
  const [errors, setErrors] = useState<EntryFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<string | null>(null);
  const [feeChange, setFeeChange] = useState<FeeChange | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [schedule, setSchedule] = useState<ScheduleState | null>(null);
  const [scheduleErrors, setScheduleErrors] = useState<ScheduleErrors>({});
  const descriptionRef = useRef<HTMLInputElement>(null);
  const { role } = useRole();
  const allowRecurring = role === 'owner';

  const paymentMethods = useMemo(
    () => paymentMethodsFor(editing?.payments.map((payment) => payment.payment_method)),
    [editing],
  );
  const paymentOptions = useMemo(() => paymentMethods.map((method) => ({ value: method, label: method })), [paymentMethods]);
  const categoryGroups = useMemo(() => {
    const groups = groupCategories(categories, state.entryType);
    if (!editing || editing.entry_type !== state.entryType) return groups;
    const kept = keptCategoryOptions(editing.items, new Set(categories.map((category) => category.id.toLowerCase())));
    return kept.length > 0 ? [...groups, { label: 'Excluídas', options: kept }] : groups;
  }, [categories, state.entryType, editing]);
  const cardChoices = useCardChoices(editing, state.entryType);
  const split = isSplitPayment(state);
  const balance = balanceMessage(paymentBalance(state));
  const totalCents = useMemo(() => itemsTotal(state.items), [state.items]);

  useEffect(() => {
    setSchedule((current) => (current ? withInstallmentLines(current, totalCents, state.date) : current));
  }, [totalCents, state.date]);

  const changeSchedule = (next: ScheduleState | null) => {
    setDuplicate(null);
    setScheduleErrors({});
    setSchedule(next ? withInstallmentLines(next, totalCents, state.date) : null);
  };

  const edit = (change: (current: EntryFormState) => EntryFormState, clear: (current: EntryFormErrors) => EntryFormErrors) => {
    setState(change);
    setDuplicate(null);
    setFeeChange(null);
    setErrors(clear);
  };

  const updateField = <K extends 'description' | 'date' | 'paymentDate'>(key: K, value: EntryFormState[K]) =>
    edit(
      (current) => ({ ...current, [key]: value }),
      (current) => ({ ...current, [key]: undefined }),
    );

  const updateItem = (key: string, changes: Partial<ItemLine>) =>
    edit(
      (current) => ({
        ...current,
        items: current.items.map((item) => {
          if (item.key !== key) return item;
          const typed = changes.categoryId !== undefined ? { expenseType: categoryExpenseType(changes.categoryId, categories) } : {};
          return { ...item, ...changes, ...typed };
        }),
      }),
      (current) => ({ ...current, payments: undefined, items: { ...current.items, [key]: {} } }),
    );

  const updatePayment = (key: string, changes: Partial<PaymentLine>) =>
    edit(
      (current) => ({
        ...current,
        payments: current.payments.map((payment) => (payment.key === key ? { ...payment, ...changes } : payment)),
      }),
      (current) => ({ ...current, payments: undefined, paymentLines: { ...current.paymentLines, [key]: {} } }),
    );

  const changePaymentMethod = (key: string, value: string) =>
    edit(
      (current) => ({
        ...current,
        payments: current.payments.map((payment) =>
          payment.key === key ? withMethodValue(payment, value, cardChoices.cardOptions) : payment,
        ),
      }),
      (current) => ({ ...current, payments: undefined, paymentLines: { ...current.paymentLines, [key]: {} } }),
    );

  const setTiming = (timing: PaymentTiming) =>
    edit(
      (current) => ({
        ...current,
        timing,
        paymentDate: timing === 'other_day' && !current.paymentDate ? todayISO() : current.paymentDate,
      }),
      (current) => ({ ...current, paymentDate: undefined }),
    );

  const addItem = () => edit((current) => ({ ...current, items: [...current.items, emptyItemLine()] }), (current) => current);

  const removeItem = (key: string) =>
    edit(
      (current) => ({ ...current, items: current.items.filter((item) => item.key !== key) }),
      (current) => ({ ...current, payments: undefined }),
    );

  const addPayment = () =>
    edit(
      (current) => {
        const unused = paymentMethods.find((method) => !current.payments.some((payment) => payment.method === method));
        return { ...current, payments: [...current.payments, emptyPaymentLine(unused ?? paymentMethods[0])] };
      },
      (current) => ({ ...current, payments: undefined }),
    );

  const removePayment = (key: string) =>
    edit(
      (current) => ({ ...current, payments: current.payments.filter((payment) => payment.key !== key) }),
      (current) => ({ ...current, payments: undefined }),
    );

  const changeType = (entryType: EntryType) => {
    setDuplicate(null);
    setFeeChange(null);
    setState((current) => ({
      ...current,
      entryType,
      payments: current.payments.map((payment) => withEntryType(payment, entryType)),
      items: current.items.map((item) => {
        const category = categories.find((option) => option.id === item.categoryId);
        return category && category.direction === entryType ? item : { ...item, categoryId: '', expenseType: '' };
      }),
    }));
  };

  const showServerError = (error: unknown) => {
    const outcome = entryFormErrorOf(error);
    if (outcome.kind === 'fee_change') setFeeChange(outcome.change);
    else if (outcome.kind === 'payments') setErrors((current) => ({ ...current, payments: outcome.message }));
    else setFormError(outcome.message);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const result = validateEntryForm(state, categories, paymentMethods);
    const scheduled =
      schedule && !editing
        ? validateSchedule(schedule, {
            totalCents,
            entryDate: state.date,
            itemCount: state.items.length,
            paymentCount: state.payments.length,
          })
        : null;
    setScheduleErrors(scheduled && !scheduled.ok ? scheduled.errors : {});
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    if (scheduled && !scheduled.ok) {
      setErrors({});
      return;
    }
    if (scheduled) result.payload.schedule = scheduled.schedule;
    setErrors({});
    setIsSaving(true);
    try {
      if (editing) {
        if (isSameEntry(editing, result.payload)) {
          onCancelEdit();
          return;
        }
        await onUpdate(editing, feeChange ? { ...result.payload, confirm_fee_change: true } : result.payload);
        return;
      }
      if (!duplicate && onFindDuplicates) {
        const count = await onFindDuplicates(result.payload).catch(() => 0);
        const categoryName = categories.find((option) => option.id === result.payload.items[0].category_id)?.name;
        const warning = duplicateWarning(count, result.payload, categoryName);
        if (warning) {
          setDuplicate(warning);
          return;
        }
      }
      await onCreate(result.payload);
      setDuplicate(null);
      setSchedule(null);
      setState((current) => ({
        ...current,
        description: '',
        timing: timingAfterSave(current.date, todayISO(), Boolean(day)),
        paymentDate: '',
        items: [emptyItemLine()],
        payments: [emptyPaymentLine(current.payments[0]?.method)],
      }));
      descriptionRef.current?.focus();
    } catch (error) {
      showServerError(error);
    } finally {
      setIsSaving(false);
    }
  };

  const categoryPlaceholder = categoriesLoading
    ? 'Carregando categorias...'
    : categoryGroups.length === 0
      ? 'Nenhuma categoria disponível'
      : 'Escolha ou digite para buscar';

  return (
    <form onSubmit={submit} noValidate className={TOKENS.entry.form}>
      <div className={title ? TOKENS.entry.formHeader : TOKENS.entry.formHeaderEnd}>
        {title && <h2 className={TOKENS.entry.formTitle}>{title}</h2>}
        <EntryTypeToggle value={state.entryType} onChange={changeType} disabled={isSaving} />
      </div>

      <Field label="Descrição" hint="Opcional. Se ficar em branco, usamos o nome da categoria." error={errors.description}>
        <Input
          ref={descriptionRef}
          type="text"
          maxLength={MAX_DESCRIPTION_LENGTH}
          value={state.description}
          onChange={(event) => updateField('description', event.target.value)}
          disabled={isSaving}
        />
      </Field>

      <ItemLines
        entryType={state.entryType}
        items={state.items}
        errors={errors.items}
        categoryGroups={categoryGroups}
        categoryPlaceholder={categoryPlaceholder}
        disabled={isSaving}
        categoriesDisabled={categoriesLoading}
        amountLabel={editing ? undefined : itemAmountLabel(schedule)}
        onChange={updateItem}
        onAdd={addItem}
        onRemove={removeItem}
      />

      <div className={split ? TOKENS.entry.form : TOKENS.entry.twoColumns}>
        <EntryDates state={state} errors={errors} disabled={isSaving} onChange={updateField} onTiming={setTiming} />
        <PaymentLines
          payments={state.payments}
          errors={errors.paymentLines}
          totalError={errors.payments}
          balance={balance}
          options={paymentOptions}
          cards={cardChoices.choices}
          disabled={isSaving}
          onChange={updatePayment}
          onMethodChange={changePaymentMethod}
          onAdd={addPayment}
          onRemove={removePayment}
        />
      </div>

      {!editing &&
        (schedule ? (
          <ScheduleFields
            state={schedule}
            errors={scheduleErrors}
            entryType={state.entryType}
            totalCents={totalCents}
            startDate={state.date}
            firstPaid={state.timing !== 'unpaid'}
            allowRecurring={allowRecurring}
            disabled={isSaving}
            onChange={changeSchedule}
            onRecalculate={() => changeSchedule({ ...schedule, customized: false })}
            onClose={() => changeSchedule(null)}
          />
        ) : (
          <button
            type="button"
            className={TOKENS.schedule.closed}
            aria-expanded={false}
            onClick={() => changeSchedule(emptySchedule(allowRecurring ? 'recurring' : 'installments'))}
            disabled={isSaving}
          >
            <span>{scheduleToggleLabel(state.entryType, allowRecurring)}</span>
            <span aria-hidden="true" className={TOKENS.schedule.closedSign}>
              +
            </span>
          </button>
        ))}

      {feeChange && (
        <p role="alert" className={`${TOKENS.feedback.base} ${TOKENS.feedback.warning}`}>
          {feeChangeMessage(feeChange)}
        </p>
      )}

      {duplicate && (
        <p role="alert" className={`${TOKENS.feedback.base} ${TOKENS.feedback.warning}`}>
          {duplicate}
        </p>
      )}

      {errors.mixed && (
        <p role="alert" className={`${TOKENS.feedback.base} ${TOKENS.feedback.error}`}>
          {errors.mixed}
        </p>
      )}

      {formError && (
        <p role="alert" className={`${TOKENS.feedback.base} ${TOKENS.feedback.error}`}>
          {formError}
        </p>
      )}

      <div className={TOKENS.entry.actions}>
        {editing && (
          <Button type="button" variant="outline" size="lg" fullWidth onClick={onCancelEdit} disabled={isSaving}>
            Cancelar edição
          </Button>
        )}
        <Button type="submit" size="lg" fullWidth disabled={isSaving || categoriesLoading}>
          {submitLabel({ saving: isSaving, editing: Boolean(editing), feeChange: Boolean(feeChange), duplicate: Boolean(duplicate) })}
        </Button>
      </div>
    </form>
  );
}
