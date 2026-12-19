import { ApiError } from './api';
import type { ExpenseType } from './entries';
import { describeError } from './errors';
import type { EntryType } from './format';

export const MAX_NAME_LENGTH = 60;

export interface ManagedCategory {
  id: string;
  name: string;
  direction: EntryType;
  group_id: string;
  group_name: string;
  expense_type: ExpenseType | null;
  updated_at: string;
  personal?: boolean;
}

export interface DeletedCategory extends ManagedCategory {
  deleted_at: string;
  group_deleted: boolean;
}

export interface ManagedGroup {
  id: string;
  name: string;
  direction: EntryType;
  updated_at: string;
  personal?: boolean;
  categories: ManagedCategory[];
}

export const PERSONAL_GROUP_HINT =
  'Gastos pessoais do dono. Este grupo não pode ser renomeado nem excluído, e o Painel pode esconder esses gastos dos números do negócio.';

export function sameSideGroups(groups: ManagedGroup[], personal: boolean | undefined): ManagedGroup[] {
  return groups.filter((group) => Boolean(group.personal) === Boolean(personal));
}

export interface CategoryTree {
  groups: ManagedGroup[];
  deleted: DeletedCategory[];
}

export type Subject = 'category' | 'group';

export const SECTION_TITLES: Record<EntryType, string> = {
  inflow: 'Entradas',
  outflow: 'Saídas',
};

export function groupsOf(tree: CategoryTree | null, direction: EntryType): ManagedGroup[] {
  return (tree?.groups ?? []).filter((group) => group.direction === direction);
}

export function validateName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Informe o nome.';
  if (trimmed.length > MAX_NAME_LENGTH) return `Use até ${MAX_NAME_LENGTH} letras.`;
  return null;
}

export function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function joinParts(parts: string[]): string {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}`;
}

type Details = {
  reason?: string;
  recurring_count?: number;
  open_count?: number;
  pending_count?: number;
  category_count?: number;
};

function detailsOf(error: ApiError): Details {
  return typeof error.details === 'object' && error.details !== null ? (error.details as Details) : {};
}

export function inUseMessage(details: Details): string {
  const parts = [
    details.recurring_count ? countLabel(details.recurring_count, 'repetição ativa', 'repetições ativas') : null,
    details.open_count ? countLabel(details.open_count, 'lançamento em aberto', 'lançamentos em aberto') : null,
    details.pending_count ? countLabel(details.pending_count, 'lançamento esperando aprovação', 'lançamentos esperando aprovação') : null,
  ].filter((part): part is string => part !== null);
  return `Esta categoria ainda está em uso: ${joinParts(parts)}. Encerre, pague ou mude a categoria deles antes de excluir.`;
}

export const STALE_MESSAGE = 'Isto mudou desde que a tela abriu. A lista foi atualizada.';

export function isStale(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.code === 'NOT_FOUND') return true;
  const reason = detailsOf(error).reason;
  return error.code === 'CONFLICT' && reason === 'changed';
}

export function categoryErrorMessage(error: unknown, subject: Subject): string {
  if (!(error instanceof ApiError)) return describeError(error);
  const details = detailsOf(error);
  switch (details.reason) {
    case 'name_taken':
      return subject === 'group' ? 'Já existe um grupo com esse nome.' : 'Já existe uma categoria com esse nome.';
    case 'in_use':
      return inUseMessage(details);
    case 'not_empty':
      return `Este grupo ainda tem ${countLabel(details.category_count ?? 0, 'categoria', 'categorias')}. Mova ou exclua as categorias antes.`;
    case 'group_deleted':
      return 'O grupo desta categoria foi excluído. Escolha outro grupo para restaurar.';
    case 'group_not_found':
    case 'group_kind':
      return 'Esse grupo não está mais disponível. A lista foi atualizada.';
    case 'missing':
      return 'Escolha o tipo da despesa.';
    case 'personal_group':
      return subject === 'group'
        ? 'O grupo Pessoal não pode ser renomeado nem excluído, e nenhum outro grupo de saída pode se chamar Pessoal.'
        : 'Uma categoria não pode entrar nem sair do grupo Pessoal. Crie uma nova categoria no grupo certo.';
  }
  if (isStale(error)) return STALE_MESSAGE;
  return describeError(error);
}

export function needsGroupChoice(error: unknown): boolean {
  return error instanceof ApiError && detailsOf(error).reason === 'group_deleted';
}

export interface KeptOption {
  value: string;
  label: string;
}

export function keptCategoryOptions(
  items: { category_id: string; category_name: string | null }[],
  liveIds: Set<string>
): KeptOption[] {
  const seen = new Set<string>();
  const options: KeptOption[] = [];
  for (const item of items) {
    const id = item.category_id.toLowerCase();
    if (liveIds.has(id) || seen.has(id)) continue;
    seen.add(id);
    options.push({ value: item.category_id, label: `${item.category_name ?? 'Categoria'} (excluída)` });
  }
  return options;
}
