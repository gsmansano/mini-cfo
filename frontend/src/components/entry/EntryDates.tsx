"use client";

import { Button } from '@/design-system/Button';
import { DateInput } from '@/design-system/DateInput';
import { Field } from '@/design-system/Field';
import { TOKENS } from '@/design-system/tokens';
import {
  dateLabel,
  futurePaidHint,
  otherDayLabel,
  paidLabel,
  paymentDateLabel,
  sameDayLabel,
  unpaidLabel,
  type EntryFormErrors,
  type EntryFormState,
  type PaymentTiming,
} from '@/lib/entryForm';
import { todayISO } from '@/lib/format';

interface EntryDatesProps {
  state: EntryFormState;
  errors: EntryFormErrors;
  disabled: boolean;
  onChange: (key: 'date' | 'paymentDate', value: string) => void;
  onTiming: (timing: PaymentTiming) => void;
}

export function EntryDates({ state, errors, disabled, onChange, onTiming }: EntryDatesProps) {
  return (
    <div className={TOKENS.entry.lines}>
      <Field
        label={dateLabel(state)}
        hint={state.timing === 'same_day' ? futurePaidHint(state, todayISO()) : undefined}
        error={errors.date}
        required
      >
        <DateInput value={state.date} onChange={(value) => onChange('date', value)} disabled={disabled} />
      </Field>
      {state.timing === 'other_day' && (
        <Field label={paymentDateLabel(state.entryType)} hint={futurePaidHint(state, todayISO())} error={errors.paymentDate} required>
          <DateInput value={state.paymentDate} onChange={(value) => onChange('paymentDate', value)} disabled={disabled} />
        </Field>
      )}
      <div className={TOKENS.entry.dateOptions}>
        {state.timing === 'same_day' ? (
          <>
            <Button type="button" variant="outline" size="sm" onClick={() => onTiming('unpaid')} disabled={disabled}>
              {unpaidLabel(state.entryType)}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => onTiming('other_day')} disabled={disabled}>
              {otherDayLabel(state.entryType)}
            </Button>
          </>
        ) : (
          <Button type="button" variant="outline" size="sm" onClick={() => onTiming('same_day')} disabled={disabled}>
            {state.timing === 'unpaid' ? paidLabel(state.entryType) : sameDayLabel(state.entryType)}
          </Button>
        )}
      </div>
    </div>
  );
}
