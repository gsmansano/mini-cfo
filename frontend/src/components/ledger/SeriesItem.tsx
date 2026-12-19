"use client";

import { useState } from 'react';
import { ActionMenu } from '@/design-system/ActionMenu';
import { Button } from '@/design-system/Button';
import { Field } from '@/design-system/Field';
import { DateInput } from '@/design-system/DateInput';
import { Input } from '@/design-system/Input';
import { Select } from '@/design-system/Select';
import { TOKENS } from '@/design-system/tokens';
import type { EntryCategory } from '@/lib/entryForm';
import type { SeriesChange } from '@/hooks/useSeries';
import { feeChangeOf, seriesFeeChangeMessage, type FeeChange } from '@/lib/entryErrors';
import { paymentMethodsFor } from '@/lib/entryForm';
import { centsToAmount, formatCentsInput, formatDate, formatSignedMoney, isValidISODate, parseMoneyInput, todayISO, toCents } from '@/lib/format';
import { ruleLabel, withEstimate, type SeriesPayment, type SeriesView } from '@/lib/schedule';
import { AmountVariesToggle } from '@/components/entry/AmountVariesToggle';

interface SeriesItemProps {
  series: SeriesView;
  categories: EntryCategory[];
  onUpdate: (series: SeriesView, change: SeriesChange) => Promise<void>;
  onEnd: (series: SeriesView, endDate: string) => Promise<void>;
}

type Mode = 'view' | 'edit' | 'end';

function nextLabel(series: SeriesView): string {
  if (series.next_open_date) {
    const more = series.open_count > 1 ? ` · ${series.open_count} em aberto` : '';
    return `Próxima em aberto: ${formatDate(series.next_open_date)}${more}`;
  }
  return 'Nada em aberto';
}

function cardFieldsOf(payment: SeriesPayment) {
  return {
    ...(payment.card_installments != null ? { card_installments: payment.card_installments } : {}),
    ...(payment.card_fee_table_id ? { card_fee_table_id: payment.card_fee_table_id } : {}),
    ...(payment.saved_card_id ? { saved_card_id: payment.saved_card_id } : {}),
  };
}

function EditForm({ series, categories, onSave, onCancel }: {
  series: SeriesView;
  categories: EntryCategory[];
  onSave: (change: SeriesChange) => Promise<void>;
  onCancel: () => void;
}) {
  const [item] = series.items;
  const [payment] = series.payments;
  const [description, setDescription] = useState(series.description);
  const [categoryId, setCategoryId] = useState(item.category_id);
  const [amount, setAmount] = useState(formatCentsInput(toCents(item.amount) ?? 0));
  const [method, setMethod] = useState(payment.payment_method);
  const [varies, setVaries] = useState(series.amount_varies === true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feeChange, setFeeChange] = useState<FeeChange | null>(null);
  const changed = <T,>(set: (value: T) => void) => (value: T) => {
    setFeeChange(null);
    set(value);
  };
  const options = categories
    .filter((category) => category.direction === series.entry_type)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    .map((category) => ({ value: category.id, label: category.name }));
  const methods = paymentMethodsFor([payment.payment_method]).map((value) => ({ value, label: value }));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const cents = parseMoneyInput(amount);
    if (cents === null || cents <= 0) {
      setError('Informe um valor válido, como 150,00.');
      return;
    }
    if (!description.trim()) {
      setError('Informe a descrição.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const value = centsToAmount(cents);
      await onSave({
        description: description.trim(),
        items: [{ category_id: categoryId, amount: value }],
        payments: [
          { payment_method: method, amount: value, ...(method === payment.payment_method ? cardFieldsOf(payment) : {}) },
        ],
        amount_varies: varies,
        ...(feeChange ? { confirm_fee_change: true } : {}),
      });
    } catch (cause) {
      setFeeChange(feeChangeOf(cause));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className={TOKENS.schedule.box}>
      <Field label="Descrição" required>
        <Input type="text" maxLength={255} value={description} onChange={(event) => changed(setDescription)(event.target.value)} disabled={saving} />
      </Field>
      <div className={TOKENS.schedule.fields}>
        <Field label="Categoria" required>
          <Select value={categoryId} options={options} onChange={(event) => changed(setCategoryId)(event.target.value)} disabled={saving} />
        </Field>
        <Field label={varies ? 'Valor aproximado (R$)' : 'Valor (R$)'} error={error ?? undefined} required>
          <Input type="text" inputMode="decimal" value={amount} onChange={(event) => changed(setAmount)(event.target.value)} disabled={saving} />
        </Field>
        <Field label="Forma de pagamento" required>
          <Select value={method} options={methods} onChange={(event) => changed(setMethod)(event.target.value)} disabled={saving} />
        </Field>
      </div>
      <AmountVariesToggle value={varies} disabled={saving} onChange={changed(setVaries)} />
      <p className={TOKENS.schedule.hint}>
        Muda as próximas vezes em aberto, de hoje em diante. As já pagas e as que você editou uma a uma ficam como estão.
      </p>
      {feeChange && (
        <p role="alert" className={`${TOKENS.feedback.base} ${TOKENS.feedback.warning}`}>
          {seriesFeeChangeMessage(feeChange)}
        </p>
      )}
      <div className={TOKENS.ledger.payRow}>
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? 'Salvando...' : 'Salvar'}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function EndForm({ series, onEnd, onCancel }: { series: SeriesView; onEnd: (date: string) => Promise<void>; onCancel: () => void }) {
  const [date, setDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);
  const what = series.kind === 'installments' ? 'as parcelas' : 'os lançamentos';

  const end = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValidISODate(date)) return;
    setSaving(true);
    try {
      await onEnd(date);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={end} noValidate className={TOKENS.schedule.box}>
      <div className={TOKENS.ledger.payRow}>
        <Field label="Última vez em">
          <DateInput value={date} onChange={(value) => setDate(value)} disabled={saving} />
        </Field>
        <Button type="submit" variant="danger" size="sm" disabled={saving || !isValidISODate(date)}>
          {saving ? 'Parando...' : 'Parar de repetir'}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
      </div>
      <p className={TOKENS.schedule.hint}>
        {`Removemos ${what} em aberto depois dessa data. As já pagas continuam no histórico.`}
      </p>
    </form>
  );
}

export function SeriesItem({ series, categories, onUpdate, onEnd }: SeriesItemProps) {
  const [mode, setMode] = useState<Mode>('view');
  const ended = series.ended_on !== null;
  const simple = series.items.length === 1 && series.payments.length === 1;
  const editable = series.kind === 'recurring' && !ended;

  return (
    <li className={`${TOKENS.ledger.row} ${ended ? TOKENS.ledger.rowDeleted : ''}`}>
      <div className={TOKENS.ledger.line}>
        <span className={`${TOKENS.typography.body} ${TOKENS.ledger.description}`} title={series.description}>
          {series.description}
        </span>
        <span className={TOKENS.ledger.meta}>{`${ruleLabel(series)} · ${ended ? 'Não repete mais' : nextLabel(series)}`}</span>
        <span className={TOKENS.ledger.spacer} />
        <span className={`${TOKENS.status.base} ${TOKENS.status.series}`}>{series.kind === 'installments' ? 'Em várias datas' : 'Repete'}</span>
        <span className={series.entry_type === 'inflow' ? TOKENS.entry.amountInflow : TOKENS.entry.amountOutflow}>
          {withEstimate(formatSignedMoney(series.total, series.entry_type), series.amount_varies === true)}
        </span>
        {ended ? (
          <span aria-hidden="true" className={TOKENS.menu.placeholder} />
        ) : (
          <ActionMenu
            label={`Ações para ${series.description}`}
            disabled={mode !== 'view'}
            items={[
              ...(editable ? [{ label: 'Editar as próximas', onSelect: () => setMode('edit') }] : []),
              { label: 'Parar de repetir', onSelect: () => setMode('end'), danger: true },
            ]}
          />
        )}
      </div>
      <p className={TOKENS.schedule.metaMobile}>{`${ruleLabel(series)} · ${ended ? 'Não repete mais' : nextLabel(series)}`}</p>
      {mode === 'edit' &&
        (simple ? (
          <EditForm
            series={series}
            categories={categories}
            onCancel={() => setMode('view')}
            onSave={async (change) => {
              await onUpdate(series, change);
              setMode('view');
            }}
          />
        ) : (
          <div className={TOKENS.schedule.box}>
            <p className={TOKENS.schedule.hint}>
              Esta repetição tem vários itens ou pagamento dividido. Edite as próximas vezes uma a uma no histórico.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => setMode('view')}>
              Fechar
            </Button>
          </div>
        ))}
      {mode === 'end' && (
        <EndForm
          series={series}
          onCancel={() => setMode('view')}
          onEnd={async (date) => {
            await onEnd(series, date)
              .then(() => setMode('view'))
              .catch(() => undefined);
          }}
        />
      )}
    </li>
  );
}
