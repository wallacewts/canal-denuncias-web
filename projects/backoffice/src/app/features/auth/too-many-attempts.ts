import { signal } from '@angular/core';
// Entrada secundária, fora do bundle inicial (ver src/rate-limit.ts).
import { tooManyAttempts } from '@canal/shared/rate-limit';

/**
 * Espera do 429 `TOO_MANY_ATTEMPTS` numa tela de entrada (BAUTH-08, feature 010), com a mensagem da regra única da lib
 * (`tooManyAttempts`, feature 013). O limite da API conta igual para qualquer e-mail, então a mensagem não revela se a
 * conta existe. A espera fica só em memória do componente (nunca em armazenamento ou na URL). Com espera, o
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
