"use client";

import { useState } from 'react';
import { Button } from '@/design-system/Button';
import { Card } from '@/design-system/Card';
import { TOKENS } from '@/design-system/tokens';
import { useCardFeeSettings } from '@/hooks/useCardFees';
import {
  cardErrorMessage,
  MODE_HINTS,
  MODE_LABELS,
  TURN_OFF_TEXT,
  TURN_ON_WARNING,
  type FeeMode,
  type OwnerFeeSettings,
} from '@/lib/cardFees';
import { describeError } from '@/lib/errors';
import { ConfirmBox } from '../ConfirmBox';
import { FeeTableForm } from './FeeTableForm';
import { FeeTablesPanel } from './FeeTablesPanel';
import { RatesSummary } from './RatesSummary';
import { SimpleRatesForm } from './SimpleRatesForm';

const MODES: FeeMode[] = ['off', 'simple', 'full'];

type Fees = ReturnType<typeof useCardFeeSettings>;

function Warning({ text }: { text: string }) {
  return <p className={`${TOKENS.feedback.base} ${TOKENS.feedback.warning}`}>{text}</p>;
}

interface SwitchProps {
  fees: Fees;
  settings: OwnerFeeSettings;
  target: FeeMode;
  done: (text: string) => void;
  cancel: () => void;
}

function ModeSwitch({ fees, settings, target, done, cancel }: SwitchProps) {
  const simple = settings.tables.find((table) => table.kind === 'simple');
  const full = settings.tables.filter((table) => table.kind === 'full');
  const turningOn = settings.mode === 'off';
  const onWarning = turningOn ? <Warning text={TURN_ON_WARNING} /> : null;
  const turnedOn = `Taxas no modo ${MODE_LABELS[target]}. As próximas vendas no cartão já saem com a taxa descontada.`;

  if (target === 'off') {
    return (
      <ConfirmBox
        text={TURN_OFF_TEXT}
        confirmLabel="Desligar taxas"
        busyLabel="Desligando..."
        describe={(cause) => cardErrorMessage(cause)}
        onCancel={cancel}
        onConfirm={async () => {
          await fees.setMode('off');
          done('Taxas desligadas. Volte a lançar as taxas da maquininha como despesa.');
        }}
      />
    );
  }

  if (target === 'simple' && !simple) {
    return (
      <SimpleRatesForm
        submitLabel="Salvar e ligar"
        intro={onWarning}
        onCancel={cancel}
        onSave={async (rates) => {
          await fees.saveSimpleRates(rates);
          await fees.setMode('simple');
          done(turnedOn);
        }}
      />
    );
  }

  if (target === 'full' && full.length === 0 && !simple) {
    return (
      <FeeTableForm
        submitLabel="Criar tabela e ligar"
        intro={onWarning}
        onCancel={cancel}
        onSave={async (change) => {
          await fees.createTable(change);
          await fees.setMode('full');
          done(turnedOn);
        }}
      />
    );
  }

  const notes =
    target === 'full'
      ? [
          full.length === 0 ? 'Suas taxas simples viram a tabela "Padrão", que você pode ajustar depois.' : null,
          simple ? 'As taxas simples deixam de valer.' : null,
        ]
      : ['O app volta a usar as taxas simples guardadas.'];

  return (
    <ConfirmBox
      text={`Usar o modo ${MODE_LABELS[target]}?`}
      confirmLabel={`Usar modo ${MODE_LABELS[target].toLowerCase()}`}
      busyLabel="Salvando..."
      variant="primary"
      describe={(cause) => cardErrorMessage(cause)}
      onCancel={cancel}
      onConfirm={async () => {
        await fees.setMode(target);
        done(turnedOn);
      }}
    >
      {onWarning}
      {notes
        .filter((note): note is string => note !== null)
        .map((note) => (
          <p key={note} className={TOKENS.settings.hint}>
            {note}
          </p>
        ))}
    </ConfirmBox>
  );
}

function CurrentMode({ fees, settings, notify }: { fees: Fees; settings: OwnerFeeSettings; notify: (text: string) => void }) {
  const [editing, setEditing] = useState(false);
  const simple = settings.tables.find((table) => table.kind === 'simple');
  const full = settings.tables.filter((table) => table.kind === 'full');

  if (settings.mode === 'off') {
    return <p className={TOKENS.settings.hint}>Escolha um modo para o app descontar a taxa das vendas no cartão.</p>;
  }
  if (settings.mode === 'full') {
    return <FeeTablesPanel fees={fees} tables={full} defaultId={settings.default_fee_table_id} notify={notify} />;
  }
  if (editing || !simple) {
    return (
      <SimpleRatesForm
        table={simple}
        submitLabel="Salvar taxas"
        onCancel={() => setEditing(false)}
        onSave={async (rates) => {
          await fees.saveSimpleRates(rates);
          setEditing(false);
          notify('Taxas salvas. As vendas já lançadas mantêm a taxa que tinham.');
        }}
      />
    );
  }
  return (
    <div className={TOKENS.settings.panel}>
      <RatesSummary table={simple} />
      <p className={TOKENS.settings.hint}>≈ = estimativa entre 1x e 12x.</p>
      <Button type="button" variant="outline" size="sm" className={TOKENS.settings.addButton} onClick={() => setEditing(true)}>
        Editar taxas
      </Button>
    </div>
  );
}

export function FeesPanel({ notify }: { notify: (text: string) => void }) {
  const fees = useCardFeeSettings();
  const [target, setTarget] = useState<FeeMode | null>(null);
  const settings = fees.settings;

  return (
    <Card title="Taxas da maquininha">
      {fees.error ? (
        <div className={`${TOKENS.feedback.base} ${TOKENS.feedback.error}`}>
          <p>{describeError(fees.error)}</p>
          <Button type="button" variant="outline" size="sm" onClick={fees.refetch} className={TOKENS.feedback.retry}>
            Tentar de novo
          </Button>
        </div>
      ) : !settings ? (
        <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>Carregando...</p>
      ) : (
        <div className={TOKENS.settings.panel}>
          <div role="radiogroup" aria-label="Modo das taxas" className={TOKENS.settings.modes}>
            {MODES.map((mode) => {
              const current = settings.mode === mode;
              const chosen = target === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={current}
                  onClick={() => setTarget(current ? null : mode)}
                  className={`${TOKENS.settings.mode} ${current ? TOKENS.settings.modeCurrent : chosen ? TOKENS.settings.modeChosen : TOKENS.settings.modeIdle}`}
                >
                  <span className={TOKENS.settings.modeName}>{current ? `${MODE_LABELS[mode]} · em uso` : MODE_LABELS[mode]}</span>
                  <span className={TOKENS.settings.modeHint}>{MODE_HINTS[mode]}</span>
                </button>
              );
            })}
          </div>
          {target && target !== settings.mode ? (
            <ModeSwitch
              key={target}
              fees={fees}
              settings={settings}
              target={target}
              cancel={() => setTarget(null)}
              done={(text) => {
                setTarget(null);
                notify(text);
              }}
            />
          ) : (
            <CurrentMode fees={fees} settings={settings} notify={notify} />
          )}
        </div>
      )}
    </Card>
  );
}
