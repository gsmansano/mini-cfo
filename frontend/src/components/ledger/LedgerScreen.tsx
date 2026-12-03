"use client";

import { useEffect, useState } from 'react';
import { Button } from '@/design-system/Button';
import { Card } from '@/design-system/Card';
import { EyeIcon } from '@/design-system/EyeIcon';
import { TOKENS } from '@/design-system/tokens';
import { PageHeader } from '@/components/PageHeader';
import { LedgerFilters } from '@/components/ledger/LedgerFilters';
import { LedgerItem } from '@/components/ledger/LedgerItem';
import { useCategories } from '@/hooks/useCategories';
import { useLedger } from '@/hooks/useLedger';
import { ApiError } from '@/lib/api';
import type { EntryGroupView, EntryPayload } from '@/lib/entries';
import { describeError } from '@/lib/errors';
import { formatDate, formatSignedMoney } from '@/lib/format';
import { activeFilterCount, EMPTY_FILTERS, hasFilters, LEDGER_PAGE_SIZE, pageSummary, type AuditedEntryView, type LedgerFilters as Filters } from '@/lib/ledger';

type Notice = { kind: 'success' | 'error'; text: string };

const DETAILS_KEY = 'ledger-details';
const OPEN_KEY = 'ledger-open';
const STALE_ENTRY = 'Este lançamento mudou enquanto você olhava. A lista foi atualizada.';

function isStale(error: unknown): boolean {
  return error instanceof ApiError && (error.code === 'CONFLICT' || error.code === 'NOT_FOUND');
}

export function LedgerScreen() {
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [offset, setOffset] = useState(0);
  const [showDetails, setShowDetails] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const { categories, isLoading: categoriesLoading } = useCategories();
  const { page, error, isLoading, refetch, updateEntry, deleteEntry, markPaid } = useLedger(filters, offset, showDetails, openOnly);

  useEffect(() => {
    setShowDetails(localStorage.getItem(DETAILS_KEY) === 'on');
    setOpenOnly(localStorage.getItem(OPEN_KEY) === 'on');
  }, []);

  const toggleOpen = () => {
    const next = !openOnly;
    setOpenOnly(next);
    setNotice(null);
    setOffset(0);
    setEditingId(null);
    localStorage.setItem(OPEN_KEY, next ? 'on' : 'off');
  };

  const toggleDetails = () => {
    const next = !showDetails;
    setShowDetails(next);
    setOffset(0);
    setEditingId(null);
    localStorage.setItem(DETAILS_KEY, next ? 'on' : 'off');
  };

  const applyFilters = (next: Filters) => {
    setNotice(null);
    setEditingId(null);
    setOffset(0);
    setFilters(next);
  };

  const goTo = (nextOffset: number) => {
    setEditingId(null);
    setOffset(Math.max(0, nextOffset));
  };

  const handleUpdate = async (entry: EntryGroupView, payload: EntryPayload) => {
    setNotice(null);
    try {
      await updateEntry(entry, payload);
      setEditingId(null);
      setNotice({ kind: 'success', text: 'Alterações salvas.' });
    } catch (cause) {
      if (!isStale(cause)) throw cause;
      setEditingId(null);
      setNotice({ kind: 'error', text: STALE_ENTRY });
    }
  };

  const handleDelete = async (entry: AuditedEntryView) => {
    setNotice(null);
    try {
      await deleteEntry(entry);
      setNotice({ kind: 'success', text: `Excluído: ${formatSignedMoney(entry.total, entry.entry_type)} · ${entry.description}.` });
    } catch (cause) {
      setNotice({ kind: 'error', text: isStale(cause) ? STALE_ENTRY : describeError(cause) });
    }
  };

  const handleMarkPaid = async (entry: AuditedEntryView, paymentDate: string) => {
    setNotice(null);
    try {
      await markPaid(entry, paymentDate);
      const verb = entry.entry_type === 'inflow' ? 'Recebido' : 'Pago';
      setNotice({ kind: 'success', text: `${verb} em ${formatDate(paymentDate)}: ${formatSignedMoney(entry.total, entry.entry_type)} · ${entry.description}.` });
    } catch (cause) {
      setNotice({ kind: 'error', text: isStale(cause) ? STALE_ENTRY : describeError(cause) });
    }
  };

  const items = page?.items ?? [];

  useEffect(() => {
    if (page && page.items.length === 0 && page.total > 0 && offset > 0) {
      setOffset(Math.max(0, Math.floor((page.total - 1) / LEDGER_PAGE_SIZE) * LEDGER_PAGE_SIZE));
    }
  }, [page, offset]);

  const body = () => {
    if (error) {
      return (
        <div className={`${TOKENS.feedback.base} ${TOKENS.feedback.error}`}>
          <p>{describeError(error)}</p>
          <Button type="button" variant="outline" size="sm" onClick={refetch} className="mt-2">
            Tentar de novo
          </Button>
        </div>
      );
    }
    if (isLoading && !page) {
      return <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>Carregando...</p>;
    }
    if (items.length === 0) {
      return (
        <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>
          {hasFilters(filters)
            ? 'Nenhum lançamento com esses filtros.'
            : openOnly
              ? 'Nada em aberto: tudo pago e recebido.'
              : 'Ainda não há lançamentos.'}
        </p>
      );
    }
    return (
      <ul className={TOKENS.ledger.list}>
        {items.map((entry) => (
          <LedgerItem
            key={entry.entry_group_id}
            entry={entry}
            showDetails={showDetails}
            categories={categories}
            categoriesLoading={categoriesLoading}
            isEditing={editingId === entry.entry_group_id}
            onEdit={() => {
              setNotice(null);
              setEditingId(entry.entry_group_id);
            }}
            onCancelEdit={() => setEditingId(null)}
            onUpdate={handleUpdate}
            onDelete={handleDelete}
            onMarkPaid={handleMarkPaid}
          />
        ))}
      </ul>
    );
  };

  const total = page?.total ?? 0;
  const hasPrevious = offset > 0;
  const hasNext = offset + items.length < total;

  const activeFilters = activeFilterCount(filters);

  return (
    <>
      <PageHeader
        title="Livro-caixa"
        description={openOnly ? 'Contas a pagar e valores a receber, do mais antigo ao mais novo.' : 'Todos os lançamentos, com busca e filtros.'}
        actions={
          <div className={TOKENS.ledger.headerActions}>
            <button
              type="button"
              aria-pressed={openOnly}
              onClick={toggleOpen}
              className={`${TOKENS.ledger.toggle} ${openOnly ? TOKENS.ledger.toggleOn : TOKENS.ledger.toggleOff}`}
            >
              Em aberto
            </button>
            <button
              type="button"
              aria-pressed={showDetails}
              onClick={toggleDetails}
              className={`${TOKENS.ledger.toggle} ${showDetails ? TOKENS.ledger.toggleOn : TOKENS.ledger.toggleOff}`}
            >
              <EyeIcon />
              {showDetails ? 'Ocultar detalhes' : 'Ver detalhes'}
            </button>
          </div>
        }
      />
      <div className={TOKENS.ledger.screen}>
        <Card
          title={activeFilters > 0 ? `Filtros (${activeFilters})` : 'Filtros'}
          isCollapsible
          isCollapsed={!filtersOpen}
          onToggleCollapse={() => setFiltersOpen((open) => !open)}
        >
          <LedgerFilters applied={filters} categories={categories} onApply={applyFilters} />
        </Card>

        <div aria-live="polite">
          {notice && (
            <p
              role={notice.kind === 'error' ? 'alert' : 'status'}
              className={`${TOKENS.feedback.base} ${notice.kind === 'success' ? TOKENS.feedback.success : TOKENS.feedback.error}`}
            >
              {notice.text}
            </p>
          )}
        </div>

        <Card>
          {page && items.length > 0 && (
            <p className={`${TOKENS.typography.caption} ${TOKENS.colors.textMuted} ${TOKENS.ledger.summary}`}>{pageSummary(page, items.length)}</p>
          )}
          {body()}
          {(hasPrevious || hasNext) && (
            <div className={TOKENS.ledger.pager}>
              <span className={`${TOKENS.typography.caption} ${TOKENS.colors.textMuted}`}>
                Página {Math.floor(offset / LEDGER_PAGE_SIZE) + 1} de {Math.max(1, Math.ceil(total / LEDGER_PAGE_SIZE))}
              </span>
              <div className={TOKENS.ledger.pagerButtons}>
                <Button type="button" variant="outline" size="md" disabled={!hasPrevious || isLoading} onClick={() => goTo(offset - LEDGER_PAGE_SIZE)}>
                  Anterior
                </Button>
                <Button type="button" variant="outline" size="md" disabled={!hasNext || isLoading} onClick={() => goTo(offset + LEDGER_PAGE_SIZE)}>
                  Próxima
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
