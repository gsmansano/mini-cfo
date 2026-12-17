"use client";

import { useState } from 'react';
import { Button } from '@/design-system/Button';
import { Field } from '@/design-system/Field';
import { Input } from '@/design-system/Input';
import { Select } from '@/design-system/Select';
import { TOKENS } from '@/design-system/tokens';
import type { CategoryChange } from '@/hooks/useCategoryManagement';
import { ApiError } from '@/lib/api';
import { categoryErrorMessage, MAX_NAME_LENGTH, validateName, type ManagedCategory, type ManagedGroup } from '@/lib/categories';
import { EXPENSE_TYPE_HINT, EXPENSE_TYPE_LABELS, EXPENSE_TYPES, type ExpenseType } from '@/lib/entries';
import type { EntryType } from '@/lib/format';

interface CategoryFormProps {
  direction: EntryType;
  groups: ManagedGroup[];
  groupId: string;
  category?: ManagedCategory;
  onSave: (change: CategoryChange) => Promise<void>;
  onCancel: () => void;
}

type Errors = { name?: string; type?: string; form?: string };

const TYPE_OPTIONS = EXPENSE_TYPES.map((type) => ({ value: type, label: EXPENSE_TYPE_LABELS[type] }));

function reasonOf(error: unknown): string | undefined {
  if (!(error instanceof ApiError) || typeof error.details !== 'object' || error.details === null) return undefined;
  return (error.details as { reason?: string }).reason;
}

export function CategoryForm({ direction, groups, groupId: initialGroupId, category, onSave, onCancel }: CategoryFormProps) {
  const [name, setName] = useState(category?.name ?? '');
  const [groupId, setGroupId] = useState(category?.group_id ?? initialGroupId);
  const [expenseType, setExpenseType] = useState<ExpenseType | ''>(category?.expense_type ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const isExpense = direction === 'outflow';
  const groupOptions = groups.map((group) => ({ value: group.id, label: group.name }));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const next: Errors = {};
    const invalidName = validateName(name);
    if (invalidName) next.name = invalidName;
    if (isExpense && !expenseType) next.type = 'Escolha o tipo da despesa.';
    setErrors(next);
    if (next.name || next.type) return;
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        group_id: groupId,
        ...(isExpense && expenseType ? { expense_type: expenseType } : {}),
      });
    } catch (cause) {
      const message = categoryErrorMessage(cause, 'category');
      setErrors(reasonOf(cause) === 'name_taken' ? { name: message } : { form: message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className={TOKENS.settings.form}>
      <div className={TOKENS.settings.fields}>
        <Field label="Nome" error={errors.name} required>
          <Input
            type="text"
            autoFocus
            maxLength={MAX_NAME_LENGTH}
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={saving}
          />
        </Field>
        <Field label="Grupo" required>
          <Select value={groupId} options={groupOptions} onChange={(event) => setGroupId(event.target.value)} disabled={saving} />
        </Field>
        {isExpense && (
          <Field label="Tipo" error={errors.type} hint={`${EXPENSE_TYPE_HINT} Sugerido ao lançar; dá para mudar em cada lançamento.`} required>
            <Select
              value={expenseType}
              placeholder="Escolha"
              options={TYPE_OPTIONS}
              onChange={(event) => setExpenseType(event.target.value as ExpenseType)}
              disabled={saving}
            />
          </Field>
        )}
      </div>
      {category && (
        <p className={TOKENS.settings.hint}>
          Mudar o nome muda também nos lançamentos antigos. Mudar o tipo vale só para os próximos lançamentos.
        </p>
      )}
      {errors.form && (
        <p role="alert" className={TOKENS.settings.error}>
          {errors.form}
        </p>
      )}
      <div className={TOKENS.settings.actions}>
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? 'Salvando...' : category ? 'Salvar' : 'Criar categoria'}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
