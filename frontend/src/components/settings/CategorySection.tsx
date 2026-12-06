"use client";

import { Button } from '@/design-system/Button';
import { TOKENS } from '@/design-system/tokens';
import { groupsOf, SECTION_TITLES } from '@/lib/categories';
import type { EntryType } from '@/lib/format';
import { GroupBlock } from './GroupBlock';
import { NameForm } from './NameForm';
import { isOpen } from './openForm';
import type { PanelProps } from './types';

export function CategorySection({ direction, ...panel }: PanelProps & { direction: EntryType }) {
  const { manage, open, setOpen, notify } = panel;
  const groups = groupsOf(manage.tree, direction);
  const adding = isOpen(open, 'newGroup', direction);
  const title = SECTION_TITLES[direction];

  return (
    <section className={TOKENS.settings.section} aria-label={title}>
      <div className={TOKENS.settings.sectionHeader}>
        <h2 className={TOKENS.settings.sectionTitle}>{title}</h2>
        {!adding && (
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen({ kind: 'newGroup', direction })}>
            + Novo grupo
          </Button>
        )}
      </div>
      {adding && (
        <NameForm
          label={direction === 'inflow' ? 'Nome do grupo de entradas' : 'Nome do grupo de saídas'}
          submitLabel="Criar grupo"
          onCancel={() => setOpen(null)}
          onSave={async (name) => {
            const group = await manage.createGroup(name, direction);
            setOpen({ kind: 'newCategory', groupId: group.id });
            notify(`Grupo criado: ${name}. Agora adicione as categorias dele.`);
          }}
        />
      )}
      {groups.length === 0 && !adding ? (
        <p className={TOKENS.settings.empty}>Nenhum grupo ainda. Crie um grupo para adicionar categorias.</p>
      ) : (
        <div className={TOKENS.settings.groups}>
          {groups.map((group) => (
            <GroupBlock key={group.id} group={group} groups={groups} {...panel} />
          ))}
        </div>
      )}
    </section>
  );
}
