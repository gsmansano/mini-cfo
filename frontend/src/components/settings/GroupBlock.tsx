"use client";

import { useEffect, useId, useState } from 'react';
import { ActionMenu } from '@/design-system/ActionMenu';
import { Button } from '@/design-system/Button';
import { TOKENS } from '@/design-system/tokens';
import { countLabel, PERSONAL_GROUP_HINT, sameSideGroups, type ManagedCategory, type ManagedGroup } from '@/lib/categories';
import { EXPENSE_TYPE_LABELS } from '@/lib/entries';
import { CategoryForm } from './CategoryForm';
import { ConfirmBox } from './ConfirmBox';
import { NameForm } from './NameForm';
import { isOpen } from './openForm';
import type { PanelProps } from './types';

interface GroupBlockProps extends PanelProps {
  group: ManagedGroup;
  groups: ManagedGroup[];
}

function CategoryRow({ category, group, groups, manage, open, setOpen, notify }: PanelProps & {
  category: ManagedCategory;
  group: ManagedGroup;
  groups: ManagedGroup[];
}) {
  const editing = isOpen(open, 'editCategory', category.id);
  const deleting = isOpen(open, 'deleteCategory', category.id);

  return (
    <li className={TOKENS.settings.row}>
      <div className={TOKENS.settings.rowLine}>
        <span className={TOKENS.settings.rowName} title={category.name}>
          {category.name}
        </span>
        {category.expense_type && (
          <span className={`${TOKENS.status.base} ${TOKENS.status.paid}`}>{EXPENSE_TYPE_LABELS[category.expense_type]}</span>
        )}
        <ActionMenu
          label={`Ações para ${category.name}`}
          disabled={editing || deleting}
          items={[
            { label: 'Editar', onSelect: () => setOpen({ kind: 'editCategory', id: category.id }) },
            { label: 'Excluir', danger: true, onSelect: () => setOpen({ kind: 'deleteCategory', id: category.id }) },
          ]}
        />
      </div>
      {editing && (
        <CategoryForm
          direction={category.direction}
          groups={groups}
          groupId={group.id}
          category={category}
          onCancel={() => setOpen(null)}
          onSave={async (change) => {
            await manage.updateCategory(category, change);
            setOpen(null);
            notify(`Categoria alterada: ${change.name}.`);
          }}
        />
      )}
      {deleting && (
        <ConfirmBox
          subject="category"
          text={`Excluir "${category.name}"? Ela sai das listas de lançamento. Os lançamentos antigos continuam com ela, e dá para restaurar depois em "Excluídas".`}
          confirmLabel="Excluir categoria"
          onCancel={() => setOpen(null)}
          onConfirm={async () => {
            await manage.deleteCategory(category);
            setOpen(null);
            notify(`Categoria excluída: ${category.name}.`);
          }}
        />
      )}
    </li>
  );
}

export function GroupBlock({ group, groups: allGroups, manage, open, setOpen, notify }: GroupBlockProps) {
  const groups = sameSideGroups(allGroups, group.personal);
  const renaming = isOpen(open, 'renameGroup', group.id);
  const deleting = isOpen(open, 'deleteGroup', group.id);
  const adding = isOpen(open, 'newCategory', group.id);
  const count = group.categories.length;
  const editingInside = group.categories.some(
    (category) => isOpen(open, 'editCategory', category.id) || isOpen(open, 'deleteCategory', category.id)
  );
  const [expanded, setExpanded] = useState(false);
  const bodyId = useId();

  useEffect(() => {
    if (adding || editingInside) setExpanded(true);
  }, [adding, editingInside]);

  return (
    <section className={TOKENS.settings.group} aria-label={group.name}>
      <div className={TOKENS.settings.groupHeader}>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={expanded ? bodyId : undefined}
          onClick={() => setExpanded((value) => !value)}
          className={TOKENS.settings.groupToggle}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" className={`${TOKENS.card.chevron} ${expanded ? '' : '-rotate-90'}`}>
            <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h3 className={TOKENS.settings.groupName} title={group.name}>
            {group.name}
          </h3>
          <span className={TOKENS.settings.count}>{countLabel(count, 'categoria', 'categorias')}</span>
        </button>
        {!group.personal && (
          <ActionMenu
            label={`Ações para o grupo ${group.name}`}
            disabled={renaming || deleting}
            items={[
              { label: 'Renomear grupo', onSelect: () => setOpen({ kind: 'renameGroup', id: group.id }) },
              { label: 'Excluir grupo', danger: true, onSelect: () => setOpen({ kind: 'deleteGroup', id: group.id }) },
            ]}
          />
        )}
      </div>
      {group.personal && <p className={TOKENS.settings.hint}>{PERSONAL_GROUP_HINT}</p>}
      {renaming && (
        <NameForm
          label="Nome do grupo"
          initial={group.name}
          submitLabel="Salvar"
          hint="O novo nome aparece em todas as categorias do grupo."
          onCancel={() => setOpen(null)}
          onSave={async (name) => {
            await manage.renameGroup(group, name);
            setOpen(null);
            notify(`Grupo renomeado: ${name}.`);
          }}
        />
      )}
      {deleting &&
        (count > 0 ? (
          <div className={TOKENS.settings.form}>
            <p className={TOKENS.typography.body}>
              {`Este grupo ainda tem ${countLabel(count, 'categoria', 'categorias')}. Mova ou exclua as categorias antes de excluir o grupo.`}
            </p>
            <Button type="button" variant="outline" size="sm" className={TOKENS.settings.addButton} onClick={() => setOpen(null)}>
              Entendi
            </Button>
          </div>
        ) : (
          <ConfirmBox
            subject="group"
            text={`Excluir o grupo "${group.name}"?`}
            confirmLabel="Excluir grupo"
            onCancel={() => setOpen(null)}
            onConfirm={async () => {
              await manage.deleteGroup(group);
              setOpen(null);
              notify(`Grupo excluído: ${group.name}.`);
            }}
          />
        ))}
      {expanded && (
        <div id={bodyId} className={TOKENS.settings.groupBody}>
          {count === 0 ? (
            <p className={TOKENS.settings.empty}>Nenhuma categoria neste grupo.</p>
          ) : (
            <ul className={TOKENS.settings.list}>
              {group.categories.map((category) => (
                <CategoryRow
                  key={category.id}
                  category={category}
                  group={group}
                  groups={groups}
                  manage={manage}
                  open={open}
                  setOpen={setOpen}
                  notify={notify}
                />
              ))}
            </ul>
          )}
          {adding ? (
            <CategoryForm
              direction={group.direction}
              groups={groups}
              groupId={group.id}
              onCancel={() => setOpen(null)}
              onSave={async (change) => {
                await manage.createCategory(change);
                setOpen(null);
                notify(`Categoria criada: ${change.name}.`);
              }}
            />
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={TOKENS.settings.addButton}
              onClick={() => setOpen({ kind: 'newCategory', groupId: group.id })}
            >
              + Nova categoria
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
