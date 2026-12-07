import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { effectiveRole, isActingAsStaff, loginErrorMessage, type SessionView } from './session';

const session = (overrides: Partial<SessionView> = {}): SessionView => ({
  user: { full_name: 'Dona', username: 'dono' },
  business: { id: 'b1', name: 'Demo', is_demo: true },
  role: 'owner',
  can_act_as_staff: true,
  acting_as_staff: false,
  ...overrides,
});

describe('effectiveRole', () => {
  it('switches to staff only when the session allows it', () => {
    expect(effectiveRole(session(), 'staff')).toBe('staff');
    expect(isActingAsStaff(session(), 'staff')).toBe(true);
    expect(effectiveRole(session({ can_act_as_staff: false }), 'staff')).toBe('owner');
    expect(isActingAsStaff(session({ can_act_as_staff: false }), 'staff')).toBe(false);
    expect(effectiveRole(session(), 'owner')).toBe('owner');
  });

  it('keeps staff as staff and treats anything unknown as staff', () => {
    expect(effectiveRole(session({ role: 'staff', can_act_as_staff: false }), 'owner')).toBe('staff');
    expect(effectiveRole(session({ role: 'viewer', can_act_as_staff: false }), 'owner')).toBe('staff');
    expect(effectiveRole(null, 'owner')).toBe('staff');
  });
});

describe('loginErrorMessage', () => {
  it('explains each login failure in plain words', () => {
    expect(loginErrorMessage(new ApiError(401, 'UNAUTHORIZED', 'x'))).toBe('Usuário ou senha incorretos.');
    expect(loginErrorMessage(new ApiError(429, 'TOO_MANY_ATTEMPTS', 'x'))).toMatch(/15 minutos/);
    expect(loginErrorMessage(new ApiError(403, 'FORBIDDEN', 'x'))).toMatch(/nenhuma empresa/);
    expect(loginErrorMessage(new ApiError(400, 'VALIDATION_ERROR', 'x'))).toBe('Preencha o usuário e a senha.');
    expect(loginErrorMessage(new ApiError(0, 'NETWORK_ERROR', 'x'))).toMatch(/conexão/);
  });
});
