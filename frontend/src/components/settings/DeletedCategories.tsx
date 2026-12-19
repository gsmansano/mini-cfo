"use client";

import { useState } from 'react';
import { Button } from '@/design-system/Button';
import { Card } from '@/design-system/Card';
import { Field } from '@/design-system/Field';
import { Select } from '@/design-system/Select';
import { TOKENS } from '@/design-system/tokens';
import { categoryErrorMessage, groupsOf, needsGroupChoice, sameSideGroups, SECTION_TITLES, type DeletedCategory } from '@/lib/categories';
import { isOpen } from './openForm';
import type { PanelProps } from './types';

function RestoreRow({ category, manage, open, setOpen, notify }: PanelProps & { category: DeletedCategory }) {
  const groups = sameSideGroups(groupsOf(manage.tree, category.direction), category.personal);
  const choosing = isOpen(open, 'restore', category.id);
  const [groupId, setGroupId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const where = category.group_deleted ? 'grupo excluído' : category.group_name;

  const restore = async (chosen?: string) => {
    setError(null);
    setBusy(true);
    try {
      await manage.restoreCategory(category, chosen);
      setOpen(null);
      notify(`Categoria restaurada: ${category.name}.`);
    } catch (cause) {
      if (needsGroupChoice(cause)) {
        setOpen({ kind: 'restore', id: category.id });
      } else {
        setError(categoryErrorMessage(cause, 'category'));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={TOKENS.settings.row}>
      <div className={TOKENS.settings.rowLine}>
        <span className={TOKENS.settings.rowName} title={category.name}>
          {category.name}
        </span>
        <span className={TOKENS.settings.rowMeta}>{`${SECTION_TITLES[category.direction]} · ${where}`}</span>
        {!choosing && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => (category.group_deleted ? setOpen({ kind: 'restore', id: category.id }) : restore())}
          >
            {busy ? 'Restaurando...' : 'Restaurar'}
          </Button>
        )}
      </div>
      {error && !choosing && (
        <p role="alert" className={TOKENS.settings.error}>
          {error}
        </p>
      )}
      {choosing && (
        <div className={TOKENS.settings.form}>
          {groups.length === 0 ? (
            <p className={TOKENS.typography.body}>
              {`O grupo desta categoria foi excluído e não há outro grupo de ${SECTION_TITLES[category.direction].toLowerCase()}. Crie um grupo antes de restaurar.`}
            </p>
          ) : (
            <Field label="Restaurar no grupo" hint="O grupo desta categoria foi excluído." error={error} required>
              <Select
                value={groupId}
                placeholder="Escolha"
                options={groups.map((group) => ({ value: group.id, label: group.name }))}
                onChange={(event) => setGroupId(event.target.value)}
                disabled={busy}
              />
            </Field>
          )}
          <div className={TOKENS.settings.actions}>
            {groups.length > 0 && (
              <Button type="button" size="sm" disabled={busy || !groupId} onClick={() => restore(groupId)}>
                {busy ? 'Restaurando...' : 'Restaurar'}
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setOpen(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

export function DeletedCategories(panel: PanelProps) {
  const [collapsed, setCollapsed] = useState(true);
  const deleted = panel.manage.tree?.deleted ?? [];
  if (deleted.length === 0) return null;

  return (
    <Card title={`Excluídas (${deleted.length})`} isCollapsible isCollapsed={collapsed} onToggleCollapse={() => setCollapsed((value) => !value)}>
      <p className={TOKENS.settings.hint}>Categorias excluídas não aparecem ao lançar. Os lançamentos antigos continuam com elas.</p>
      <ul className={TOKENS.settings.list}>
        {deleted.map((category) => (
          <RestoreRow key={category.id} category={category} {...panel} />
        ))}
      </ul>
    </Card>
  );
}
