import { ApiError } from './api';

const MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: 'Alguns campos não estão corretos. Confira e tente de novo.',
  BAD_REQUEST: 'Não foi possível processar o pedido. Confira os dados.',
  UNAUTHORIZED: 'Sua sessão não é válida. Entre novamente.',
  FORBIDDEN: 'Você não tem acesso a esta área.',
  NOT_FOUND: 'Não encontramos este registro.',
  CONFLICT: 'Este registro mudou enquanto você olhava. Atualize a página e tente de novo.',
  INTERNAL_ERROR: 'Algo deu errado do nosso lado. Tente de novo em instantes.',
  NETWORK_ERROR: 'Sem conexão com o servidor. Verifique a internet e tente de novo.',
  INVALID_RESPONSE: 'O servidor respondeu de um jeito inesperado. Tente de novo.',
  TOO_MANY_ATTEMPTS: 'Muitas tentativas erradas. Espere 15 minutos e tente de novo.',
};

const FALLBACK = 'Algo deu errado. Tente de novo.';

export function describeError(error: unknown): string {
  if (error instanceof ApiError) return MESSAGES[error.code] ?? FALLBACK;
  return FALLBACK;
}
