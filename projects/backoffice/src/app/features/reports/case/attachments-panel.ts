import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
  type ElementRef,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { LoadingState, StaffDateTimePipe } from '@canal/shared';
import { downloadFile } from '@canal/shared/files';
import { finalize, type Subscription } from 'rxjs';
import {
  ATTACHMENT_ACCEPT,
  attachmentTypeLabel,
  classifyUploadError,
  formatBytes,
  uploaderLabel,
  validateStaffFile,
} from '../attachment-messages';
import { AttachmentsApi } from '../attachments.api';
import type { StaffAttachment } from '../attachments.types';
import { classifyCaseError } from '../case-messages';
import { closingResult, type CaseResult } from './case-result';

const DOWNLOAD_MISSING = 'Não foi possível baixar este anexo. A lista foi atualizada.';

/**
 * Aba "Anexos" do detalhe (BREP-05; feature 015, R4 a R6): lista dos arquivos guardados (só limpos), download por
 * `Blob` com o nome da lista (o conteúdo nunca abre no app) e envio da equipe, sempre interno, só para quem trata a
 * denúncia aberta. A lista só é buscada quando a aba aparece (cada leitura e cada download ficam na trilha) e vive só
 * nesta aba, destruída com a rota.
 */
@Component({
  selector: 'app-attachments-panel',
  imports: [LoadingState, MatButtonModule, StaffDateTimePipe],
  template: `
    <div data-testid="attachments">
      <h2 id="attachments-title">Anexos da denúncia</h2>
      <p class="notice" data-testid="scan-notice">
        Só ficam guardados os arquivos aprovados pelo antivírus. Os recusados não entram na lista.
      </p>
      @switch (state()) {
        @case ('loading') {
          <lib-loading-state label="Carregando os anexos…" />
        }
        @case ('error') {
          <div class="problem" role="alert">
            <p>Não foi possível carregar os anexos.</p>
            <button mat-stroked-button type="button" (click)="reload()">Tentar de novo</button>
          </div>
        }
        @case ('ready') {
          @if (items().length === 0) {
            <p>Nenhum anexo ainda.</p>
          } @else {
            <ul class="items" aria-labelledby="attachments-title">
              @for (a of items(); track a.id) {
                <li data-testid="attachment-item">
                  <div class="info">
                    <p class="name">{{ a.name }}</p>
                    <p class="meta">{{ typeLabel(a) }} · {{ size(a) }}</p>
                    <p class="meta">
                      Enviado por {{ uploader(a) }} em {{ a.createdAt | staffDateTime }}
                    </p>
                    @if (a.messageId) {
                      <p class="meta">Veio com uma mensagem</p>
                    }
                  </div>
                  <button
                    mat-stroked-button
                    type="button"
                    [attr.aria-label]="'Baixar ' + a.name"
                    [attr.aria-busy]="downloading() === a.id"
                    (click)="download(a)"
                  >
                    Baixar
                  </button>
                </li>
              }
            </ul>
          }
        }
      }

      @if (showUpload()) {
        <div class="upload">
          <p class="notice">
            O arquivo fica só para a equipe; o denunciante não o vê. Aceitos: PDF, PNG, JPEG ou
            texto (.txt), até 10 MB.
          </p>
          <input
            #picker
            type="file"
            class="picker"
            tabindex="-1"
            aria-hidden="true"
            [accept]="accept"
            (change)="chosen($event)"
          />
          <button
            mat-flat-button
            type="button"
            [disabled]="uploading() !== null || closedRefusal()"
            (click)="picker.click()"
          >
            Enviar arquivo
          </button>
          @if (uploading(); as name) {
            <p role="status" class="sending">Enviando e verificando {{ name }}…</p>
          }
        </div>
      } @else if (canWrite() && closed()) {
        <p class="closed">Esta denúncia foi encerrada e não aceita novos arquivos.</p>
      }
      @if (refusal()) {
        <p class="refusal" role="alert" data-testid="attachment-refusal">{{ refusal() }}</p>
      }
      <p role="status" class="announcer" data-testid="attachments-announcer">
        {{ announcement() }}
      </p>
    </div>
  `,
  styles: `
    h2 {
      font: var(--mat-sys-title-medium);
      margin: 0 0 var(--canal-space-075);
    }
    .notice {
      margin-top: 0;
      padding: var(--canal-space-075) var(--canal-space-100);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
      background: var(--mat-sys-surface-container);
    }
    .items {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--canal-space-075);
    }
    li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--canal-space-050) var(--canal-space-100);
      padding: var(--canal-space-075) var(--canal-space-100);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
    }
    .info {
      min-width: 0;
      flex: 1 1 16rem;
    }
    li p {
      margin: 0;
    }
    .name {
      font-weight: 700;
      overflow-wrap: anywhere;
    }
    .meta {
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
    }
    .upload,
    .closed {
      margin-top: var(--canal-space-150);
    }
    .picker {
      display: none;
    }
    .problem {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-075) var(--canal-space-100);
    }
    .refusal {
      color: var(--mat-sys-error);
      font-weight: 700;
    }
    .announcer:empty {
      margin: 0;
    }
  `,
})
export class AttachmentsPanel {
  readonly reportId = input.required<string>();
  /** Quem trata a denúncia envia (`reports.treat`); o DPO só lê e baixa (D20). */
  readonly canWrite = input(false);
  /** Denúncia encerrada (`closedAt` da API): sem envio. */
  readonly closed = input(false);
  /** Aba visível: a lista só é buscada na primeira vez que a aba aparece. */
  readonly active = input(false);
  readonly result = output<CaseResult>();

  private readonly api = inject(AttachmentsApi);
  private readonly picker = viewChild<ElementRef<HTMLInputElement>>('picker');
  private subscription: Subscription | null = null;
  private transfer: Subscription | null = null;

  protected readonly accept = ATTACHMENT_ACCEPT;
  protected readonly items = signal<readonly StaffAttachment[]>([]);
  protected readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  protected readonly downloading = signal<string | null>(null);
  protected readonly uploading = signal<string | null>(null);
  protected readonly refusal = signal('');
  /** O envio foi recusado porque a denúncia foi encerrada: sem novo envio (R6). */
  protected readonly closedRefusal = signal(false);
  protected readonly announcement = signal('');
  protected readonly showUpload = computed(
    () => this.canWrite() && (!this.closed() || this.closedRefusal()),
  );

  constructor() {
    effect(() => {
      if (this.active() && untracked(this.state) === 'idle') untracked(() => this.reload());
    });
    inject(DestroyRef).onDestroy(() => {
      this.subscription?.unsubscribe();
      this.transfer?.unsubscribe();
    });
  }

  protected typeLabel(a: StaffAttachment): string {
    return attachmentTypeLabel(a.mimeType);
  }

  protected size(a: StaffAttachment): string {
    return formatBytes(a.sizeBytes);
  }

  protected uploader(a: StaffAttachment): string {
    return uploaderLabel(a.uploadedBy);
  }

  protected reload(): void {
    this.subscription?.unsubscribe();
    this.state.set('loading');
    this.subscription = this.api.list(this.reportId()).subscribe({
      next: (items) => {
        this.items.set(items);
        this.state.set('ready');
      },
      error: (error: unknown) => this.failed(error, () => this.state.set('error')),
    });
  }

  /** Um download por vez; o arquivo vai direto para o navegador, com o nome da lista (R5). */
  protected download(a: StaffAttachment): void {
    if (this.downloading() !== null) return;
    this.refusal.set('');
    this.downloading.set(a.id);
    this.transfer = this.api
      .download(this.reportId(), a.id)
      .pipe(finalize(() => this.downloading.set(null)))
      .subscribe({
        next: (blob) => {
          downloadFile(a.name, blob);
          this.announcement.set(`Download de ${a.name} iniciado.`);
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.refusal.set(DOWNLOAD_MISSING);
            this.reload();
            return;
          }
          this.failed(error, () => undefined);
        },
      });
  }

  protected chosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    if (!file || this.uploading() !== null || this.closedRefusal()) return;
    const invalid = validateStaffFile(file);
    this.refusal.set(invalid ?? '');
    if (invalid) return;
    this.uploading.set(file.name);
    this.transfer = this.api
      .upload(this.reportId(), file)
      .pipe(finalize(() => this.uploading.set(null)))
      .subscribe({
        next: (created) => {
          if (this.state() === 'ready') this.items.update((items) => [...items, created]);
          this.announcement.set(`Arquivo ${created.name} enviado.`);
          this.picker()?.nativeElement.blur();
        },
        error: (error: unknown) => {
          const failure = classifyUploadError(error);
          switch (failure.kind) {
            case 'refused':
              this.refusal.set(failure.message);
              return;
            case 'closed':
              this.refusal.set(failure.message);
              this.closedRefusal.set(true);
              this.result.emit({ kind: 'refresh', message: '' });
              return;
            case 'not-found':
            case 'shredded':
              this.result.emit({ kind: 'gone', view: failure.kind });
              return;
            default:
              return;
          }
        },
      });
  }

  /** Leitura: 404/410 encerram a tela (a página trata); o resto fica nesta aba. */
  private failed(error: unknown, stay: () => void): void {
    const closing = closingResult(classifyCaseError(error));
    if (closing && closing.kind === 'gone') this.result.emit(closing);
    else stay();
  }
}
