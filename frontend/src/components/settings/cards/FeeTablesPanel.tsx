"use client";

import { useState } from 'react';
import { ActionMenu } from '@/design-system/ActionMenu';
import { Button } from '@/design-system/Button';
import { TOKENS } from '@/design-system/tokens';
import type { useCardFeeSettings } from '@/hooks/useCardFees';
import { cardErrorMessage, type FeeTableView } from '@/lib/cardFees';
import { ConfirmBox } from '../ConfirmBox';
import { FeeTableForm } from './FeeTableForm';
import { RatesSummary } from './RatesSummary';

type Fees = ReturnType<typeof useCardFeeSettings>;
type Open = { kind: 'new' } | { kind: 'edit' | 'delete'; id: string } | null;

interface FeeTablesPanelProps {
  fees: Fees;
  tables: FeeTableView[];
  defaultId: string | null;
  notify: (text: string) => void;
}

export function FeeTablesPanel({ fees, tables, defaultId, notify }: FeeTablesPanelProps) {
  const [open, setOpen] = useState<Open>(null);
  const [error, setError] = useState<string | null>(null);

  const makeDefault = async (table: FeeTableView) => {
    setError(null);
    try {
      await fees.setMode('full', table.id);
      notify(`Tabela principal: ${table.name}.`);
    } catch (cause) {
      setError(cardErrorMessage(cause));
    }
  };

  return (
    <div className={TOKENS.settings.panel}>
      <p className={TOKENS.settings.hint}>
        Ao lançar uma venda no cartão, quem lança escolhe a tabela. Se ninguém escolher, vale a tabela principal.
      </p>
      {error && (
        <p role="alert" className={TOKENS.settings.error}>
          {error}
        </p>
      )}
      <ul className={TOKENS.settings.list}>
        {tables.map((table) => {
          const editing = open?.kind === 'edit' && open.id === table.id;
          const deleting = open?.kind === 'delete' && open.id === table.id;
          const isDefault = table.id === defaultId;
          return (
            <li key={table.id} className={TOKENS.settings.row}>
              <div className={TOKENS.settings.rowLine}>
                <span className={TOKENS.settings.rowName} title={table.name}>
                  {table.name}
                </span>
                {isDefault && <span className={`${TOKENS.status.base} ${TOKENS.status.paid}`}>Principal</span>}
                <ActionMenu
                  label={`Ações para a tabela ${table.name}`}
                  disabled={editing || deleting}
                  items={[
                    { label: 'Editar taxas', onSelect: () => setOpen({ kind: 'edit', id: table.id }) },
                    ...(isDefault ? [] : [{ label: 'Usar como principal', onSelect: () => makeDefault(table) }]),
                    { label: 'Excluir', danger: true, onSelect: () => setOpen({ kind: 'delete', id: table.id }) },
                  ]}
                />
              </div>
              {!editing && <RatesSummary table={table} />}
              {editing && (
                <FeeTableForm
                  table={table}
                  submitLabel="Salvar"
                  onCancel={() => setOpen(null)}
                  onSave={async (change) => {
                    await fees.updateTable(table, change);
                    setOpen(null);
                    notify(`Tabela salva: ${change.name}. As vendas já lançadas mantêm a taxa que tinham.`);
                  }}
                />
              )}
              {deleting && (
                <ConfirmBox
                  text={`Excluir a tabela "${table.name}"? As vendas já lançadas mantêm a taxa que tinham.`}
                  confirmLabel="Excluir tabela"
                  describe={(cause) => cardErrorMessage(cause)}
                  onCancel={() => setOpen(null)}
                  onConfirm={async () => {
                    await fees.deleteTable(table);
                    setOpen(null);
                    notify(`Tabela excluída: ${table.name}.`);
                  }}
                />
              )}
            </li>
          );
        })}
      </ul>
      {open?.kind === 'new' ? (
        <FeeTableForm
          submitLabel="Criar tabela"
          onCancel={() => setOpen(null)}
          onSave={async (change) => {
            await fees.createTable(change);
            setOpen(null);
            notify(`Tabela criada: ${change.name}.`);
          }}
        />
      ) : (
        <Button type="button" variant="outline" size="sm" className={TOKENS.settings.addButton} onClick={() => setOpen({ kind: 'new' })}>
          + Nova tabela
        </Button>
      )}
    </div>
  );
}
