import { ApiError } from './api';
import { describeError } from './errors';
import { isRole, type Role } from './identity';

export type SessionView = {
  user: { full_name: string; username: string };
  business: { id: string; name: string; is_demo: boolean };
  role: string;
  can_act_as_staff: boolean;
  acting_as_staff: boolean;
};

export const DEMO_VIEW_KEY = 'demo-view';

export function isActingAsStaff(session: SessionView | null, view: Role): boolean {
  return Boolean(session?.can_act_as_staff) && view === 'staff';
}

export function effectiveRole(session: SessionView | null, view: Role): Role {
  if (isActingAsStaff(session, view)) return 'staff';
  return session && isRole(session.role) ? session.role : 'staff';
}

export function loginErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Usuário ou senha incorretos.';
    if (error.code === 'TOO_MANY_ATTEMPTS') return 'Muitas tentativas erradas. Espere 15 minutos e tente de novo.';
    if (error.status === 403) return 'Este acesso não está ligado a nenhuma empresa. Fale com quem criou o seu acesso.';
    if (error.status === 400) return 'Preencha o usuário e a senha.';
  }
  return describeError(error);
}
