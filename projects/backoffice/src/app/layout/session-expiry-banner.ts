import { Component, inject, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { StaffSession } from '../features/auth/staff-session';

const TEXTS = {
  idle: 'Sua sessão vai terminar em 1 minuto por falta de uso.',
  absolute: 'Sua sessão vai terminar em 1 minuto (limite de 8 horas). Salve o que estiver fazendo.',
} as const;

/**
 * Faixa de aviso de expiração (BAUTH-06, contracts/auth-routes.md). Não é modal e não move o foco: `role="alert"`
 * anuncia o texto sem tirar a pessoa do que está fazendo. "Continuar" só existe no aviso de inatividade; o limite de 8
 * horas não se renova. "Sair" é tratado pelo `Shell`, o mesmo caminho do botão da barra.
 */
@Component({
  selector: 'app-session-expiry-banner',
  imports: [MatButtonModule],
  template: `
    @let warning = session.warning();
    @if (warning) {
      <div class="banner" role="alert">
        <p>{{ texts[warning] }}</p>
        <div class="actions">
          @if (warning === 'idle') {
            <button mat-flat-button type="button" (click)="continueSession()">Continuar</button>
          }
          <button mat-button type="button" (click)="signOut.emit()">Sair</button>
        </div>
      </div>
    }
  `,
  styles: `
    .banner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-050) var(--canal-space-100);
      padding: var(--canal-space-075) max(var(--canal-gutter-inline), env(safe-area-inset-left));
      /* Aviso de tempo: par de atenção (feature 006), não a cor de sucesso. */
      background: var(--canal-warning-container);
      color: var(--canal-on-warning-container);
    }
    p {
      margin: 0;
      flex: 1 1 16rem;
    }
    .actions {
      display: flex;
      gap: var(--canal-space-050);
    }
  `,
})
export class SessionExpiryBanner {
  protected readonly session = inject(StaffSession);
  protected readonly texts = TEXTS;
  readonly signOut = output<void>();

  protected continueSession(): void {
    // Um 401 aqui segue para o encerramento normal (errorInterceptor → StaffSession.end).
    this.session.continueSession().catch(() => undefined);
  }
}
