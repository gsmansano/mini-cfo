export type ErrorCode = 
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INTERNAL_ERROR'
  | 'BAD_REQUEST'
  | 'TOO_MANY_ATTEMPTS';

export function createError(code: ErrorCode, message: string, details: any = {}) {
  return {
    error: {
      code,
      message,
      details
    }
  };
}
