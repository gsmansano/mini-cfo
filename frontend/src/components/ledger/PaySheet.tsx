"use client";

import { useState } from 'react';
import { Button } from '@/design-system/Button';
import { DateInput } from '@/design-system/DateInput';
import { Field } from '@/design-system/Field';
import { Input } from '@/design-system/Input';
import { Select } from '@/design-system/Select';
import { TOKENS } from '@/design-system/tokens';
import { feeChangeMessage, type FeeChange } from '@/lib/entryErrors';
import type { EntryGroupView } from '@/lib/entries';
import { paymentDateLabel } from '@/lib/entryForm';
import { todayISO } from '@/lib/format';
import {
  canChangeOnPay,
  estimatePlaceholder,
  payMethods,
  paySheetStart,
  planPayment,
  type PayPlan,
  type PaySheetErrors,
  type PaySheetState,
} from '@/lib/paySheet';

interface PaySheetProps {
  entry: EntryGroupView;
  className: string;
  onPay: (plan: PayPlan) => Promise<FeeChange | null>;
  onClose: () => void;
}

export function PaySheet({ entry, className, onPay, onClose }: PaySheetProps) {
  const [state, setState] = useState<PaySheetState>(() => paySheetStart(entry, todayISO()));
  const [errors, setErrors] = useState<PaySheetErrors>({});
  const [feeChange, setFeeChange] = useState<FeeChange | null>(null);
  const [saving, setSaving] = useState(false);
  const full = canChangeOnPay(entry);
  const received = entry.entry_type === 'inflow';
  const estimate = estimatePlaceholder(entry);
  const methodOptions = payMethods(entry).map((method) => ({ value: method, label: method }));
  const set = (patch: Partial<PaySheetState>) => {
    setState((current) => ({ ...current, ...patch }));
    setFeeChange(null);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = planPayment(entry, state);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    const plan: PayPlan =
      feeChange && result.plan.kind === 'edit'
        ? { kind: 'edit', payload: { ...result.plan.payload, confirm_fee_change: true } }
        : result.plan;
    setSaving(true);
    try {
      const change = await onPay(plan);
      if (change) setFeeChange(change);
      else onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className={`${TOKENS.schedule.lines} ${className}`} noValidate>
      <div className={TOKENS.ledger.payRow}>
        <Field label={paymentDateLabel(entry.entry_type)} error={errors.date} required>
          <DateInput value={state.date} onChange={(date) => set({ date })} disabled={saving} autoFocus />
        </Field>
        {full && (
          <>
            <Field label={estimate ? 'Valor certo (R$)' : received ? 'Valor recebido (R$)' : 'Valor pago (R$)'} error={errors.amount} required>
              <Input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={state.amount}
                placeholder={estimate}
                onChange={(event) => set({ amount: event.target.value })}
                disabled={saving}
              />
            </Field>
            <Field label={received ? 'Como foi recebido' : 'Como foi pago'} error={errors.method} required>
              <Select
                value={state.method}
                placeholder="Escolha"
                options={methodOptions}
                onChange={(event) => set({ method: event.target.value })}
                disabled={saving}
              />
            </Field>
          </>
        )}
        <Button type="submit" size="md" disabled={saving}>
          {saving ? 'Salvando...' : feeChange ? 'Salvar com a nova taxa' : 'Confirmar'}
        </Button>
        <Button type="button" variant="outline" size="md" onClick={onClose} disabled={saving}>
          Cancelar
        </Button>
      </div>
      {!full && errors.method && (
        <p role="alert" className={`${TOKENS.feedback.base} ${TOKENS.feedback.error}`}>
          {errors.method}
        </p>
      )}
      {feeChange && (
        <p role="alert" className={`${TOKENS.feedback.base} ${TOKENS.feedback.warning}`}>
          {feeChangeMessage(feeChange)}
        </p>
      )}
    </form>
  );
}
