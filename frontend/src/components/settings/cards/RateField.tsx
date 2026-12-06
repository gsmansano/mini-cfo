"use client";

import { Field } from '@/design-system/Field';
import { Input } from '@/design-system/Input';
import { TOKENS } from '@/design-system/tokens';

interface RateFieldProps {
  label: string;
  value: string;
  error?: string | null;
  disabled?: boolean;
  compact?: boolean;
  autoFocus?: boolean;
  onChange: (value: string) => void;
}

export const RATE_ERROR = 'Use um número de 0 a 30, com até 3 casas (ex.: 3,49).';

export function RateField({ label, value, error, disabled, compact, autoFocus, onChange }: RateFieldProps) {
  return (
    <Field label={label} error={error} required>
      <Input
        type="text"
        inputMode="decimal"
        autoFocus={autoFocus}
        placeholder="0,00 %"
        value={value}
        className={compact ? TOKENS.settings.rateInput : ''}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      />
    </Field>
  );
}
