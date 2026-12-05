"use client";

import { Button } from '@/design-system/Button';
import { Field } from '@/design-system/Field';
import { Input } from '@/design-system/Input';
import { Select, type SelectOption } from '@/design-system/Select';
import { TOKENS } from '@/design-system/tokens';
import { MAX_PAYMENT_LINES, type EntryFormErrors, type PaymentLine } from '@/lib/entryForm';

interface PaymentLinesProps {
  payments: PaymentLine[];
  errors: EntryFormErrors['paymentLines'];
  totalError?: string;
  balance: string | null;
  options: SelectOption[];
  disabled: boolean;
  onChange: (key: string, changes: Partial<PaymentLine>) => void;
  onAdd: () => void;
  onRemove: (key: string) => void;
}

export function PaymentLines({
  payments,
  errors,
  totalError,
  balance,
  options,
  disabled,
  onChange,
  onAdd,
  onRemove,
}: PaymentLinesProps) {
  if (payments.length === 1) {
    const [payment] = payments;
    return (
      <div className={TOKENS.entry.lines}>
        <Field label="Forma de pagamento" error={errors?.[payment.key]?.method} required>
          <Select
            value={payment.method}
            options={options}
            onChange={(event) => onChange(payment.key, { method: event.target.value })}
            disabled={disabled}
          />
        </Field>
        <Button type="button" variant="outline" size="sm" onClick={onAdd} disabled={disabled}>
          Dividir forma de pagamento
        </Button>
      </div>
    );
  }

  return (
    <fieldset className={TOKENS.entry.lines}>
      <legend className={TOKENS.forms.label}>Formas de pagamento</legend>
      {payments.map((payment, index) => (
        <div key={payment.key} className={TOKENS.entry.lineRow}>
          <Field label={`Forma ${index + 1}`} error={errors?.[payment.key]?.method} required>
            <Select
              value={payment.method}
              options={options}
              onChange={(event) => onChange(payment.key, { method: event.target.value })}
              disabled={disabled}
            />
          </Field>
          <Field label="Valor (R$)" error={errors?.[payment.key]?.amount} required>
            <Input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              value={payment.amount}
              onChange={(event) => onChange(payment.key, { amount: event.target.value })}
              disabled={disabled}
            />
          </Field>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={TOKENS.entry.lineRemove}
            aria-label={`Remover forma de pagamento ${index + 1}`}
            onClick={() => onRemove(payment.key)}
            disabled={disabled}
          >
            Remover
          </Button>
        </div>
      ))}
      <div className={TOKENS.entry.lineFooter}>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onAdd}
          disabled={disabled || payments.length >= MAX_PAYMENT_LINES}
        >
          + Adicionar forma
        </Button>
        {balance && !totalError && <span className={TOKENS.entry.lineBalance}>{balance}</span>}
      </div>
      {totalError && (
        <p role="alert" className={`${TOKENS.feedback.base} ${TOKENS.feedback.error}`}>
          {totalError}
        </p>
      )}
    </fieldset>
  );
}
