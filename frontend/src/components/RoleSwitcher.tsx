"use client";

import { ROLES, ROLE_LABELS, isRole } from '@/lib/identity';
import { useRole } from '@/state/role';
import { Field } from '@/design-system/Field';
import { Select } from '@/design-system/Select';

const ENABLED = process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_DEV_TOOLS === 'true';

const OPTIONS = ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] }));

export function RoleSwitcher() {
  const { role, setRole, isReady } = useRole();

  if (!ENABLED) return null;

  return (
    <Field label="Perfil (dev)">
      <Select
        value={role}
        disabled={!isReady}
        options={OPTIONS}
        onChange={(event) => {
          if (isRole(event.target.value)) setRole(event.target.value);
        }}
      />
    </Field>
  );
}
