"use client";

import { useEffect, useState } from 'react';
import { Button } from '@/design-system/Button';
import { Card } from '@/design-system/Card';
import { EyeIcon } from '@/design-system/EyeIcon';
import { TOKENS } from '@/design-system/tokens';
import { NoticeLine } from '@/components/NoticeLine';
import { PageHeader } from '@/components/PageHeader';
import { LedgerFilters } from '@/components/ledger/LedgerFilters';
import { LedgerItems } from '@/components/ledger/LedgerItems';
import { LedgerPager } from '@/components/ledger/LedgerPager';
import { SeriesPanel } from '@/components/ledger/SeriesPanel';
import { useCategories } from '@/hooks/useCategories';
import { useLedger } from '@/hooks/useLedger';
import { useLedgerActions } from '@/hooks/useLedgerActions';
import { describeError } from '@/lib/errors';
import { activeFilterCount, EMPTY_FILTERS, hasFilters, LEDGER_PAGE_SIZE, pageSummary, readPageSize, type LedgerFilters as Filters } from '@/lib/ledger';

const DETAILS_KEY = 'ledger-details';
const OPEN_KEY = 'ledger-open';
const PAGE_SIZE_KEY = 'ledger-page-size';

export function LedgerScreen() {
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [offset, setOffset] = useState(0);
  const [showDetails, setShowDetails] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [seriesView, setSeriesView] = useState(false);
  const [pageSize, setPageSize] = useState(LEDGER_PAGE_SIZE);
  const { categories, isLoading: categoriesLoading } = useCategories();
  const { page, error, isLoading, refetch, updateEntry, deleteEntry, markPaid } = useLedger(
    filters,
    offset,
    showDetails,
    openOnly,
    pageSize,
  );
  const { notice, setNotice, editingId, setEditingId, handleUpdate, handleDelete, handleMarkPaid } = useLedgerActions({
    updateEntry,
    deleteEntry,
    markPaid,
  });

  useEffect(() => {
    setShowDetails(localStorage.getItem(DETAILS_KEY) === 'on');
    setPageSize(readPageSize(localStorage.getItem(PAGE_SIZE_KEY)));
    const openFromLink = new URLSearchParams(window.location.search).get('view') === 'open';
    if (openFromLink) localStorage.setItem(OPEN_KEY, 'on');
    setOpenOnly(openFromLink || localStorage.getItem(OPEN_KEY) === 'on');
  }, []);

  const toggleOpen = () => {
    const next = !openOnly;
    setOpenOnly(next);
    setNotice(null);
    setOffset(0);
    setEditingId(null);
    localStorage.setItem(OPEN_KEY, next ? 'on' : 'off');
  };

  const toggleSeries = () => {
    setSeriesView((current) => !current);
    setNotice(null);
    setEditingId(null);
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

  const changePageSize = (size: number) => {
    setEditingId(null);
    setOffset(Math.floor(offset / size) * size);
    setPageSize(size);
    localStorage.setItem(PAGE_SIZE_KEY, String(size));
  };

  const goTo = (nextOffset: number) => {
    setEditingId(null);
    setOffset(Math.max(0, nextOffset));
  };

  const items = page?.items ?? [];

  useEffect(() => {
    if (page && page.items.length === 0 && page.total > 0 && offset > 0) {
      setOffset(Math.max(0, Math.floor((page.total - 1) / pageSize) * pageSize));
    }
  }, [page, offset, pageSize]);

  const body = () => {
    if (error) {
      return (
        <div className={`${TOKENS.feedback.base} ${TOKENS.feedback.error}`}>
          <p>{describeError(error)}</p>
          <Button type="button" variant="outline" size="sm" onClick={refetch} className={TOKENS.feedback.retry}>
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
      <LedgerItems
        items={items}
        showDetails={showDetails}
        categories={categories}
        categoriesLoading={categoriesLoading}
        editingId={editingId}
        onEdit={(entry) => {
          setNotice(null);
          setEditingId(entry.entry_group_id);
        }}
        onCancelEdit={() => setEditingId(null)}
        onUpdate={handleUpdate}
        onDelete={handleDelete}
        onMarkPaid={handleMarkPaid}
      />
    );
  };

  const activeFilters = activeFilterCount(filters);

  return (
    <>
      <PageHeader
        title="Histórico de lançamentos"
        description={
          seriesView
            ? 'Lançamentos que se repetem e vendas ou compras em várias datas.'
            : openOnly
              ? 'Contas a pagar e valores a receber, do mais antigo ao mais novo.'
              : 'Todos os lançamentos, com busca e filtros.'
        }
        actions={
          <div className={TOKENS.ledger.headerActions}>
            <button
              type="button"
              aria-pressed={seriesView}
              onClick={toggleSeries}
              className={`${TOKENS.ledger.toggle} ${seriesView ? TOKENS.ledger.toggleOn : TOKENS.ledger.toggleOff}`}
            >
              Repetições e várias datas
            </button>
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
      {seriesView ? (
        <div className={TOKENS.ledger.screen}>
          <Card>
            <SeriesPanel categories={categories} onChanged={refetch} />
          </Card>
        </div>
      ) : (
        <div className={TOKENS.ledger.screen}>
          <Card
            title={activeFilters > 0 ? `Filtros (${activeFilters})` : 'Filtros'}
            isCollapsible
            centeredTitle
            isCollapsed={!filtersOpen}
            onToggleCollapse={() => setFiltersOpen((open) => !open)}
          >
            <LedgerFilters applied={filters} categories={categories} onApply={applyFilters} />
          </Card>

          <NoticeLine notice={notice} />

          <Card>
            {page && items.length > 0 && (
              <p className={`${TOKENS.typography.caption} ${TOKENS.colors.textMuted} ${TOKENS.ledger.summary}`}>{pageSummary(page, items.length)}</p>
            )}
            {body()}
            <LedgerPager
              offset={offset}
              shown={items.length}
              total={page?.total ?? 0}
              isLoading={isLoading}
              pageSize={pageSize}
              onGoTo={goTo}
              onPageSizeChange={changePageSize}
            />
          </Card>
        </div>
      )}
    </>
  );
}
