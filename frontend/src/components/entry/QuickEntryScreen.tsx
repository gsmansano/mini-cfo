"use client";

import { useEffect, useRef, useState } from 'react';
import { Card } from '@/design-system/Card';
import { TOKENS } from '@/design-system/tokens';
import { QuickEntryForm } from '@/components/entry/QuickEntryForm';
import { RecentEntries } from '@/components/entry/RecentEntries';
import { useCategories } from '@/hooks/useCategories';
import { useMyEntries } from '@/hooks/useMyEntries';
import { ApiError } from '@/lib/api';
import type { EntryPayload, LedgerEntryView } from '@/lib/entries';
import { describeError } from '@/lib/errors';
import { formatSignedMoney } from '@/lib/format';
import { useRole } from '@/state/role';

type Notice = { kind: 'success' | 'error'; text: string };

const STALE_ENTRY = 'Este lançamento mudou ou já foi revisado. A lista foi atualizada.';

function isStale(error: unknown): boolean {
  return error instanceof ApiError && (error.code === 'CONFLICT' || error.code === 'NOT_FOUND');
}

export function QuickEntryScreen() {
  const { role } = useRole();
  const { categories, isLoading: categoriesLoading, error: categoriesError } = useCategories();
  const { entries, error: entriesError, isLoading: entriesLoading, refetch, findDuplicates, createEntry, updateEntry, deleteEntry } =
    useMyEntries();
  const [editing, setEditing] = useState<LedgerEntryView | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [recentOpen, setRecentOpen] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setEditing(null);
    setNotice(null);
    setRecentOpen(false);
  }, [role]);

  const categoryName = (id: string) => categories.find((category) => category.id === id)?.name;

  const savedText = (payload: Pick<EntryPayload, 'amount' | 'entry_type' | 'category_id'>, verb: string) => {
    const parts = [`${verb}: ${formatSignedMoney(payload.amount, payload.entry_type)}`];
    const name = categoryName(payload.category_id);
    if (name) parts.push(name);
    const suffix = role === 'staff' ? ' Aguardando aprovação.' : '';
    return `${parts.join(' · ')}.${suffix}`;
  };

  const handleCreate = async (payload: EntryPayload) => {
    setNotice(null);
    await createEntry(payload);
    setNotice({ kind: 'success', text: savedText(payload, 'Lançamento salvo') });
  };

  const handleUpdate = async (entry: LedgerEntryView, changes: Partial<EntryPayload>) => {
    setNotice(null);
    try {
      const updated = await updateEntry(entry, changes);
      setEditing(null);
      setNotice({
        kind: 'success',
        text: savedText(
          { amount: Number(updated.amount), entry_type: updated.entry_type, category_id: updated.category_id },
          'Alterações salvas',
        ),
      });
    } catch (error) {
      if (!isStale(error)) throw error;
      setEditing(null);
      setNotice({ kind: 'error', text: STALE_ENTRY });
    }
  };

  const handleDelete = async (entry: LedgerEntryView) => {
    setNotice(null);
    try {
      await deleteEntry(entry);
      if (editing?.id === entry.id) setEditing(null);
      setNotice({ kind: 'success', text: 'Lançamento desfeito.' });
    } catch (error) {
      setNotice({ kind: 'error', text: isStale(error) ? STALE_ENTRY : describeError(error) });
    }
  };

  const startEdit = (entry: LedgerEntryView) => {
    setNotice(null);
    setEditing(entry);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className={TOKENS.entry.screen}>
      <div ref={formRef}>
        <Card title={editing ? 'Editar lançamento' : 'Novo lançamento'}>
          {categoriesError && (
            <p role="alert" className={`${TOKENS.feedback.base} ${TOKENS.feedback.error} mb-5`}>
              {describeError(categoriesError)}
            </p>
          )}
          <QuickEntryForm
            key={`${role}-${editing?.id ?? 'new'}`}
            categories={categories}
            categoriesLoading={categoriesLoading}
            editing={editing}
            onCreate={handleCreate}
            onFindDuplicates={findDuplicates}
            onUpdate={handleUpdate}
            onCancelEdit={() => setEditing(null)}
          />
        </Card>
      </div>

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

      <Card
        title="Seus últimos lançamentos"
        isCollapsible
        isCollapsed={!recentOpen}
        onToggleCollapse={() => setRecentOpen((open) => !open)}
      >
        <RecentEntries
          role={role}
          entries={entries}
          isLoading={entriesLoading}
          hasError={Boolean(entriesError)}
          editingId={editing?.id ?? null}
          onRetry={refetch}
          onEdit={startEdit}
          onDelete={handleDelete}
        />
      </Card>
    </div>
  );
}
