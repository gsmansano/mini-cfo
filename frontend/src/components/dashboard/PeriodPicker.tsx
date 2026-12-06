"use client";

import { Field } from '@/design-system/Field';
import { DateInput } from '@/design-system/DateInput';
import { Select } from '@/design-system/Select';
import { TOKENS } from '@/design-system/tokens';
import { FIRST_YEAR, LAST_YEAR, MONTH_NAMES, yearOptions } from '@/lib/calendar';
import { PERIOD_OPTIONS, rangeError, type PeriodChoice, type PeriodSelection } from '@/lib/dashboard';

interface PeriodPickerProps {
  selection: PeriodSelection;
  today: string;
  onChange: (next: PeriodSelection) => void;
  caption?: string;
}

export function PeriodPicker({ selection, today, onChange, caption }: PeriodPickerProps) {
  const set = (patch: Partial<PeriodSelection>) => onChange({ ...selection, ...patch });
  const years = yearOptions(today, selection.year).map((year) => ({ value: String(year), label: String(year) }));
  const months = MONTH_NAMES.map((name, index) => ({ value: String(index + 1), label: name }));
  const error = selection.choice === 'range' ? rangeError(selection.from, selection.to) : null;
  const dateBounds = { min: `${FIRST_YEAR}-01-01`, max: `${LAST_YEAR}-12-31` };

  return (
    <div className={TOKENS.dashboard.periodRow}>
      <Field label="Período" className={TOKENS.dashboard.periodMain}>
        <Select
          value={selection.choice}
          options={PERIOD_OPTIONS}
          onChange={(event) => set({ choice: event.target.value as PeriodChoice })}
        />
      </Field>
      {selection.choice === 'month' && (
        <Field label="Mês" className={TOKENS.dashboard.periodPart}>
          <Select value={String(selection.month)} options={months} onChange={(event) => set({ month: Number(event.target.value) })} />
        </Field>
      )}
      {(selection.choice === 'month' || selection.choice === 'year') && (
        <Field label="Ano" className={TOKENS.dashboard.periodPart}>
          <Select value={String(selection.year)} options={years} onChange={(event) => set({ year: Number(event.target.value) })} />
        </Field>
      )}
      {selection.choice === 'range' && (
        <>
          <Field label="De" className={TOKENS.dashboard.periodPart}>
            <DateInput value={selection.from} {...dateBounds} onChange={(value) => set({ from: value })} />
          </Field>
          <Field label="Até" error={error} className={TOKENS.dashboard.periodPart}>
            <DateInput value={selection.to} {...dateBounds} onChange={(value) => set({ to: value })} />
          </Field>
        </>
      )}
      {caption && <p className={TOKENS.dashboard.caption}>{caption}</p>}
    </div>
  );
}
