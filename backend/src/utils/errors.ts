export type ErrorCode = 
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'INTERNAL_ERROR'
  | 'BAD_REQUEST';

export function createError(code: ErrorCode, message: string, details: any = {}) {
  return {
    error: {
      code,
      message,
      details
    }
  };
}
