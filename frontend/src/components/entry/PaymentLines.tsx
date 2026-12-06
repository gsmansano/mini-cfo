"use client";

import { Button } from '@/design-system/Button';
import { Field } from '@/design-system/Field';
import { Input } from '@/design-system/Input';
import { Select, type SelectGroup, type SelectOption } from '@/design-system/Select';
import { TOKENS } from '@/design-system/tokens';
import { MAX_PAYMENT_LINES, methodValue, type EntryFormErrors, type PaymentLine } from '@/lib/entryForm';
import { CardChoiceFields } from './CardChoiceFields';

export interface CardChoices {
  groups: SelectGroup[];
  fieldsFor: (line: PaymentLine) => { installments: boolean; table: boolean };
  tableOptions: SelectOption[];
  defaultTableId: string | null;
}

interface PaymentLinesProps {
  payments: PaymentLine[];
  errors: EntryFormErrors['paymentLines'];
  totalError?: string;
  balance: string | null;
  options: SelectOption[];
  cards: CardChoices;
  disabled: boolean;
  onChange: (key: string, changes: Partial<PaymentLine>) => void;
  onMethodChange: (key: string, value: string) => void;
  onAdd: () => void;
  onRemove: (key: string) => void;
}

export function PaymentLines({
  payments,
  errors,
  totalError,
  balance,
  options,
  cards,
  disabled,
  onChange,
  onMethodChange,
  onAdd,
  onRemove,
}: PaymentLinesProps) {
  const methodSelect = (payment: PaymentLine) => (
    <Select
      value={methodValue(payment)}
      options={options}
      groups={cards.groups}
      onChange={(event) => onMethodChange(payment.key, event.target.value)}
      disabled={disabled}
    />
  );

  const cardFields = (payment: PaymentLine) => {
    const fields = cards.fieldsFor(payment);
    return (
      <CardChoiceFields
        line={payment}
        showInstallments={fields.installments}
        showTable={fields.table}
        tableOptions={cards.tableOptions}
        defaultTableId={cards.defaultTableId}
        disabled={disabled}
        onChange={(changes) => onChange(payment.key, changes)}
      />
    );
  };

  if (payments.length === 1) {
    const [payment] = payments;
    return (
      <div className={TOKENS.entry.lines}>
        <Field label="Forma de pagamento" error={errors?.[payment.key]?.method} required>
          {methodSelect(payment)}
        </Field>
        {cardFields(payment)}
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
        <div key={payment.key} className={TOKENS.entry.lines}>
          <div className={TOKENS.entry.lineRow}>
            <Field label={`Forma ${index + 1}`} error={errors?.[payment.key]?.method} required>
              {methodSelect(payment)}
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
          {cardFields(payment)}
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
