import type { Context } from 'hono';
import { createError } from './errors';

export type Failure = { status: 400 | 403 | 404 | 409; body: ReturnType<typeof createError> };

export type Checked<T extends object> = ({ ok: true } & T) | { ok: false; failure: Failure };

export const fail = (c: Context, failure: Failure) => c.json(failure.body, failure.status);
