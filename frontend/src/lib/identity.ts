export type Role = 'owner' | 'staff';

export const ROLES: readonly Role[] = ['owner', 'staff'];

export type Identity = {
  businessId: string;
  userId: string;
};

const BUSINESS_ID = process.env.NEXT_PUBLIC_DEV_BUSINESS_ID || '00000000-0000-0000-0000-000000000001';

const DEV_IDENTITIES: Record<Role, Identity> = {
  owner: {
    businessId: BUSINESS_ID,
    userId: process.env.NEXT_PUBLIC_DEV_OWNER_ID || '22222222-bbbb-2222-bbbb-222222222222',
  },
  staff: {
    businessId: BUSINESS_ID,
    userId: process.env.NEXT_PUBLIC_DEV_STAFF_ID || '33333333-cccc-3333-cccc-333333333333',
  },
};

export function devIdentityFor(role: Role): Identity {
  return DEV_IDENTITIES[role];
}

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Proprietário',
  staff: 'Equipe',
};
