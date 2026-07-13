import { Context, Next } from 'hono';
import { AnyZodObject, ZodError, ZodTypeAny } from 'zod';
import { createError } from '../utils/errors';

export const validateBody = (schema: ZodTypeAny) => {
  return async (c: Context, next: Next) => {
    try {
      const body = await c.req.json();
      const parsed = await schema.parseAsync(body);
      c.set('validatedBody', parsed);
      await next();
    } catch (error) {
      if (error instanceof ZodError) {
        return c.json(
          createError('VALIDATION_ERROR', 'Invalid request body', error.format()),
          400
        );
      }
      return c.json(
        createError('BAD_REQUEST', 'Unable to parse request body'),
        400
      );
    }
  };
};

export const validateQuery = (schema: ZodTypeAny) => {
  return async (c: Context, next: Next) => {
    try {
      const query = c.req.query();
      const parsed = await schema.parseAsync(query);
      c.set('validatedQuery', parsed);
      await next();
    } catch (error) {
      if (error instanceof ZodError) {
        return c.json(
          createError('VALIDATION_ERROR', 'Invalid query parameters', error.format()),
          400
        );
      }
      return c.json(
        createError('BAD_REQUEST', 'Unable to parse query parameters'),
        400
      );
    }
  };
};

declare module 'hono' {
  interface ContextVariableMap {
    validatedBody: any;
    validatedQuery: any;
  }
}
