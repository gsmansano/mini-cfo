import { isOwner } from '../finance/permissions';

export type SessionMembership = {
  businessId: string;
  businessName: string;
  role: string;
  isDemo: boolean;
  demoStaffUserId: string | null;
  fullName: string;
  username: string;
};

export type ResolvedIdentity = {
  userId: string;
  businessId: string;
  role: string;
  actingAsStaff: boolean;
};

export type IdentityRefusal = 'no_session' | 'not_member' | 'act_as_refused';

export type IdentityResult =
  | { ok: true; identity: ResolvedIdentity; membership: SessionMembership }
  | { ok: false; reason: IdentityRefusal };

export type IdentityRequest = {
  businessId?: string;
  actAs?: string;
};

export function canActAsStaff(membership: SessionMembership): boolean {
  return isOwner(membership.role) && membership.isDemo && membership.demoStaffUserId !== null;
}

export function resolveIdentity(
  userId: string,
  memberships: SessionMembership[],
  request: IdentityRequest = {}
): IdentityResult {
  if (memberships.length === 0) return { ok: false, reason: 'no_session' };

  const membership = request.businessId
    ? memberships.find((item) => item.businessId === request.businessId)
    : memberships[0];
  if (!membership) return { ok: false, reason: 'not_member' };

  const base = { businessId: membership.businessId, actingAsStaff: false };
  if (request.actAs === undefined) {
    return { ok: true, membership, identity: { ...base, userId, role: membership.role } };
  }
  if (request.actAs === 'staff' && canActAsStaff(membership)) {
    return {
      ok: true,
      membership,
      identity: { ...base, userId: membership.demoStaffUserId as string, role: 'staff', actingAsStaff: true },
    };
  }
  return { ok: false, reason: 'act_as_refused' };
}
