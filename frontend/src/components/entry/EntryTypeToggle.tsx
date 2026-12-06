"use client";

import { TOKENS } from '@/design-system/tokens';
import { ENTRY_TYPE_LABELS } from '@/lib/entries';
import type { EntryType } from '@/lib/format';

const TYPES: EntryType[] = ['inflow', 'outflow'];

const ACTIVE: Record<EntryType, string> = {
  inflow: TOKENS.entry.typeInflowActive,
  outflow: TOKENS.entry.typeOutflowActive,
};

interface EntryTypeToggleProps {
  value: EntryType;
  onChange: (value: EntryType) => void;
  disabled?: boolean;
}

export function EntryTypeToggle({ value, onChange, disabled = false }: EntryTypeToggleProps) {
  return (
    <div role="group" aria-label="Tipo de lançamento" className={TOKENS.entry.typeToggle}>
      {TYPES.map((type) => (
        <button
          key={type}
          type="button"
          disabled={disabled}
          aria-pressed={value === type}
          onClick={() => onChange(type)}
          className={`${TOKENS.entry.typeOption} ${value === type ? ACTIVE[type] : TOKENS.entry.typeIdle}`}
        >
          {ENTRY_TYPE_LABELS[type]}
        </button>
      ))}
    </div>
  );
}
