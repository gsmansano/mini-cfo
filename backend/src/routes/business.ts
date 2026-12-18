import { Hono } from 'hono';
import { fetchBusinessProfile, fetchTeam } from '../db/auth';
import { ownerOnly } from '../middleware/owner';
import { createError } from '../utils/errors';
import { businessDate } from '../utils/today';

export const businessRoute = new Hono();

const day = (value: Date | null) => (value ? businessDate(value) : null);

businessRoute.get('/', ownerOnly, async (c) => {
  const { businessId } = c.get('user');
  const [profile, team] = await Promise.all([fetchBusinessProfile(businessId), fetchTeam(businessId)]);
  if (!profile) return c.json(createError('NOT_FOUND', 'Business not found'), 404);

  return c.json({
    name: profile.name,
    is_demo: profile.is_demo,
    created_on: day(profile.created_at),
    members: team.map((member) => ({
      full_name: member.full_name,
      username: member.username,
      role: member.role,
      member_since: day(member.member_since),
    })),
  });
});
