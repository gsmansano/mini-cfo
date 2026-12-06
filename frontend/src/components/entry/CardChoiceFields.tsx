"use client";

import { Field } from '@/design-system/Field';
import { Select, type SelectOption } from '@/design-system/Select';
import { TOKENS } from '@/design-system/tokens';
import type { PaymentLine } from '@/lib/entryForm';

const INSTALLMENT_OPTIONS: SelectOption[] = Array.from({ length: 12 }, (_, index) => ({
  value: String(index + 1),
  label: index === 0 ? 'À vista (1x)' : `${index + 1}x`,
}));

interface CardChoiceFieldsProps {
  line: PaymentLine;
  showInstallments: boolean;
  showTable: boolean;
  tableOptions: SelectOption[];
  defaultTableId: string | null;
  disabled: boolean;
  onChange: (changes: Partial<PaymentLine>) => void;
}

export function CardChoiceFields({
  line,
  showInstallments,
  showTable,
  tableOptions,
  defaultTableId,
  disabled,
  onChange,
}: CardChoiceFieldsProps) {
  if (!showInstallments && !showTable) return null;
  const tableValue = line.feeTableId || defaultTableId || tableOptions[0]?.value || '';
  return (
    <div className={TOKENS.entry.cardChoice}>
      {showInstallments && (
        <Field label="Vezes no cartão" hint="Só muda a taxa. A venda continua uma só.">
          <Select
            value={line.installments || '1'}
            options={INSTALLMENT_OPTIONS}
            onChange={(event) => onChange({ installments: event.target.value })}
            disabled={disabled}
          />
        </Field>
      )}
      {showTable && tableOptions.length > 0 && (
        <Field label="Tabela da maquininha">
          <Select
            value={tableValue}
            options={tableOptions}
            onChange={(event) => onChange({ feeTableId: event.target.value })}
            disabled={disabled}
          />
        </Field>
      )}
    </div>
  );
}
