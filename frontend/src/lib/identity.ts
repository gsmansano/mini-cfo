export type Role = 'owner' | 'staff';

export const ROLES: readonly Role[] = ['owner', 'staff'];

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Proprietário',
  staff: 'Equipe',
};
