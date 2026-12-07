import { describe, expect, it } from 'vitest';
import { resolveIdentity, type SessionMembership } from './identity';

const USER = '22222222-bbbb-2222-bbbb-222222222222';
const STAFF = '33333333-cccc-3333-cccc-333333333333';

const membership = (overrides: Partial<SessionMembership> = {}): SessionMembership => ({
  businessId: 'b1',
  businessName: 'Demo',
  role: 'owner',
  isDemo: true,
  demoStaffUserId: STAFF,
  fullName: 'Owner',
  username: 'dono',
  ...overrides,
});

describe('resolveIdentity', () => {
  it('refuses a session with no membership', () => {
    expect(resolveIdentity(USER, [])).toEqual({ ok: false, reason: 'no_session' });
  });

  it('uses the first membership when no business is asked for', () => {
    const result = resolveIdentity(USER, [membership(), membership({ businessId: 'b2' })]);
    expect(result).toMatchObject({ ok: true, identity: { userId: USER, businessId: 'b1', role: 'owner', actingAsStaff: false } });
  });

  it('picks the asked business and refuses one the user is not a member of', () => {
    const list = [membership(), membership({ businessId: 'b2', role: 'staff' })];
    expect(resolveIdentity(USER, list, { businessId: 'b2' })).toMatchObject({ ok: true, identity: { businessId: 'b2', role: 'staff' } });
    expect(resolveIdentity(USER, list, { businessId: 'b3' })).toEqual({ ok: false, reason: 'not_member' });
  });

  it('lets the owner of a demo business act as its staff member', () => {
    const result = resolveIdentity(USER, [membership()], { actAs: 'staff' });
    expect(result).toMatchObject({ ok: true, identity: { userId: STAFF, businessId: 'b1', role: 'staff', actingAsStaff: true } });
  });

  it('refuses the switch outside a demo business, for staff, without a staff member or for another role', () => {
    const refused = { ok: false, reason: 'act_as_refused' };
    expect(resolveIdentity(USER, [membership({ isDemo: false })], { actAs: 'staff' })).toEqual(refused);
    expect(resolveIdentity(USER, [membership({ role: 'staff' })], { actAs: 'staff' })).toEqual(refused);
    expect(resolveIdentity(USER, [membership({ demoStaffUserId: null })], { actAs: 'staff' })).toEqual(refused);
    expect(resolveIdentity(USER, [membership()], { actAs: 'owner' })).toEqual(refused);
  });
});
