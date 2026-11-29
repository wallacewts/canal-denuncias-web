import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { IdentityApi } from './identity.api';

export interface RevealDialogData {
  readonly protocol: string;
}

/** Largura dos diálogos da fila (configuração do MatDialog, fora do check:styles). */
export const REVEAL_DIALOG_WIDTH = 'min(32rem, calc(100vw - 2rem))';

/**
 * Confirmação da aprovação (BIDV-03; feature 015, R11): mostra a duração da janela lida dos parâmetros da API quando o
 * diálogo abre; sem a leitura, cita o parâmetro sem inventar um número. Fecha com `true` só ao confirmar.
 */
@Component({
  selector: 'app-approve-reveal-dialog',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>Aprovar pedido de identidade</h2>
    <mat-dialog-content>
      <p>Pedido da denúncia {{ data.protocol }}.</p>
      @switch (minutes()) {
        @case (undefined) {
          <p>Lendo a duração da janela de visualização…</p>
        }
        @case (null) {
          <p>
            A pessoa que pediu poderá ver a identidade pelo tempo do parâmetro "Janela de revelação
            de identidade" das configurações, a partir da aprovação.
          </p>
        }
        @default {
          <p>
            A pessoa que pediu poderá ver a identidade por {{ minutes() }} minutos a partir da
            aprovação.
          </p>
        }
      }
      <p>A aprovação fica registrada na trilha de auditoria.</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="ref.close(false)">Voltar</button>
      <button mat-flat-button type="button" (click)="ref.close(true)">Aprovar</button>
    </mat-dialog-actions>
  `,
})
export class ApproveRevealDialog {
  protected readonly data = inject<RevealDialogData>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<ApproveRevealDialog, boolean>>(MatDialogRef);
  protected readonly minutes = toSignal(inject(IdentityApi).windowMinutes());
}
