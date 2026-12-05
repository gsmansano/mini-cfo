"use client";

import { useEffect, useRef, useState } from 'react';
import { Card } from '@/design-system/Card';
import { TOKENS } from '@/design-system/tokens';
import { QuickEntryForm } from '@/components/entry/QuickEntryForm';
import { RecentEntries } from '@/components/entry/RecentEntries';
import { useCategories } from '@/hooks/useCategories';
import { useMyEntries } from '@/hooks/useMyEntries';
import { ApiError } from '@/lib/api';
import { itemsLabel, type EntryGroupView, type EntryPayload } from '@/lib/entries';
import { payloadTotalCents } from '@/lib/entryForm';
import { savedVerb } from '@/lib/schedule';
import { describeError } from '@/lib/errors';
import { centsToAmount, formatSignedMoney } from '@/lib/format';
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
  const [editing, setEditing] = useState<EntryGroupView | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [recentOpen, setRecentOpen] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setEditing(null);
    setNotice(null);
    setRecentOpen(false);
  }, [role]);

  const savedText = (amount: number | string, entryType: EntryPayload['entry_type'], label: string, verb: string) => {
    const parts = [`${verb}: ${formatSignedMoney(amount, entryType)}`];
    if (label) parts.push(label);
    const suffix = role === 'staff' ? ' Aguardando aprovação.' : '';
    return `${parts.join(' · ')}.${suffix}`;
  };

  const handleCreate = async (payload: EntryPayload) => {
    setNotice(null);
    const created = await createEntry(payload);
    setNotice({
      kind: 'success',
      text: savedText(centsToAmount(payloadTotalCents(payload)), payload.entry_type, itemsLabel(created), savedVerb(payload.schedule)),
    });
  };

  const handleUpdate = async (entry: EntryGroupView, payload: EntryPayload) => {
    setNotice(null);
    try {
      const updated = await updateEntry(entry, payload);
      setEditing(null);
      setNotice({
        kind: 'success',
        text: savedText(updated.total, updated.entry_type, itemsLabel(updated), 'Alterações salvas'),
      });
    } catch (error) {
      if (!isStale(error)) throw error;
      setEditing(null);
      setNotice({ kind: 'error', text: STALE_ENTRY });
    }
  };

  const handleDelete = async (entry: EntryGroupView) => {
    setNotice(null);
    try {
      await deleteEntry(entry);
      if (editing?.entry_group_id === entry.entry_group_id) setEditing(null);
      setNotice({ kind: 'success', text: 'Lançamento desfeito.' });
    } catch (error) {
      setNotice({ kind: 'error', text: isStale(error) ? STALE_ENTRY : describeError(error) });
    }
  };

  const startEdit = (entry: EntryGroupView) => {
    setNotice(null);
    setEditing(entry);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className={TOKENS.entry.screen}>
      <div ref={formRef}>
        <Card>
          {categoriesError && (
            <p role="alert" className={`${TOKENS.feedback.base} ${TOKENS.feedback.error} mb-5`}>
              {describeError(categoriesError)}
            </p>
          )}
          <QuickEntryForm
            key={`${role}-${editing?.entry_group_id ?? 'new'}`}
            categories={categories}
            categoriesLoading={categoriesLoading}
            editing={editing}
            title={editing ? 'Editar lançamento' : 'Novo lançamento'}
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
          editingId={editing?.entry_group_id ?? null}
          onRetry={refetch}
          onEdit={startEdit}
          onDelete={handleDelete}
        />
      </Card>
    </div>
  );
}
