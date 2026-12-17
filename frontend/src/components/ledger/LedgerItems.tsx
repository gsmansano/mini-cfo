import type { EntryCategory } from '@/lib/entryForm';
import { LedgerItem } from '@/components/ledger/LedgerItem';
import { TOKENS } from '@/design-system/tokens';
import type { EntryGroupView, EntryPayload } from '@/lib/entries';
import type { AuditedEntryView } from '@/lib/ledger';
import type { FeeChange } from '@/lib/entryErrors';
import type { PayPlan } from '@/lib/paySheet';

interface LedgerItemsProps {
  items: AuditedEntryView[];
  showDetails: boolean;
  showDate?: boolean;
  categories: EntryCategory[];
  categoriesLoading: boolean;
  editingId: string | null;
  onEdit: (entry: AuditedEntryView) => void;
  onCancelEdit: () => void;
  onUpdate: (entry: EntryGroupView, payload: EntryPayload) => Promise<void>;
  onDelete: (entry: AuditedEntryView) => Promise<void>;
  onMarkPaid: (entry: AuditedEntryView, plan: PayPlan) => Promise<FeeChange | null>;
}

export function LedgerItems({ items, editingId, onEdit, ...shared }: LedgerItemsProps) {
  return (
    <ul className={TOKENS.ledger.list}>
      {items.map((entry) => (
        <LedgerItem
          key={entry.entry_group_id}
          entry={entry}
          isEditing={editingId === entry.entry_group_id}
          onEdit={() => onEdit(entry)}
          {...shared}
        />
      ))}
    </ul>
  );
}
