"use client";

import { useState } from 'react';
import { ActionMenu } from '@/design-system/ActionMenu';
import { Button } from '@/design-system/Button';
import { Card } from '@/design-system/Card';
import { TOKENS } from '@/design-system/tokens';
import { useSavedCards } from '@/hooks/useSavedCards';
import { cardErrorMessage, cardLabel, type SavedCard } from '@/lib/cardFees';
import { describeError } from '@/lib/errors';
import { ConfirmBox } from '../ConfirmBox';
import { SavedCardForm } from './SavedCardForm';

type Open = { kind: 'new' } | { kind: 'edit' | 'delete'; id: string } | null;

const detailsOf = (card: SavedCard) => [card.bank, card.brand].filter(Boolean).join(' · ');

function RestoreButton({ card, onRestore }: { card: SavedCard; onRestore: (card: SavedCard) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await onRestore(card);
          } catch (cause) {
            setError(cardErrorMessage(cause, 'card'));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? 'Restaurando...' : 'Restaurar'}
      </Button>
      {error && (
        <p role="alert" className={TOKENS.settings.error}>
          {error}
        </p>
      )}
    </>
  );
}

export function SavedCardsPanel({ notify }: { notify: (text: string) => void }) {
  const saved = useSavedCards();
  const [open, setOpen] = useState<Open>(null);
  const [showDeleted, setShowDeleted] = useState(false);
  const cards = saved.list?.cards ?? [];
  const deleted = saved.list?.deleted ?? [];

  return (
    <Card title="Meus cartões">
      <div className={TOKENS.settings.panel}>
        <p className={TOKENS.settings.hint}>
          Os cartões da empresa usados para pagar despesas. Eles aparecem na forma de pagamento ao lançar uma saída.
        </p>
        {saved.error ? (
          <p role="alert" className={TOKENS.settings.error}>
            {describeError(saved.error)}
          </p>
        ) : !saved.list ? (
          <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>Carregando...</p>
        ) : cards.length === 0 && open?.kind !== 'new' ? (
          <p className={TOKENS.settings.empty}>Nenhum cartão salvo.</p>
        ) : (
          <ul className={TOKENS.settings.list}>
            {cards.map((card) => {
              const editing = open?.kind === 'edit' && open.id === card.id;
              const deleting = open?.kind === 'delete' && open.id === card.id;
              return (
                <li key={card.id} className={TOKENS.settings.row}>
                  <div className={TOKENS.settings.rowLine}>
                    <span className={TOKENS.settings.rowName} title={cardLabel(card)}>
                      {cardLabel(card)}
                    </span>
                    {detailsOf(card) && <span className={TOKENS.settings.rowMeta}>{detailsOf(card)}</span>}
                    <ActionMenu
                      label={`Ações para o cartão ${card.nickname}`}
                      disabled={editing || deleting}
                      items={[
                        { label: 'Editar', onSelect: () => setOpen({ kind: 'edit', id: card.id }) },
                        { label: 'Excluir', danger: true, onSelect: () => setOpen({ kind: 'delete', id: card.id }) },
                      ]}
                    />
                  </div>
                  {editing && (
                    <SavedCardForm
                      card={card}
                      onCancel={() => setOpen(null)}
                      onSave={async (change) => {
                        await saved.updateCard(card, change);
                        setOpen(null);
                        notify(`Cartão salvo: ${change.nickname}.`);
                      }}
                    />
                  )}
                  {deleting && (
                    <ConfirmBox
                      text={`Excluir "${card.nickname}"? Ele sai da lista ao lançar. Os lançamentos antigos continuam com ele.`}
                      confirmLabel="Excluir cartão"
                      describe={(cause) => cardErrorMessage(cause, 'card')}
                      onCancel={() => setOpen(null)}
                      onConfirm={async () => {
                        await saved.deleteCard(card);
                        setOpen(null);
                        notify(`Cartão excluído: ${card.nickname}.`);
                      }}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {open?.kind === 'new' ? (
          <SavedCardForm
            onCancel={() => setOpen(null)}
            onSave={async (change) => {
              await saved.createCard(change);
              setOpen(null);
              notify(`Cartão adicionado: ${change.nickname}.`);
            }}
          />
        ) : (
          <Button type="button" variant="outline" size="sm" className={TOKENS.settings.addButton} onClick={() => setOpen({ kind: 'new' })}>
            + Novo cartão
          </Button>
        )}
        {deleted.length > 0 && (
          <div className={TOKENS.settings.panel}>
            <Button type="button" variant="outline" size="sm" className={TOKENS.settings.addButton} onClick={() => setShowDeleted((value) => !value)}>
              {showDeleted ? 'Esconder excluídos' : `Ver excluídos (${deleted.length})`}
            </Button>
            {showDeleted && (
              <ul className={TOKENS.settings.list}>
                {deleted.map((card) => (
                  <li key={card.id} className={TOKENS.settings.row}>
                    <div className={TOKENS.settings.rowLine}>
                      <span className={TOKENS.settings.rowName}>{cardLabel(card)}</span>
                      <RestoreButton
                        card={card}
                        onRestore={async (target) => {
                          await saved.restoreCard(target);
                          notify(`Cartão restaurado: ${target.nickname}.`);
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
