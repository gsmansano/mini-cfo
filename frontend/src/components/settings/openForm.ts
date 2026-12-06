import type { EntryType } from '@/lib/format';

export type OpenForm =
  | { kind: 'newGroup'; direction: EntryType }
  | { kind: 'renameGroup'; id: string }
  | { kind: 'deleteGroup'; id: string }
  | { kind: 'newCategory'; groupId: string }
  | { kind: 'editCategory'; id: string }
  | { kind: 'deleteCategory'; id: string }
  | { kind: 'restore'; id: string };

export function isOpen(open: OpenForm | null, kind: OpenForm['kind'], id: string): boolean {
  if (!open || open.kind !== kind) return false;
  if (open.kind === 'newGroup') return open.direction === id;
  if (open.kind === 'newCategory') return open.groupId === id;
  return open.id === id;
}
