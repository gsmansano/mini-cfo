import { afterEach, describe, expect, it, vi } from 'vitest';
import { serverToday } from './today';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('serverToday', () => {
  it('keeps the Brazilian date late at night, when UTC is already on the next day', () => {
    expect(serverToday(new Date('2026-12-18T02:30:00Z'))).toBe('2026-12-17');
  });

  it('turns the day at midnight in Brazil, not at midnight UTC', () => {
    expect(serverToday(new Date('2026-12-18T02:59:59Z'))).toBe('2026-12-17');
    expect(serverToday(new Date('2026-12-18T03:00:00Z'))).toBe('2026-12-18');
  });

  it('crosses months and years in the business time zone', () => {
    expect(serverToday(new Date('2027-01-01T01:00:00Z'))).toBe('2026-12-31');
  });

  it('follows APP_TIME_ZONE when it is set', () => {
    vi.stubEnv('APP_TIME_ZONE', 'UTC');
    expect(serverToday(new Date('2026-12-18T02:30:00Z'))).toBe('2026-12-18');
  });
});
