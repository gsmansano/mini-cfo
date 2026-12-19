import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { categoryErrorMessage, groupsOf, sameSideGroups, inUseMessage, isStale, keptCategoryOptions, needsGroupChoice, STALE_MESSAGE, validateName, type CategoryTree } from './categories';

const conflict = (details: Record<string, unknown>) => new ApiError(409, 'CONFLICT', 'conflict', details);

describe('validateName', () => {
  it('asks for a name and caps its length', () => {
    expect(validateName('   ')).toBe('Informe o nome.');
    expect(validateName('x'.repeat(61))).toBe('Use até 60 letras.');
    expect(validateName('  Energia ')).toBeNull();
  });
});

describe('inUseMessage', () => {
  it('lists only what uses the category, in plain words', () => {
    expect(inUseMessage({ recurring_count: 1, open_count: 3, pending_count: 0 })).toBe(
      'Esta categoria ainda está em uso: 1 repetição ativa e 3 lançamentos em aberto. Encerre, pague ou mude a categoria deles antes de excluir.'
    );
    expect(inUseMessage({ recurring_count: 0, open_count: 0, pending_count: 2 })).toContain('2 lançamentos esperando aprovação.');
    expect(inUseMessage({ recurring_count: 2, open_count: 1, pending_count: 1 })).toContain(
      '2 repetições ativas, 1 lançamento em aberto e 1 lançamento esperando aprovação'
    );
  });
});

describe('categoryErrorMessage', () => {
  it('names a taken name for categories and groups', () => {
    expect(categoryErrorMessage(conflict({ reason: 'name_taken' }), 'category')).toBe('Já existe uma categoria com esse nome.');
    expect(categoryErrorMessage(conflict({ reason: 'name_taken' }), 'group')).toBe('Já existe um grupo com esse nome.');
  });

  it('explains a group that still has categories', () => {
    expect(categoryErrorMessage(conflict({ reason: 'not_empty', category_count: 2 }), 'group')).toBe(
      'Este grupo ainda tem 2 categorias. Mova ou exclua as categorias antes.'
    );
  });

  it('treats a changed or missing record as stale', () => {
    expect(categoryErrorMessage(conflict({ reason: 'changed' }), 'category')).toBe(STALE_MESSAGE);
    expect(categoryErrorMessage(new ApiError(404, 'NOT_FOUND', 'gone'), 'group')).toBe(STALE_MESSAGE);
    expect(isStale(conflict({ reason: 'in_use' }))).toBe(false);
  });

  it('explains the fixed personal group', () => {
    expect(categoryErrorMessage(conflict({ reason: 'personal_group' }), 'group')).toContain('grupo Pessoal não pode ser renomeado');
    expect(categoryErrorMessage(conflict({ reason: 'personal_group' }), 'category')).toContain('não pode entrar nem sair do grupo Pessoal');
  });

  it('falls back to the generic messages', () => {
    expect(categoryErrorMessage(new ApiError(0, 'NETWORK_ERROR', 'down'), 'category')).toContain('Sem conexão');
  });
});

describe('needsGroupChoice', () => {
  it('spots a restore whose group was deleted', () => {
    expect(needsGroupChoice(conflict({ reason: 'group_deleted' }))).toBe(true);
    expect(needsGroupChoice(conflict({ reason: 'name_taken' }))).toBe(false);
  });
});

describe('groupsOf', () => {
  it('keeps one kind of group', () => {
    const tree: CategoryTree = {
      groups: [
        { id: 'a', name: 'Faturamento', direction: 'inflow', updated_at: '', categories: [] },
        { id: 'b', name: 'Contas', direction: 'outflow', updated_at: '', categories: [] },
      ],
      deleted: [],
    };
    expect(groupsOf(tree, 'outflow').map((group) => group.id)).toEqual(['b']);
    expect(groupsOf(null, 'inflow')).toEqual([]);
  });
});

describe('keptCategoryOptions', () => {
  it('offers only the deleted categories already on the entry, once each', () => {
    const items = [
      { category_id: 'A', category_name: 'Telefone' },
      { category_id: 'b', category_name: 'Energia' },
      { category_id: 'a', category_name: 'Telefone' },
    ];
    expect(keptCategoryOptions(items, new Set(['b']))).toEqual([{ value: 'A', label: 'Telefone (excluída)' }]);
    expect(keptCategoryOptions(items, new Set(['a', 'b']))).toEqual([]);
  });
});

describe('sameSideGroups', () => {
  const group = (id: string, personal?: boolean) => ({ id, name: id, direction: 'outflow' as const, updated_at: '', personal, categories: [] });

  it('offers a personal category only the personal group, and other categories every other group', () => {
    const groups = [group('pessoal', true), group('contas', false), group('casa')];
    expect(sameSideGroups(groups, true).map((g) => g.id)).toEqual(['pessoal']);
    expect(sameSideGroups(groups, undefined).map((g) => g.id)).toEqual(['contas', 'casa']);
  });
});
