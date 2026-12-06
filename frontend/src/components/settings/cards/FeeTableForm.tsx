"use client";

import { useState } from 'react';
import { Button } from '@/design-system/Button';
import { Field } from '@/design-system/Field';
import { Input } from '@/design-system/Input';
import { TOKENS } from '@/design-system/tokens';
import type { FeeTableChange } from '@/hooks/useCardFees';
import { cardErrorMessage, INSTALLMENTS, isNameTaken, parseRate, rateInput, rateOf, type FeeTableView } from '@/lib/cardFees';
import { MAX_NAME_LENGTH, validateName } from '@/lib/categories';
import { RATE_ERROR, RateField } from './RateField';

interface FeeTableFormProps {
  table?: FeeTableView;
  submitLabel: string;
  intro?: React.ReactNode;
  onSave: (change: FeeTableChange) => Promise<void>;
  onCancel: () => void;
}

type Errors = { name?: string; debit?: string; credits: (string | undefined)[]; form?: string };

export function FeeTableForm({ table, submitLabel, intro, onSave, onCancel }: FeeTableFormProps) {
  const [name, setName] = useState(table?.name ?? '');
  const [debit, setDebit] = useState(table ? rateInput(table.debit_rate) : '');
  const [credits, setCredits] = useState(() =>
    INSTALLMENTS.map((installments) => {
      const rate = table ? rateOf(table, installments)?.rate : undefined;
      return rate === undefined ? '' : rateInput(rate);
    }),
  );
  const [errors, setErrors] = useState<Errors>({ credits: [] });
  const [saving, setSaving] = useState(false);
  const hasEstimates = table?.credit_rates.some((rate) => rate.is_estimate) ?? false;

  const setCredit = (index: number, value: string) =>
    setCredits((current) => current.map((item, position) => (position === index ? value : item)));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const debitRate = parseRate(debit);
    const creditRates = credits.map(parseRate);
    const next: Errors = {
      name: validateName(name) ?? undefined,
      debit: debitRate === null ? RATE_ERROR : undefined,
      credits: creditRates.map((rate) => (rate === null ? RATE_ERROR : undefined)),
    };
    setErrors(next);
    if (next.name || debitRate === null || creditRates.some((rate) => rate === null)) return;
    setSaving(true);
    try {
      await onSave({ name: name.trim(), debit_rate: debitRate, credit_rates: creditRates as number[] });
    } catch (cause) {
      const message = cardErrorMessage(cause, 'table');
      setErrors({ credits: [], ...(isNameTaken(cause) ? { name: message } : { form: message }) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className={TOKENS.settings.form}>
      {intro}
      <div className={TOKENS.settings.rateFields}>
        <Field label="Nome da tabela" error={errors.name} hint="Ex.: Visa e Master, Elo, Maquininha 2" required>
          <Input
            type="text"
            autoFocus
            maxLength={MAX_NAME_LENGTH}
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={saving}
          />
        </Field>
        <RateField label="Débito (%)" value={debit} error={errors.debit} disabled={saving} onChange={setDebit} />
      </div>
      <div className={TOKENS.settings.rateGrid}>
        {INSTALLMENTS.map((installments, index) => (
          <RateField
            key={installments}
            compact
            label={installments === 1 ? 'Crédito 1x' : `${installments}x`}
            value={credits[index]}
            error={errors.credits[index]}
            disabled={saving}
            onChange={(value) => setCredit(index, value)}
          />
        ))}
      </div>
      {hasEstimates && (
        <p className={TOKENS.settings.hint}>
          Algumas taxas vieram das estimativas do modo simples. Confira com a sua maquininha e salve para torná-las exatas.
        </p>
      )}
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
