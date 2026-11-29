import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import type { RevealDialogData } from './approve-reveal-dialog';

/** Confirmação da rejeição (BIDV-03; feature 015, R11). Fecha com `true` só ao confirmar. */
@Component({
  selector: 'app-reject-reveal-dialog',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>Rejeitar pedido de identidade</h2>
    <mat-dialog-content>
      <p>Pedido da denúncia {{ data.protocol }}.</p>
      <p>
        A pessoa que pediu verá o pedido como rejeitado e poderá fazer um novo pedido. A rejeição
        fica registrada na trilha de auditoria.
      </p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="ref.close(false)">Voltar</button>
      <button mat-flat-button type="button" (click)="ref.close(true)">Rejeitar</button>
    </mat-dialog-actions>
  `,
})
export class RejectRevealDialog {
  protected readonly data = inject<RevealDialogData>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<RejectRevealDialog, boolean>>(MatDialogRef);
}
