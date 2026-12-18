"use client";

import { AmountVariesToggle } from '@/components/entry/AmountVariesToggle';
import { Button } from '@/design-system/Button';
import { Field } from '@/design-system/Field';
import { DateInput } from '@/design-system/DateInput';
import { Input } from '@/design-system/Input';
import { Select } from '@/design-system/Select';
import { TOKENS } from '@/design-system/tokens';
import type { Frequency, SeriesKind } from '@/lib/entries';
import { formatDate, todayISO, type EntryType } from '@/lib/format';
import {
  chooseInstallmentStep,
  chooseRecurringStep,
  CUSTOM_STEP,
  END_OPTIONS,
  FREQUENCY_OPTIONS,
  INSTALLMENT_STEP_OPTIONS,
  INSTALLMENT_UNIT_OPTIONS,
  installmentStepChoice,
  RECURRING_STEP_OPTIONS,
  recurringPreview,
  INSTALLMENTS_HINT,
  recurringStepChoice,
  installmentsDifference,
  installmentsMessage,
  type InstallmentLine,
  type InstallmentUnit,
  type RecurringEnd,
  type ScheduleErrors,
  type ScheduleState,
} from '@/lib/schedule';

interface ScheduleFieldsProps {
  state: ScheduleState;
  errors: ScheduleErrors;
  entryType: EntryType;
  totalCents: number | null;
  startDate: string;
  firstPaid: boolean;
  allowRecurring: boolean;
  disabled: boolean;
  onChange: (next: ScheduleState) => void;
  onRecalculate: () => void;
  onClose: () => void;
}


export function ScheduleFields({
  state,
  errors,
  entryType,
  totalCents,
  startDate,
  firstPaid,
  allowRecurring,
  disabled,
  onChange,
  onRecalculate,
  onClose,
}: ScheduleFieldsProps) {
  const set = (patch: Partial<ScheduleState>) => onChange({ ...state, ...patch });
  const setLine = (key: string, patch: Partial<InstallmentLine>) =>
    onChange({
      ...state,
      customized: true,
      lines: state.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    });
  const balance = installmentsMessage(installmentsDifference(state.lines, totalCents));
  const paidWord = entryType === 'inflow' ? 'recebimento' : 'pagamento';
  const preview =
    state.kind === 'recurring' ? recurringPreview(state, { startDate, totalCents, entryType, firstPaid, today: todayISO() }) : null;

  const kindButton = (kind: SeriesKind, label: string) => (
    <Button
      type="button"
      size="sm"
      variant={state.kind === kind ? 'primary' : 'outline'}
      aria-pressed={state.kind === kind}
      onClick={() => set({ kind })}
      disabled={disabled}
    >
      {label}
    </Button>
  );

  return (
    <fieldset className={TOKENS.schedule.box}>
      <div className={TOKENS.schedule.header}>
        <legend className={TOKENS.forms.label}>{allowRecurring ? 'Repete ou em várias datas' : 'Em várias datas'}</legend>
        <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={disabled}>
          Não repetir
        </Button>
      </div>

      {allowRecurring && (
        <div className={TOKENS.schedule.kinds}>
          {kindButton('recurring', 'Repete')}
          {kindButton('installments', 'Em várias datas')}
        </div>
      )}
      {allowRecurring && state.kind === 'installments' && <p className={TOKENS.schedule.hint}>{INSTALLMENTS_HINT}</p>}

      {errors.shape && (
        <p role="alert" className={`${TOKENS.feedback.base} ${TOKENS.feedback.error}`}>
          {errors.shape}
        </p>
      )}

      {state.kind === 'installments' ? (
        <>
          <div className={TOKENS.schedule.fields}>
            <Field label="Quantas datas" error={errors.count} required>
              <Input
                type="text"
                inputMode="numeric"
                value={state.count}
                onChange={(event) => set({ count: event.target.value, customized: false })}
                disabled={disabled}
              />
            </Field>
            <Field label="Vencimento">
              <Select
                value={installmentStepChoice(state)}
                options={INSTALLMENT_STEP_OPTIONS}
                onChange={(event) => set(chooseInstallmentStep(event.target.value, state))}
                disabled={disabled}
              />
            </Field>
            {installmentStepChoice(state) === CUSTOM_STEP && (
              <>
                <Field label="A cada" required>
                  <Input
                    type="text"
                    inputMode="numeric"
                    value={state.every}
                    onChange={(event) => set({ every: event.target.value, customized: false })}
                    disabled={disabled}
                  />
                </Field>
                <Field label="">
                  <Select
                    aria-label="Unidade do intervalo"
                    value={state.unit}
                    options={INSTALLMENT_UNIT_OPTIONS}
                    onChange={(event) => set({ unit: event.target.value as InstallmentUnit, customized: false })}
                    disabled={disabled}
                  />
                </Field>
              </>
            )}
          </div>

          <p className={TOKENS.schedule.linesHint}>
            Cada data e cada valor podem ser mudados: digite por cima ou toque no calendário ao lado da data.
          </p>
          <div className={TOKENS.schedule.lines}>
            {state.lines.map((line, index) => (
              <div key={line.key} className={TOKENS.schedule.lineRow}>
                <span className={TOKENS.schedule.lineNumber}>{index + 1}ª</span>
                <Field label={index === 0 ? 'Data' : ''} error={errors.lines?.[line.key]?.date}>
                  <DateInput
                    aria-label={`Data ${index + 1}`}
                    value={line.date}
                    onChange={(value) => setLine(line.key, { date: value })}
                    disabled={disabled}
                  />
                </Field>
                <Field label={index === 0 ? 'Valor (R$)' : ''} error={errors.lines?.[line.key]?.amount}>
                  <Input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0,00"
                    aria-label={`Valor da data ${index + 1}`}
                    value={line.amount}
                    onChange={(event) => setLine(line.key, { amount: event.target.value })}
                    disabled={disabled}
                  />
                </Field>
              </div>
            ))}
          </div>

          <div className={TOKENS.schedule.footer}>
            {state.customized ? (
              <Button type="button" variant="outline" size="sm" onClick={onRecalculate} disabled={disabled}>
                Dividir em partes iguais de novo
              </Button>
            ) : (
              <span />
            )}
            {balance && !errors.total && <span className={TOKENS.entry.lineBalance}>{balance}</span>}
          </div>
          {errors.total && (
            <p role="alert" className={`${TOKENS.feedback.base} ${TOKENS.feedback.error}`}>
              {errors.total}
            </p>
          )}
          <p className={TOKENS.schedule.hint}>
            Cada data vira um lançamento. A primeira segue a opção de {paidWord} acima; as outras ficam em aberto.
          </p>
        </>
      ) : (
        <>
          <div className={TOKENS.schedule.fields}>
            <Field label="Repete">
              <Select
                value={recurringStepChoice(state)}
                options={RECURRING_STEP_OPTIONS}
                onChange={(event) => set(chooseRecurringStep(event.target.value, state))}
                disabled={disabled}
              />
            </Field>
            {recurringStepChoice(state) === CUSTOM_STEP && (
              <>
                <Field label="A cada" error={errors.interval} required>
                  <Input
                    type="text"
                    inputMode="numeric"
                    value={state.interval}
                    onChange={(event) => set({ interval: event.target.value })}
                    disabled={disabled}
                  />
                </Field>
                <Field label="">
                  <Select
                    aria-label="Unidade do intervalo"
                    value={state.frequency}
                    options={FREQUENCY_OPTIONS}
                    onChange={(event) => set({ frequency: event.target.value as Frequency })}
                    disabled={disabled}
                  />
                </Field>
              </>
            )}
            <Field label="Termina">
              <Select
                value={state.ends}
                options={END_OPTIONS}
                onChange={(event) => set({ ends: event.target.value as RecurringEnd })}
                disabled={disabled}
              />
            </Field>
            {state.ends === 'date' && (
              <Field label="Última vez em" error={errors.endDate} required>
                <DateInput
                  value={state.endDate}
                  onChange={(value) => set({ endDate: value })}
                  disabled={disabled}
                />
              </Field>
            )}
            {state.ends === 'count' && (
              <Field label="Quantas vezes" error={errors.endCount} required>
                <Input
                  type="text"
                  inputMode="numeric"
                  value={state.endCount}
                  onChange={(event) => set({ endCount: event.target.value })}
                  disabled={disabled}
                />
              </Field>
            )}
          </div>
          <AmountVariesToggle
            value={state.amountVaries}
            showHint={false}
            disabled={disabled}
            onChange={(amountVaries) => set({ amountVaries })}
          />
          {preview && (
            <div className={TOKENS.schedule.preview} aria-live="polite">
              <p className={TOKENS.schedule.previewTitle}>Como vai ficar</p>
              <ul className={TOKENS.schedule.planList}>
                {preview.lines.map((line) => (
                  <li key={line.date} className={TOKENS.schedule.planLine}>
                    <span>{formatDate(line.date)}</span>
                    <span className={`${TOKENS.status.base} ${TOKENS.status[line.status]}`}>{line.label}</span>
                    <span className={TOKENS.schedule.planAmount}>{line.amount}</span>
                  </li>
                ))}
              </ul>
              {preview.more && <p className={TOKENS.schedule.previewMore}>{preview.more}</p>}
            </div>
          )}
        </>
      )}
    </fieldset>
  );
}
