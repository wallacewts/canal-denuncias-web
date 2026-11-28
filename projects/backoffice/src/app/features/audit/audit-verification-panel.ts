import { DestroyRef, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { LoadingState, StaffDateTimePipe, StatusChip } from '@canal/shared';
import { finalize } from 'rxjs';
import { AuditApi } from './audit.api';
import type { VerificationResult } from './audit.types';

const count = new Intl.NumberFormat('pt-BR');
const records = (n: number, suffix: string) =>
  `${count.format(n)} ${n === 1 ? 'registro verificado' : 'registros verificados'}${suffix}`;

/**
 * Verificação de integridade da cadeia de hash (BAUD-02, AUDIT-07). A API é síncrona e não informa progresso parcial:
 * a tela mostra o progresso até a resposta e impede uma segunda verificação ao mesmo tempo. `firstBrokenId` e
 * `anchoredAt` são ids de registro (o nome do segundo é da API). Erros seguem a base de erros do backoffice (R7).
 */
@Component({
  selector: 'app-audit-verification-panel',
  imports: [LoadingState, MatButtonModule, StaffDateTimePipe, StatusChip],
  template: `
    <section class="panel" aria-labelledby="audit-verification-title">
      <h2 id="audit-verification-title">Integridade da cadeia</h2>
      <p>Confere se algum registro da trilha foi alterado ou removido.</p>
      <button mat-flat-button type="button" [disabled]="running()" (click)="verify()">
        Verificar integridade
      </button>
      @if (running()) {
        <lib-loading-state label="Verificando a integridade da cadeia…" />
      } @else if (outcome(); as done) {
        <div
          class="result"
          data-testid="verification-result"
          [attr.role]="done.result.ok ? 'status' : 'alert'"
        >
          @if (done.result.ok) {
            <lib-status-chip label="Cadeia íntegra" tone="success" />
            <p>{{ checked(done.result.checked, ' em ') }}{{ done.at | staffDateTime }}.</p>
            @if (done.result.anchoredAt) {
              <p>
                A verificação partiu do registro nº {{ done.result.anchoredAt }}, o primeiro depois
                do último expurgo.
              </p>
            }
          } @else {
            <lib-status-chip label="Cadeia com divergência" tone="danger" />
            @if (done.result.firstBrokenId) {
              <p class="broken">Primeiro registro divergente: nº {{ done.result.firstBrokenId }}</p>
            }
            <p>{{ checked(done.result.checked, ' antes dele.') }}</p>
          }
        </div>
      }
    </section>
  `,
  styles: `
    .panel {
      display: grid;
      justify-items: start;
      gap: var(--canal-space-075);
      padding: var(--canal-space-100);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-medium);
      background: var(--mat-sys-surface-container-low);
    }
    h2 {
      font: var(--mat-sys-title-large);
      margin: 0;
    }
    p {
      margin: 0;
    }
    .result {
      display: grid;
      justify-items: start;
      gap: var(--canal-space-050);
    }
    .broken {
      font: var(--mat-sys-title-medium);
      color: var(--mat-sys-error);
    }
  `,
})
export class AuditVerificationPanel {
  private readonly api = inject(AuditApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly running = signal(false);
  protected readonly outcome = signal<{ result: VerificationResult; at: Date } | null>(null);

  protected verify(): void {
    if (this.running()) return;
    this.running.set(true);
    this.outcome.set(null);
    this.api
      .verify()
      .pipe(
        finalize(() => this.running.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (result) => this.outcome.set({ result, at: new Date() }),
        // Erro: a mensagem é a do tratamento global; a tela só volta ao estado parado.
        error: () => undefined,
      });
  }

  protected checked(n: number, suffix: string): string {
    return records(n, suffix);
  }
}
