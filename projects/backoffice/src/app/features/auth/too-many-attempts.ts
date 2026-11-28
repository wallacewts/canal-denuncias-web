import { signal } from '@angular/core';

const DEFAULT_MESSAGE = 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.';

/**
 * Mensagem e espera do 429 `TOO_MANY_ATTEMPTS` da entrada da equipe (BAUTH-08, feature 010): a espera do `Retry-After`
 * (segundos) arredondada para cima em minutos, mínimo 1, na voz do design system. O limite da API conta igual para
 * qualquer e-mail (IP e HMAC do e-mail normalizado), então a mensagem não revela se a conta existe. Sem o cabeçalho, ou
 * com um valor que não seja um número de segundos, fica o texto padrão e não há espera. Mesma regra do portal
 * (`features/tracking/too-many-attempts.ts`); unificar na lib depois (plano, princípio VIII).
 */
export function tooManyAttempts(retryAfter: string | null): {
  message: string;
  waitMs: number | null;
} {
  const seconds = retryAfter !== null && /^\d+$/.test(retryAfter.trim()) ? Number(retryAfter) : NaN;
  if (!Number.isFinite(seconds)) return { message: DEFAULT_MESSAGE, waitMs: null };
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return {
    message: `Muitas tentativas em pouco tempo. Aguarde ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'} e tente de novo.`,
    waitMs: seconds * 1000,
  };
}

/**
 * Espera do 429 numa tela de entrada: só em memória do componente (nunca em armazenamento ou na URL). Com espera, o
 * botão fica indisponível até o fim e a mensagem some sozinha; o componente chama `clear()` ao ser destruído.
 */
export class AttemptsWait {
  readonly message = signal<string | null>(null);
  readonly blocked = signal(false);
  private timer: ReturnType<typeof setTimeout> | null = null;

  start(retryAfter: string | null): void {
    this.clear();
    const { message, waitMs } = tooManyAttempts(retryAfter);
    this.message.set(message);
    if (waitMs === null) return;
    this.blocked.set(true);
    this.timer = setTimeout(() => this.clear(), waitMs);
  }

  clear(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.blocked.set(false);
    this.message.set(null);
  }
}
