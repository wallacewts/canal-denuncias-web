import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

export interface TemporaryPasswordData {
  readonly name: string;
  readonly email: string;
  readonly temporaryPassword: string;
}

/**
 * Senha provisória exibida uma única vez (BADM-02, research R2). A senha só existe nos dados deste diálogo: fechar,
 * navegar, recarregar ou encerrar a sessão (a página fecha os diálogos ao ser destruída) apaga a senha, que nunca vai
 * para arquivo, URL, armazenamento ou console. Sem download.
 */
@Component({
  selector: 'app-temporary-password-dialog',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>Senha provisória de {{ data.name }}</h2>
    <mat-dialog-content>
      <p class="warning">
        Entregue esta senha à pessoa por um canal seguro (pessoalmente ou por telefone, nunca por
        e-mail ou chat). Ela será pedida para trocar a senha e cadastrar o segundo fator no primeiro
        acesso. Depois de fechar, a senha não pode ser vista de novo.
      </p>
      <p class="label">Senha de {{ data.email }}</p>
      <p class="password" data-testid="temporary-password">{{ data.temporaryPassword }}</p>
      <button mat-stroked-button type="button" (click)="copy()">Copiar</button>
      <p role="status" class="status">{{ copyStatus() }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-flat-button type="button" (click)="close()">Fechar</button>
    </mat-dialog-actions>
  `,
  styles: `
    .warning {
      max-width: var(--canal-width-reading);
    }
    .label {
      margin: 0;
      color: var(--mat-sys-on-surface-variant);
      overflow-wrap: anywhere;
    }
    .password {
      font: var(--mat-sys-title-medium);
      font-family: monospace;
      user-select: all;
      overflow-wrap: anywhere;
      margin: var(--canal-space-025) 0 var(--canal-space-075);
    }
    .status:empty {
      margin: 0;
    }
  `,
})
export class TemporaryPasswordDialog {
  protected readonly data = inject<TemporaryPasswordData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<TemporaryPasswordDialog, void>>(MatDialogRef);
  protected readonly copyStatus = signal('');

  protected async copy(): Promise<void> {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('sem área de transferência');
      await navigator.clipboard.writeText(this.data.temporaryPassword);
      this.copyStatus.set('Senha copiada.');
    } catch {
      this.copyStatus.set('Não foi possível copiar. Selecione a senha e copie manualmente.');
    }
  }

  protected close(): void {
    this.ref.close();
  }
}
