/** Abertura padrão da mensagem do 429 (`TOO_MANY_ATTEMPTS`). */
const DEFAULT_LEAD = 'Muitas tentativas em pouco tempo.';

/** Abertura do 429 do envio de mensagem do portal (`TOO_MANY_MESSAGES`, MSG-01). */
export const TOO_MANY_MESSAGES_LEAD = 'Muitas mensagens em pouco tempo.';

/**
 * Mensagem e espera de um 429 com `Retry-After`, na voz do design system ("Muitas tentativas em pouco tempo. Aguarde N
 * minutos e tente de novo."): a espera em segundos arredondada para cima em minutos, mínimo 1. Sem o cabeçalho, ou com
 * um valor que não seja um número inteiro de segundos, fica "alguns minutos" e não há espera (`waitMs: null`); o valor
 * recebido nunca aparece no texto. Os limites da API contam igual para protocolo ou conta existente ou não (D76 e
 * BAUTH-08), então a mensagem não revela nada.
 *
 * Regra única do portal (abertura do acesso e envio de mensagem do acompanhamento) e do backoffice (`AttemptsWait` das
 * telas de entrada), unificada na feature 013. Exportada por `@canal/shared/rate-limit`, nunca pelo barril nem por
 * `@canal/shared/http` (que está no bundle inicial).
 */
export function tooManyAttempts(
  retryAfter: string | null,
  lead = DEFAULT_LEAD,
): { message: string; waitMs: number | null } {
  const seconds = retryAfter !== null && /^\d+$/.test(retryAfter.trim()) ? Number(retryAfter) : NaN;
  if (!Number.isFinite(seconds)) {
    return { message: `${lead} Aguarde alguns minutos e tente de novo.`, waitMs: null };
  }
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return {
    message: `${lead} Aguarde ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'} e tente de novo.`,
    waitMs: seconds * 1000,
  };
}
