import { isRole, ROLE_LABELS } from './identity';

export type TeamMember = {
  full_name: string | null;
  username: string | null;
  role: string;
  member_since: string | null;
};

export type BusinessInfo = {
  name: string;
  is_demo: boolean;
  created_on: string | null;
  members: TeamMember[];
};

export function roleLabel(role: string): string {
  return isRole(role) ? ROLE_LABELS[role] : role;
}

export function memberName(member: TeamMember): string {
  return member.full_name?.trim() || member.username || 'Sem nome';
}
