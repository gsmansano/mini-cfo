"use client";

import { Button } from '@/design-system/Button';
import { Field } from '@/design-system/Field';
import { Input } from '@/design-system/Input';
import { Select, type SelectGroup } from '@/design-system/Select';
import { TOKENS } from '@/design-system/tokens';
import { MAX_ITEM_LINES, type EntryFormErrors, type ItemLine } from '@/lib/entryForm';
import { formatCents, parseMoneyInput } from '@/lib/format';

interface ItemLinesProps {
  items: ItemLine[];
  errors: EntryFormErrors['items'];
  categoryGroups: SelectGroup[];
  categoryPlaceholder: string;
  disabled: boolean;
  categoriesDisabled: boolean;
  onChange: (key: string, changes: Partial<ItemLine>) => void;
  onAdd: () => void;
  onRemove: (key: string) => void;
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
  items,
  errors,
  categoryGroups,
  categoryPlaceholder,
  disabled,
  categoriesDisabled,
  onChange,
  onAdd,
  onRemove,
}: ItemLinesProps) {
  const several = items.length > 1;
  const total = several ? itemsTotal(items) : null;

  return (
    <fieldset className={TOKENS.entry.lines}>
      {several && <legend className={TOKENS.forms.label}>Itens</legend>}
      {items.map((item, index) => (
        <div key={item.key} className={several ? TOKENS.entry.lineRow : TOKENS.entry.lineRowSingle}>
          <Field
            label={several ? `Categoria do item ${index + 1}` : 'Categoria'}
            error={errors?.[item.key]?.categoryId}
            required
          >
            <Select
              value={item.categoryId}
              placeholder={categoryPlaceholder}
              groups={categoryGroups}
              onChange={(event) => onChange(item.key, { categoryId: event.target.value })}
              disabled={disabled || categoriesDisabled}
            />
          </Field>
          <Field label="Valor (R$)" error={errors?.[item.key]?.amount} required>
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
    </fieldset>
  );
}
