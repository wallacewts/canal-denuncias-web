import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { ConfirmDialog, PageHeader, PortalDatePipe } from '@canal/shared';
import { type Observable, of, tap } from 'rxjs';
import { uploadFailureText } from '../attachments/attachment-errors';
import { formatBytes } from '../attachments/attachment-rules';
import { AttachmentUploads, type UploadItem } from './attachment-uploads';
import { ReceiptState } from './receipt.state';
import { downloadReceipt } from './receipt-file';

type CopyTarget = 'protocol' | 'accessKey';
const COPY_LABELS: Record<CopyTarget, string> = { protocol: 'Protocolo', accessKey: 'Chave' };
const UPLOADING_TITLE = 'Sair antes de terminar o envio dos anexos?';

/**
 * Tela do protocolo (PACC-01). Mostra protocolo e chave uma única vez, a partir da memória. Recarregar, sair ou
 * concluir apaga os dois. Nada aparece na URL, no título ou no console.
 */
@Component({
  selector: 'app-protocol-issued-page',
  imports: [
    MatButtonModule,
    MatCheckboxModule,
    MatProgressBarModule,
    RouterLink,
    PageHeader,
    PortalDatePipe,
  ],
  template: `
    <lib-page-header title="Protocolo gerado" />
    @if (receipt.receipt(); as r) {
      <p class="warning">
        <strong>Esta é a única vez que a chave aparece.</strong> Não é possível recuperá-la. Sem
        ela, você não consegue acompanhar a denúncia. Anote, copie ou baixe agora.
      </p>
      <dl>
        <dt>Protocolo</dt>
        <dd>
          <span class="value" data-testid="protocol">{{ r.protocol }}</span>
        </dd>
        <dt>Chave de acompanhamento</dt>
        <dd>
          <span class="value" data-testid="access-key">{{ r.accessKey }}</span>
        </dd>
        <dt>Recebida em</dt>
        <dd>
          <span data-testid="received-on">{{ r.receivedOn | portalDate }}</span>
        </dd>
      </dl>
      <div class="actions">
        <button mat-stroked-button type="button" (click)="copy('protocol')">
          Copiar protocolo
        </button>
        <button mat-stroked-button type="button" (click)="copy('accessKey')">Copiar chave</button>
        <button mat-stroked-button type="button" (click)="download()">
          Baixar comprovante (.txt)
        </button>
      </div>
      <p role="status" class="status">{{ copyStatus() }}</p>
      @if (uploads.items().length) {
        <section aria-labelledby="uploads-title" class="uploads">
          <h2 id="uploads-title">Anexos</h2>
          <ul aria-label="Envio dos anexos">
            @for (item of uploads.items(); track item.id) {
              <li>
                <span class="name">{{ item.name }}</span>
                <span class="size">{{ size(item.sizeBytes) }}</span>
                <span [class.error]="item.status === 'failed'">{{ statusText(item) }}</span>
                @if (item.status === 'sending') {
                  <mat-progress-bar mode="indeterminate" aria-label="Enviando o arquivo" />
                }
              </li>
            }
          </ul>
          <p role="status" data-testid="uploads-status">{{ uploadsStatus() }}</p>
          @if (!uploads.running() && uploads.failedCount() > 0) {
            <p role="alert" class="error" data-testid="uploads-failed">
              Os anexos não enviados podem ser enviados pelo acompanhamento: consulte a denúncia com
              o protocolo e a chave.
            </p>
          }
        </section>
      }
      <mat-checkbox
        [checked]="receipt.acknowledged()"
        (change)="receipt.setAcknowledged($event.checked)"
      >
        Guardei o protocolo e a chave
      </mat-checkbox>
      <div class="actions">
        <button
          mat-flat-button
          type="button"
          [disabled]="!receipt.acknowledged()"
          (click)="finish()"
        >
          Concluir
        </button>
      </div>
    } @else {
      <p>
        O protocolo e a chave não podem mais ser exibidos. Se você enviou uma denúncia, use os dados
        que guardou.
      </p>
      <div class="actions">
        <a mat-button routerLink="/consultar">Consultar uma denúncia</a>
        <a mat-button routerLink="/">Ir para o início</a>
      </div>
    }
  `,
  styles: `
    .warning {
      max-width: var(--canal-width-reading);
    }
    dt {
      font-weight: 700;
    }
    dd {
      margin: 0 0 var(--canal-space-075);
    }
    .value {
      font: var(--mat-sys-title-medium);
      font-family: monospace;
      user-select: all;
      overflow-wrap: anywhere;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--canal-space-075) var(--canal-space-100);
      margin-block: var(--canal-space-100);
    }
    .status {
      min-height: 1.25rem;
    }
    .uploads h2 {
      font: var(--mat-sys-title-medium);
      margin: 0 0 var(--canal-space-050);
    }
    .uploads ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--canal-space-050);
    }
    .uploads li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-025) var(--canal-space-075);
      padding: var(--canal-space-050) var(--canal-space-075);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
    }
    .uploads mat-progress-bar {
      flex-basis: 100%;
    }
    .name {
      overflow-wrap: anywhere;
      font-weight: 500;
    }
    .size {
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
    .error {
      color: var(--mat-sys-error);
      font-weight: 700;
    }
  `,
})
export class ProtocolIssuedPage {
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmDialog);
  protected readonly receipt = inject(ReceiptState);
  protected readonly uploads = inject(AttachmentUploads);
  protected readonly copyStatus = signal('');
  protected readonly size = formatBytes;

  /** Anúncio do envio dos anexos (PNEW-07): progresso durante o envio e o resultado no fim. */
  protected readonly uploadsStatus = computed(() => {
    const total = this.uploads.items().length;
    const failed = this.uploads.failedCount();
    if (this.uploads.running())
      return `Enviando os anexos: ${Math.min(total, this.uploads.sentCount() + failed + 1)} de ${total}.`;
    if (failed === 0) return 'Todos os anexos foram enviados.';
    return failed === 1 ? '1 anexo não foi enviado.' : `${failed} anexos não foram enviados.`;
  });

  protected statusText(item: UploadItem): string {
    switch (item.status) {
      case 'pending':
        return 'Aguardando';
      case 'sending':
        return 'Enviando…';
      case 'sent':
        return 'Enviado';
      default:
        return `Não enviado: ${item.failure ? uploadFailureText(item.failure) : ''}`;
    }
  }

  /** Copia com a área de transferência; se ela não existir ou for negada, orienta a copiar manualmente (R11). */
  protected async copy(target: CopyTarget): Promise<void> {
    const r = this.receipt.receipt();
    if (!r) return;
    const label = COPY_LABELS[target];
    const fallback = `Não foi possível copiar automaticamente: selecione o texto e copie. ${label} continua na tela.`;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('sem área de transferência');
      await navigator.clipboard.writeText(r[target]);
      this.copyStatus.set(`${label} copiad${target === 'protocol' ? 'o' : 'a'}.`);
    } catch {
      this.copyStatus.set(fallback);
    }
  }

  protected download(): void {
    const r = this.receipt.receipt();
    if (r) downloadReceipt(r);
  }

  /**
   * Usado pelo `leaveProtocolGuard`. Sem comprovante (já concluído, recarregado ou apagado por inatividade), sai sem
   * perguntar. Com comprovante, pede confirmação e, se a pessoa sair, apaga protocolo e chave.
   */
  canLeave(): boolean | Observable<boolean> {
    if (!this.receipt.hasReceipt()) return true;
    const uploading = this.uploads.running();
    return this.confirm
      .open({
        title: uploading ? UPLOADING_TITLE : 'Sair sem guardar?',
        message: uploading
          ? 'Os anexos que ainda não foram enviados serão descartados, e o protocolo e a chave não poderão ser exibidos de novo. Confira se você os guardou.'
          : 'O protocolo e a chave não poderão ser exibidos de novo. Confira se você os guardou.',
        confirmLabel: 'Sair',
        cancelLabel: 'Ficar',
      })
      .pipe(
        tap((leave) => {
          if (!leave) return;
          this.uploads.cancel();
          this.receipt.clear();
        }),
      );
  }

  /** Concluir com anexos ainda em envio pede confirmação antes (FR-008). */
  protected finish(): void {
    const confirmed = this.uploads.running()
      ? this.confirm.open({
          title: UPLOADING_TITLE,
          message:
            'Os anexos que ainda não foram enviados serão descartados. Você pode enviá-los depois pelo acompanhamento.',
          confirmLabel: 'Sair',
          cancelLabel: 'Ficar',
        })
      : of(true);
    confirmed.subscribe((leave) => {
      if (!leave) return;
      this.uploads.cancel();
      this.receipt.clear();
      void this.router.navigateByUrl('/');
    });
  }
}
