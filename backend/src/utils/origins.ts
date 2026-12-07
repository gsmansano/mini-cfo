import { isProduction } from './session';

const DEV_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3})(:\d+)?$/;

export function configuredOrigins(): string[] {
  return (process.env.WEB_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function allowedOrigin(origin: string): string | null {
  if (!origin) return null;
  if (configuredOrigins().includes(origin)) return origin;
  if (!isProduction() && DEV_ORIGIN.test(origin)) return origin;
  return null;
}
