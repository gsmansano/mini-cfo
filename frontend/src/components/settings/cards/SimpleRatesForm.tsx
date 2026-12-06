"use client";

import { useState } from 'react';
import { Button } from '@/design-system/Button';
import { TOKENS } from '@/design-system/tokens';
import type { SimpleRates } from '@/hooks/useCardFees';
import { cardErrorMessage, ESTIMATE_WARNING, formatRate, interpolateRates, parseRate, rateInput, rateOf, type FeeTableView } from '@/lib/cardFees';
import { RATE_ERROR, RateField } from './RateField';

interface SimpleRatesFormProps {
  table?: FeeTableView;
  submitLabel: string;
  intro?: React.ReactNode;
  onSave: (rates: SimpleRates) => Promise<void>;
  onCancel: () => void;
}

type Errors = { debit?: string; first?: string; last?: string; form?: string };

const initial = (table: FeeTableView | undefined, pick: (table: FeeTableView) => number | undefined) => {
  const value = table ? pick(table) : undefined;
  return value === undefined ? '' : rateInput(value);
};

export function SimpleRatesForm({ table, submitLabel, intro, onSave, onCancel }: SimpleRatesFormProps) {
  const [debit, setDebit] = useState(() => initial(table, (t) => t.debit_rate));
  const [first, setFirst] = useState(() => initial(table, (t) => rateOf(t, 1)?.rate));
  const [last, setLast] = useState(() => initial(table, (t) => rateOf(t, 12)?.rate));
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const firstRate = parseRate(first);
  const lastRate = parseRate(last);
  const preview = firstRate !== null && lastRate !== null ? interpolateRates(firstRate, lastRate).slice(1, 11) : null;

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const debitRate = parseRate(debit);
    const next: Errors = {
      debit: debitRate === null ? RATE_ERROR : undefined,
      first: firstRate === null ? RATE_ERROR : undefined,
      last: lastRate === null ? RATE_ERROR : undefined,
    };
    setErrors(next);
    if (debitRate === null || firstRate === null || lastRate === null) return;
    setSaving(true);
    try {
      await onSave({ debit_rate: debitRate, credit_1x_rate: firstRate, credit_12x_rate: lastRate });
    } catch (cause) {
      setErrors({ form: cardErrorMessage(cause) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className={TOKENS.settings.form}>
      {intro}
      <div className={TOKENS.settings.rateFields}>
        <RateField label="Débito (%)" value={debit} error={errors.debit} disabled={saving} autoFocus onChange={setDebit} />
        <RateField label="Crédito à vista, 1x (%)" value={first} error={errors.first} disabled={saving} onChange={setFirst} />
        <RateField label="Crédito em 12x (%)" value={last} error={errors.last} disabled={saving} onChange={setLast} />
      </div>
      <div className={`${TOKENS.feedback.base} ${TOKENS.feedback.warning}`}>
        <p>{ESTIMATE_WARNING}</p>
        {preview && (
          <p className={`${TOKENS.settings.rateList} mt-2`}>
            {preview.map((rate, index) => (
              <span key={index}>{`${index + 2}x ≈ ${formatRate(rate)}`}</span>
            ))}
          </p>
        )}
      </div>
      {errors.form && (
        <p role="alert" className={TOKENS.settings.error}>
          {errors.form}
        </p>
      )}
      <div className={TOKENS.settings.actions}>
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? 'Salvando...' : submitLabel}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
