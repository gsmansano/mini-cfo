"use client";

import { useMemo, useRef, useState } from 'react';
import { Button } from '@/design-system/Button';
import { Field } from '@/design-system/Field';
import { Input } from '@/design-system/Input';
import { Select, type SelectGroup } from '@/design-system/Select';
import { TOKENS } from '@/design-system/tokens';
import { EntryTypeToggle } from '@/components/entry/EntryTypeToggle';
import { ApiError } from '@/lib/api';
import type { EntryPayload, LedgerEntryView } from '@/lib/entries';
import {
  buildEntryChanges,
  duplicateWarning,
  emptyEntryForm,
  entryToFormState,
  MAX_DESCRIPTION_LENGTH,
  paymentMethodsFor,
  validateEntryForm,
  type CategoryOption,
  type EntryFormErrors,
  type EntryFormState,
} from '@/lib/entryForm';
import { describeError } from '@/lib/errors';
import { todayISO, type EntryType } from '@/lib/format';

export interface EntryCategory extends CategoryOption {
  macro_group: string;
}

interface QuickEntryFormProps {
  categories: EntryCategory[];
  categoriesLoading: boolean;
  editing: LedgerEntryView | null;
  onCreate: (payload: EntryPayload) => Promise<void>;
  onFindDuplicates?: (payload: EntryPayload) => Promise<number>;
  onUpdate: (entry: LedgerEntryView, changes: Partial<EntryPayload>) => Promise<void>;
  onCancelEdit: () => void;
}

function groupCategories(categories: EntryCategory[], entryType: EntryType): SelectGroup[] {
  const groups = new Map<string, SelectGroup>();
  for (const category of categories) {
    if (category.direction !== entryType) continue;
    const label = category.macro_group || 'Outros';
    if (!groups.has(label)) groups.set(label, { label, options: [] });
    groups.get(label)!.options.push({ value: category.id, label: category.name });
  }
  return Array.from(groups.values())
    .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
    .map((group) => ({ ...group, options: group.options.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR')) }));
}

export function QuickEntryForm({
  categories,
  categoriesLoading,
  editing,
  onCreate,
  onFindDuplicates,
  onUpdate,
  onCancelEdit,
}: QuickEntryFormProps) {
  const [state, setState] = useState<EntryFormState>(() =>
    editing ? entryToFormState(editing) : emptyEntryForm(todayISO()),
  );
  const [errors, setErrors] = useState<EntryFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);

  const paymentMethods = useMemo(() => paymentMethodsFor(editing?.payment_method), [editing]);
  const paymentOptions = useMemo(() => paymentMethods.map((method) => ({ value: method, label: method })), [paymentMethods]);
  const categoryGroups = useMemo(() => groupCategories(categories, state.entryType), [categories, state.entryType]);

  const update = <K extends keyof EntryFormState>(key: K, value: EntryFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    setDuplicate(null);
    if (key in errors) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const changeType = (entryType: EntryType) => {
    setDuplicate(null);
    setState((current) => {
      const category = categories.find((option) => option.id === current.categoryId);
      const categoryId = category && category.direction === entryType ? current.categoryId : '';
      return { ...current, entryType, categoryId };
    });
  };

  const showServerError = (error: unknown) => {
    if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') {
      const field = (error.details as { field?: string } | null)?.field;
      if (field === 'category_id' || field === 'entry_type') {
        setErrors((current) => ({ ...current, categoryId: 'Esta categoria não está disponível. Escolha outra.' }));
        return;
      }
    }
    setFormError(describeError(error));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const result = validateEntryForm(state, categories, paymentMethods);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setIsSaving(true);
    try {
      if (editing) {
        const changes = buildEntryChanges(editing, result.payload);
        if (Object.keys(changes).length === 0) {
          onCancelEdit();
          return;
        }
        await onUpdate(editing, changes);
        return;
      }
      if (!duplicate && onFindDuplicates) {
        const count = await onFindDuplicates(result.payload).catch(() => 0);
        const categoryName = categories.find((option) => option.id === result.payload.category_id)?.name;
        const warning = duplicateWarning(count, result.payload, categoryName);
        if (warning) {
          setDuplicate(warning);
          return;
        }
      }
      await onCreate(result.payload);
      setDuplicate(null);
      setState((current) => ({ ...current, amount: '', description: '' }));
      amountRef.current?.focus();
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
      : 'Escolha uma categoria';

  return (
    <form onSubmit={submit} noValidate className={TOKENS.entry.form}>
      <EntryTypeToggle value={state.entryType} onChange={changeType} disabled={isSaving} />

      <Field label="Valor (R$)" error={errors.amount} required>
        <Input
          ref={amountRef}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={state.amount}
          onChange={(event) => update('amount', event.target.value)}
          disabled={isSaving}
        />
      </Field>

      <Field label="Categoria" error={errors.categoryId} required>
        <Select
          value={state.categoryId}
          placeholder={categoryPlaceholder}
          groups={categoryGroups}
          onChange={(event) => update('categoryId', event.target.value)}
          disabled={isSaving || categoriesLoading}
        />
      </Field>

      <div className={TOKENS.entry.twoColumns}>
        <Field label="Data" error={errors.date} required>
          <Input
            type="date"
            value={state.date}
            min="2000-01-01"
            max="2099-12-31"
            onChange={(event) => update('date', event.target.value)}
            disabled={isSaving}
          />
        </Field>
        <Field label="Forma de pagamento" error={errors.paymentMethod} required>
          <Select
            value={state.paymentMethod}
            options={paymentOptions}
            onChange={(event) => update('paymentMethod', event.target.value)}
            disabled={isSaving}
          />
        </Field>
      </div>

      <Field label="Descrição" hint="Opcional. Se ficar em branco, usamos o nome da categoria." error={errors.description}>
        <Input
          type="text"
          maxLength={MAX_DESCRIPTION_LENGTH}
          value={state.description}
          onChange={(event) => update('description', event.target.value)}
          disabled={isSaving}
        />
      </Field>

      {duplicate && (
        <p role="alert" className={`${TOKENS.feedback.base} ${TOKENS.feedback.warning}`}>
          {duplicate}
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
          {isSaving ? 'Salvando...' : editing ? 'Salvar alterações' : duplicate ? 'Salvar mesmo assim' : 'Salvar lançamento'}
        </Button>
      </div>
    </form>
  );
}
