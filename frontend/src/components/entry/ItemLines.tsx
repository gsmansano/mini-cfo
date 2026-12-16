"use client";

import { Button } from '@/design-system/Button';
import { Field } from '@/design-system/Field';
import { Input } from '@/design-system/Input';
import { SearchSelect } from '@/design-system/SearchSelect';
import { Select, type SelectGroup } from '@/design-system/Select';
import { TOKENS } from '@/design-system/tokens';
import { EXPENSE_TYPE_HINT, EXPENSE_TYPE_LABELS, EXPENSE_TYPES, type ExpenseType } from '@/lib/entries';
import { MAX_ITEM_LINES, type EntryFormErrors, type ItemLine } from '@/lib/entryForm';
import { formatCents, parseMoneyInput, type EntryType } from '@/lib/format';

interface ItemLinesProps {
  entryType: EntryType;
  items: ItemLine[];
  errors: EntryFormErrors['items'];
  categoryGroups: SelectGroup[];
  categoryPlaceholder: string;
  disabled: boolean;
  categoriesDisabled: boolean;
  amountLabel?: string;
  onChange: (key: string, changes: Partial<ItemLine>) => void;
  onAdd: () => void;
  onRemove: (key: string) => void;
}

const EXPENSE_TYPE_OPTIONS = EXPENSE_TYPES.map((type) => ({ value: type, label: EXPENSE_TYPE_LABELS[type] }));

function rowClass(several: boolean, typed: boolean): string {
  if (typed) return several ? TOKENS.entry.lineRowTyped : TOKENS.entry.lineRowTypedSingle;
  return several ? TOKENS.entry.lineRow : TOKENS.entry.lineRowSingle;
}

function itemsTotal(items: ItemLine[]): string | null {
  let total = 0;
  for (const item of items) {
    const cents = parseMoneyInput(item.amount);
    if (cents === null || cents <= 0) return null;
    total += cents;
  }
  return formatCents(total);
}

export function ItemLines({
  entryType,
  items,
  errors,
  categoryGroups,
  categoryPlaceholder,
  disabled,
  categoriesDisabled,
  onChange,
  onAdd,
  onRemove,
  amountLabel = 'Valor (R$)',
}: ItemLinesProps) {
  const several = items.length > 1;
  const total = several ? itemsTotal(items) : null;
  const typed = entryType === 'outflow';

  return (
    <fieldset className={TOKENS.entry.lines}>
      {several && <legend className={TOKENS.forms.label}>Itens</legend>}
      {items.map((item, index) => (
        <div key={item.key} className={rowClass(several, typed)}>
          <Field
            label={several ? `Categoria do item ${index + 1}` : 'Categoria'}
            error={errors?.[item.key]?.categoryId}
            className={typed ? TOKENS.entry.lineCategoryTyped : ''}
            required
          >
            <SearchSelect
              value={item.categoryId}
              placeholder={categoryPlaceholder}
              groups={categoryGroups}
              emptyText="Nenhuma categoria com esse nome."
              onChange={(categoryId) => onChange(item.key, { categoryId })}
              disabled={disabled || categoriesDisabled}
            />
          </Field>
          {typed && (
            <Field label="Tipo de despesa">
              <Select
                value={item.expenseType}
                placeholder="Tipo"
                options={EXPENSE_TYPE_OPTIONS}
                onChange={(event) => onChange(item.key, { expenseType: event.target.value as ExpenseType })}
                disabled={disabled || !item.categoryId}
              />
            </Field>
          )}
          <Field label={amountLabel} error={errors?.[item.key]?.amount} required>
            <Input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              value={item.amount}
              onChange={(event) => onChange(item.key, { amount: event.target.value })}
              disabled={disabled}
            />
          </Field>
          {several && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={TOKENS.entry.lineRemove}
              aria-label={`Remover item ${index + 1}`}
              onClick={() => onRemove(item.key)}
              disabled={disabled}
            >
              Remover
            </Button>
          )}
        </div>
      ))}
      <div className={TOKENS.entry.lineFooter}>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onAdd}
          disabled={disabled || items.length >= MAX_ITEM_LINES}
        >
          + Adicionar item
        </Button>
        {several && <span className={TOKENS.entry.lineTotal}>Total: {total ?? '—'}</span>}
      </div>
      {typed && <p className={TOKENS.forms.hint}>{EXPENSE_TYPE_HINT}</p>}
    </fieldset>
  );
}
