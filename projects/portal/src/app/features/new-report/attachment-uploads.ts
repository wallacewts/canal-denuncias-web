import { Injectable, type OnDestroy, computed, inject, signal } from '@angular/core';
import {
  EMPTY,
  type Subscription,
  catchError,
  concatMap,
  finalize,
  from,
  map,
  of,
  switchMap,
} from 'rxjs';
import { type UploadFailure, classifyUploadError } from '../attachments/attachment-errors';
import { AttachmentsApi } from '../attachments/attachments.api';
import type { ReportReceipt } from './report-submission.model';

export type UploadStatus = 'pending' | 'sending' | 'sent' | 'failed';

export interface UploadItem {
  readonly id: number;
  /** Nome local do arquivo, só para a tela (a API guarda como `anexo-N.ext`). */
  readonly name: string;
  readonly sizeBytes: number;
  readonly status: UploadStatus;
  readonly failure: UploadFailure | null;
}

/**
 * Envio dos anexos do wizard depois do 201 da denúncia (PNEW-07; feature 014 R1 e R2), com escopo da rota-pai
 * `/nova-denuncia` (fornecido pelo `NewReportFlow`). Abre o acesso com o protocolo e a chave recém-criados, envia um
 * arquivo por vez com essa credencial (token de contexto, nunca a `ReporterSession`, para não trocar a de um
 * acompanhamento aberto na mesma aba) e encerra a credencial no servidor no fim, no `cancel()` e ao destruir o fluxo. A
 * credencial e os arquivos ficam só na memória deste serviço.
 */
@Injectable()
export class AttachmentUploads implements OnDestroy {
  private readonly api = inject(AttachmentsApi);
  private readonly itemsState = signal<UploadItem[]>([]);
  private readonly runningState = signal(false);
  private bearer: string | null = null;
  private subscription: Subscription | null = null;

  readonly items = this.itemsState.asReadonly();
  readonly running = this.runningState.asReadonly();
  readonly sentCount = computed(() => this.itemsState().filter((i) => i.status === 'sent').length);
  readonly failedCount = computed(
    () => this.itemsState().filter((i) => i.status === 'failed').length,
  );

  start(receipt: ReportReceipt, files: readonly File[]): void {
    this.cancel();
    if (!files.length) return;
    this.itemsState.set(
      files.map((file, id) => ({
        id,
        name: file.name,
        sizeBytes: file.size,
        status: 'pending',
        failure: null,
      })),
    );
    this.runningState.set(true);
    this.subscription = this.api
      .openUploadAccess(receipt.protocol, receipt.accessKey)
      .pipe(
        catchError((error: unknown) => {
          const failure = classifyUploadError(error);
          this.itemsState.update((items) =>
            items.map((item) => ({ ...item, status: 'failed', failure })),
          );
          return EMPTY;
        }),
        switchMap((token) => {
          this.bearer = token;
          return from(files.map((file, id) => ({ file, id }))).pipe(
            concatMap(({ file, id }) => {
              this.patch(id, { status: 'sending' });
              return this.api.upload(file, { bearer: token }).pipe(
                map(() => this.patch(id, { status: 'sent' })),
                catchError((error: unknown) =>
                  of(this.patch(id, { status: 'failed', failure: classifyUploadError(error) })),
                ),
              );
            }),
          );
        }),
        finalize(() => {
          this.runningState.set(false);
          this.revoke();
        }),
      )
      .subscribe();
  }

  /** Interrompe o envio (sair, concluir, inatividade), encerra a credencial e apaga o andamento. */
  cancel(): void {
    this.subscription?.unsubscribe();
    this.subscription = null;
    this.revoke();
    this.runningState.set(false);
    this.itemsState.set([]);
  }

  ngOnDestroy(): void {
    this.cancel();
  }

  private patch(id: number, change: Partial<UploadItem>): void {
    this.itemsState.update((items) =>
      items.map((item) => (item.id === id ? { ...item, ...change } : item)),
    );
  }

  private revoke(): void {
    const bearer = this.bearer;
    this.bearer = null;
    if (bearer) this.api.closeUploadAccess(bearer).subscribe({ error: () => undefined });
  }
}
