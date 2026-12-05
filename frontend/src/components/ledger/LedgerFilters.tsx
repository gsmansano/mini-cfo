"use client";

import { useEffect, useState } from 'react';
import { Button } from '@/design-system/Button';
import { Field } from '@/design-system/Field';
import { DateInput } from '@/design-system/DateInput';
import { Input } from '@/design-system/Input';
import { Select } from '@/design-system/Select';
import { TOKENS } from '@/design-system/tokens';
import type { EntryCategory } from '@/components/entry/QuickEntryForm';
import { ENTRY_TYPE_LABELS, STATUS_LABELS, type ApprovalStatus } from '@/lib/entries';
import type { EntryType } from '@/lib/format';
import { EMPTY_FILTERS, filterError, hasFilters, type LedgerFilters as Filters } from '@/lib/ledger';

interface LedgerFiltersProps {
  applied: Filters;
  categories: EntryCategory[];
  onApply: (filters: Filters) => void;
}

const typeOptions = [
  { value: '', label: 'Entradas e saídas' },
  ...(Object.keys(ENTRY_TYPE_LABELS) as EntryType[]).map((value) => ({ value, label: ENTRY_TYPE_LABELS[value] })),
];

const statusOptions = [
  { value: '', label: 'Todas as situações' },
  ...(Object.keys(STATUS_LABELS) as ApprovalStatus[]).map((value) => ({ value, label: STATUS_LABELS[value] })),
];

export function LedgerFilters({ applied, categories, onApply }: LedgerFiltersProps) {
  const [draft, setDraft] = useState<Filters>(applied);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setDraft(applied), [applied]);

  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => setDraft((current) => ({ ...current, [key]: value }));

  const categoryOptions = [
    { value: '', label: 'Todas as categorias' },
    ...categories
      .filter((category) => !draft.entryType || category.direction === draft.entryType)
      .map((category) => ({ value: category.id, label: category.name })),
  ];

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const problem = filterError(draft);
    setError(problem);
    if (!problem) onApply({ ...draft, q: draft.q.trim() });
  };

  const clear = () => {
    setError(null);
    setDraft(EMPTY_FILTERS);
    onApply(EMPTY_FILTERS);
  };

  return (
    <form onSubmit={submit} className={TOKENS.ledger.filters} noValidate>
      <Field label="Buscar" hint="Procura na descrição e na categoria.">
        <Input type="search" value={draft.q} maxLength={100} onChange={(event) => set('q', event.target.value)} />
      </Field>
      <Field label="De" hint="Para um só dia, use a mesma data nos dois campos.">
        <DateInput value={draft.from} onChange={(value) => set('from', value)} />
      </Field>
      <Field label="Até">
        <DateInput value={draft.to} onChange={(value) => set('to', value)} />
      </Field>
      <Field label="Tipo">
        <Select
          options={typeOptions}
          value={draft.entryType}
          onChange={(event) => {
            const entryType = event.target.value as Filters['entryType'];
            const category = categories.find((item) => item.id === draft.categoryId);
            setDraft((current) => ({
              ...current,
              entryType,
              categoryId: category && entryType && category.direction !== entryType ? '' : current.categoryId,
            }));
          }}
        />
      </Field>
      <Field label="Categoria">
        <Select options={categoryOptions} value={draft.categoryId} onChange={(event) => set('categoryId', event.target.value)} />
      </Field>
      <Field label="Situação">
        <Select
          options={statusOptions}
          value={draft.status}
          onChange={(event) => set('status', event.target.value as Filters['status'])}
        />
      </Field>
      {error && (
        <p role="alert" className={`${TOKENS.forms.error} ${TOKENS.ledger.filterActions}`}>
          {error}
        </p>
      )}
      <div className={TOKENS.ledger.filterActions}>
        <Button type="submit" size="md">
          Filtrar
        </Button>
        {(hasFilters(draft) || hasFilters(applied)) && (
          <Button type="button" variant="outline" size="md" onClick={clear}>
            Limpar filtros
          </Button>
        )}
      </div>
    </form>
  );
}
