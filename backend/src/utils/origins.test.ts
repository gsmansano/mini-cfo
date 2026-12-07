import { afterEach, describe, expect, it, vi } from 'vitest';
import { allowedOrigin } from './origins';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('allowedOrigin', () => {
  it('allows local and home network origins in development only', () => {
    vi.stubEnv('NODE_ENV', 'development');
    expect(allowedOrigin('http://localhost:3000')).toBe('http://localhost:3000');
    expect(allowedOrigin('http://192.168.0.12:3000')).toBe('http://192.168.0.12:3000');
    expect(allowedOrigin('https://evil.example')).toBeNull();
    expect(allowedOrigin('http://localhost.evil.example')).toBeNull();

    vi.stubEnv('NODE_ENV', 'production');
    expect(allowedOrigin('http://localhost:3000')).toBeNull();
  });

  it('allows the configured web origins', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('WEB_ORIGINS', 'https://app.example.com/, https://www.example.com');
    expect(allowedOrigin('https://app.example.com')).toBe('https://app.example.com');
    expect(allowedOrigin('https://www.example.com')).toBe('https://www.example.com');
    expect(allowedOrigin('https://other.example.com')).toBeNull();
    expect(allowedOrigin('')).toBeNull();
  });
});
