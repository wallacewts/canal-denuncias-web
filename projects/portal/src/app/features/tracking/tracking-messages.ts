import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FieldErrorLink, FormFieldError, PortalDatePipe, SensitiveInput } from '@canal/shared';
// Entrada secundária: o barril colocaria a lib inteira no bundle inicial (ver src/http.ts).
import { errorCodes } from '@canal/shared/http';
import { TOO_MANY_MESSAGES_LEAD, tooManyAttempts } from '@canal/shared/rate-limit';
import {
  EMPTY,
  type Observable,
  catchError,
  concatMap,
  finalize,
  forkJoin,
  from,
  map,
  of,
  tap,
  toArray,
} from 'rxjs';
import { classifyUploadError, uploadFailureText } from '../attachments/attachment-errors';
import type { PublicAttachment } from '../attachments/attachment.model';
import { AttachmentPicker } from '../attachments/attachment-picker';
import { AttachmentsApi } from '../attachments/attachments.api';
import { DOWNLOAD_FAILED } from './tracking-attachments';
import { ReporterAccess } from './reporter-access';
import { MESSAGE_AUTHOR_LABELS } from './tracking-labels';
import { TrackingApi } from './tracking.api';
import type { MessageAuthor } from './tracking.model';
import { TrackingViewState } from './tracking-view.state';

/**
 * Limite do texto da mensagem (MSG-01). A API conta pontos de código; o portal conta unidades UTF-16 (o `length` do
 * JavaScript), que nunca são menos que os pontos de código: o limite do portal é igual ou mais estrito, e um texto aceito
 * aqui nunca é recusado pela API por tamanho.
 */
export const MAX_MESSAGE_LENGTH = 5_000;

/** Textos do envio que a tela trata no próprio formulário (o rascunho continua no campo). */
export const SEND_FAILURES = {
  invalid: 'A mensagem não foi aceita. Revise o texto e tente de novo.',
  limit:
    'Você chegou ao limite de mensagens desta denúncia e não pode enviar novas. As respostas da equipe de apuração continuam aparecendo aqui.',
  conflict: 'A denúncia mudou enquanto você escrevia. Confira o andamento e tente de novo.',
  closed:
    'Sua mensagem não foi enviada porque a denúncia foi encerrada. O texto que você escreveu continua abaixo.',
} as const;

/**
 * Mensagens com a equipe (PTRK-02): lista em ordem, "Equipe de apuração" sem nome, só datas, busca só pelo botão
 * "Atualizar" (Q1), envio protegido contra clique duplo. Texto exibido por interpolação, nunca como HTML. Complementos
 * com anexos (PTRK-03): arquivos junto com a mensagem (enviada primeiro, os anexos ligados a ela) ou sozinhos, e os
 * anexos ligados a cada mensagem aparecem junto dela.
 */
@Component({
  selector: 'app-tracking-messages',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    PortalDatePipe,
    SensitiveInput,
    FormFieldError,
    FieldErrorLink,
    AttachmentPicker,
  ],
  template: `
    <section aria-labelledby="messages-title">
      <div class="heading">
        <h2 id="messages-title">Mensagens</h2>
        <button mat-stroked-button type="button" [disabled]="refreshing()" (click)="refresh()">
          Atualizar
        </button>
      </div>
      <p aria-live="polite" data-testid="messages-live" class="live">{{ liveText() }}</p>
      @if (unavailable()) {
        <p data-testid="messages-unavailable">
          Não foi possível carregar as mensagens agora. Tente de novo em alguns minutos.
        </p>
      } @else if (messages().length) {
        <ol data-testid="messages" class="messages">
          @for (m of messages(); track m.id) {
            <li [class.team]="m.author === 'TEAM'">
              <p class="meta">
                <strong>{{ author(m.author) }}</strong> · <span>{{ m.sentOn | portalDate }}</span>
              </p>
              <p class="body">{{ m.body }}</p>
              @if (linked().get(m.id); as files) {
                <div class="linked" role="group" aria-label="Anexos da mensagem">
                  @for (a of files; track a.id) {
                    <p>
                      <span class="name">Anexo: {{ a.name }}</span>
                      <button mat-button type="button" (click)="download(a)">
                        Baixar {{ a.name }}
                      </button>
                    </p>
                  }
                </div>
              }
            </li>
          }
        </ol>
      } @else {
        <p>Ainda não há mensagens.</p>
        @if (canReply()) {
          <p>Use o campo abaixo para escrever à equipe de apuração.</p>
        }
      }
      @if (unavailable()) {
        <!-- Sem as mensagens, a resposta fica escondida até o Atualizar carregá-las. -->
      } @else if (canReply()) {
        <form [formGroup]="form" (ngSubmit)="send()" novalidate>
          <mat-form-field appearance="outline">
            <mat-label>Sua mensagem</mat-label>
            <textarea
              matInput
              id="reply-field"
              rows="5"
              [formControl]="reply"
              appSensitiveInput
              [spellcheckAllowed]="true"
              [libFieldError]="replyError"
            ></textarea>
            <mat-hint>Restam {{ remaining() }} caracteres</mat-hint>
          </mat-form-field>
          <lib-form-field-error
            #replyError
            [control]="reply"
            [messages]="{
              required: 'Escreva a mensagem antes de enviar.',
              maxlength: 'Use no máximo 5.000 caracteres.',
            }"
          />
          <app-attachment-picker [(files)]="files" [notes]="notes()" [locked]="sending()" />
          @if (attachmentOnly()) {
            <p class="note" data-testid="attachment-only-note">
              O anexo sozinho não conta como resposta. Para responder à equipe, escreva uma
              mensagem.
            </p>
          }
          @if (sendFailure(); as failure) {
            <p role="alert" class="error" data-testid="send-failure">{{ failure }}</p>
          }
          <p role="status" class="status">{{ sendingText() }}</p>
          <button mat-flat-button type="submit" [disabled]="sending() || !canSend()">
            {{ replyValue().trim() || !files().length ? 'Enviar mensagem' : 'Enviar anexos' }}
          </button>
        </form>
      } @else {
        <p data-testid="closed-note">
          Esta denúncia foi encerrada. Você ainda pode ler as mensagens, mas não pode enviar novas.
        </p>
        @if (unsent() && replyValue()) {
          <!-- 409 REPORT_CLOSED: o rascunho não se perde; fica só para leitura. -->
          <p role="alert" class="error" data-testid="send-failure">{{ closedFailure }}</p>
          <mat-form-field appearance="outline">
            <mat-label>Mensagem não enviada</mat-label>
            <textarea
              matInput
              rows="5"
              readonly
              [formControl]="reply"
              appSensitiveInput
              [spellcheckAllowed]="true"
            ></textarea>
          </mat-form-field>
        }
      }
      @if (downloadFailed()) {
        <p role="alert" class="error" data-testid="message-download-failed">
          {{ downloadFailedText }}
        </p>
      }
    </section>
  `,
  styles: `
    .heading {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--canal-space-050);
    }
    h2 {
      font: var(--mat-sys-title-medium);
      margin: 0;
    }
    .messages {
      list-style: none;
      margin: 0 0 var(--canal-space-100);
      padding: 0;
      display: grid;
      gap: var(--canal-space-075);
    }
    .messages li {
      padding: var(--canal-space-075) var(--canal-space-100);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
    }
    .messages li.team {
      background: var(--mat-sys-surface-container);
    }
    .meta {
      margin: 0 0 var(--canal-space-025);
      font: var(--mat-sys-body-small);
    }
    .body {
      margin: 0;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    form {
      display: grid;
      gap: var(--canal-space-025);
    }
    .error {
      color: var(--mat-sys-error);
      font-weight: 700;
    }
    .live:empty,
    .status:empty {
      margin: 0;
    }
    .linked {
      margin: var(--canal-space-050) 0 0;
    }
    .linked p {
      margin: 0;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 var(--canal-space-050);
    }
    .name {
      overflow-wrap: anywhere;
    }
    .note {
      margin: 0;
      max-width: var(--canal-width-reading);
      font-weight: 500;
    }
  `,
})
export class TrackingMessages {
  private readonly api = inject(TrackingApi);
  private readonly access = inject(ReporterAccess);
  private readonly view = inject(TrackingViewState);
  private readonly attachmentsApi = inject(AttachmentsApi);

  protected readonly reply = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(MAX_MESSAGE_LENGTH)],
  });
  protected readonly form = new FormGroup({ reply: this.reply });
  protected readonly replyValue = toSignal(this.reply.valueChanges, { initialValue: '' });

  protected readonly messages = computed(() => this.view.value()?.messages ?? []);
  protected readonly unavailable = computed(() => this.view.value()?.messages === null);
  protected readonly canReply = computed(() => this.view.value()?.report.canReply ?? false);
  protected readonly remaining = computed(() =>
    Math.max(0, MAX_MESSAGE_LENGTH - this.replyValue().length),
  );
  /** Arquivos escolhidos para o próximo envio (memória da tela) e o motivo dos já recusados pela API. */
  protected readonly files = signal<readonly File[]>([]);
  protected readonly notes = signal<ReadonlyMap<File, string>>(new Map());
  /** Anexos da API ligados a cada mensagem (por `messageId`). */
  protected readonly linked = computed(() => {
    const byMessage = new Map<string, PublicAttachment[]>();
    for (const a of this.view.value()?.attachments ?? []) {
      if (a.messageId) byMessage.set(a.messageId, [...(byMessage.get(a.messageId) ?? []), a]);
    }
    return byMessage;
  });
  protected readonly attachmentOnly = computed(
    () =>
      this.files().length > 0 &&
      this.replyValue().trim() === '' &&
      this.view.value()?.report.status === 'AWAITING_REPORTER',
  );
  protected readonly canSend = computed(() => {
    const length = this.replyValue().trim().length;
    if (this.replyValue().length > MAX_MESSAGE_LENGTH) return false;
    return length > 0 || this.files().length > 0;
  });
  private readonly uploadProgress = signal<{ current: number; total: number } | null>(null);
  protected readonly sendingText = computed(() => {
    const progress = this.uploadProgress();
    if (progress) return `Enviando os anexos: ${progress.current} de ${progress.total}.`;
    return this.sending() ? 'Enviando a mensagem…' : '';
  });
  protected readonly downloadFailed = signal(false);
  protected readonly downloadFailedText = DOWNLOAD_FAILED;
  /**
   * Mensagem já enviada cuja parte de anexos falhou: a nova tentativa liga os anexos a ela, sem reenviar a mensagem
   * (FR-018).
   */
  private pendingMessageId: string | null = null;
  protected readonly refreshing = signal(false);
  protected readonly sending = signal(false);
  protected readonly liveText = signal('');
  /** Falha do último envio, mostrada no formulário; o rascunho continua no campo. */
  protected readonly sendFailure = signal<string | null>(null);
  /** O último envio foi recusado porque a denúncia foi encerrada (409 `REPORT_CLOSED`). */
  protected readonly unsent = signal(false);
  protected readonly closedFailure = SEND_FAILURES.closed;

  protected author(author: MessageAuthor): string {
    return MESSAGE_AUTHOR_LABELS[author];
  }

  protected refresh(): void {
    if (this.refreshing()) return;
    const generation = this.access.generation();
    const before = new Set(this.messages().map((m) => m.id));
    this.refreshing.set(true);
    this.api
      .messages()
      .pipe(finalize(() => this.refreshing.set(false)))
      .subscribe((messages) => {
        const current = this.view.value();
        if (!current || !this.access.isCurrent(generation)) return;
        this.view.set({ ...current, messages });
        const count = messages.filter((m) => !before.has(m.id)).length;
        this.liveText.set(
          count === 0
            ? 'Nenhuma mensagem nova'
            : `${count} ${count === 1 ? 'mensagem nova' : 'mensagens novas'}`,
        );
      });
  }

  protected download(attachment: PublicAttachment): void {
    const generation = this.access.generation();
    this.downloadFailed.set(false);
    this.attachmentsApi
      .save(attachment, () => this.access.isCurrent(generation))
      .subscribe({
        error: () => {
          if (this.access.isCurrent(generation)) this.downloadFailed.set(true);
        },
      });
  }

  /**
   * Envia a mensagem (se houver texto) e depois cada anexo, um por vez, ligado a ela; sem texto, os anexos vão sozinhos
   * (PTRK-03). A mensagem aceita apaga o rascunho; anexos recusados ficam no formulário com o motivo.
   */
  protected send(): void {
    if (this.sending()) return;
    const hasText = this.replyValue().trim() !== '';
    if (hasText || !this.files().length) this.reply.markAsTouched();
    if (!this.canSend()) return;
    const generation = this.access.generation();
    this.sending.set(true);
    this.sendFailure.set(null);
    this.unsent.set(false);
    const message$: Observable<string | null> = hasText
      ? this.api.send(this.reply.value).pipe(
          map((created) => created.id),
          tap((id) => {
            if (!this.access.isCurrent(generation)) return;
            this.reply.reset();
            this.pendingMessageId = this.files().length ? id : null;
          }),
          catchError((error: unknown) => {
            if (this.access.isCurrent(generation)) this.onSendError(error, generation);
            return EMPTY;
          }),
        )
      : of(this.pendingMessageId);
    message$
      .pipe(
        concatMap((messageId) => this.uploadAll(messageId, generation)),
        finalize(() => {
          this.sending.set(false);
          this.uploadProgress.set(null);
        }),
      )
      .subscribe(() => {
        // Em "aguardando sua resposta", a API devolve a denúncia para análise: o andamento é recarregado também, com as
        // mensagens e os anexos. Com a denúncia encerrada durante o envio (409 REPORT_CLOSED), a recarga esconde o envio.
        if (this.access.isCurrent(generation)) this.reload(generation);
      });
  }

  /** Envia os arquivos escolhidos em sequência; emite uma vez no fim (se algum recebeu 409 `REPORT_CLOSED`). */
  private uploadAll(messageId: string | null, generation: number): Observable<boolean> {
    const files = [...this.files()];
    if (!files.length) return of(false);
    const notes = new Map<File, string>();
    let closed = false;
    return from(files.map((file, index) => ({ file, index }))).pipe(
      concatMap(({ file, index }) => {
        this.uploadProgress.set({ current: index + 1, total: files.length });
        return this.attachmentsApi.upload(file, messageId ? { messageId } : {}).pipe(
          map(() => null),
          catchError((error: unknown) => {
            const failure = classifyUploadError(error);
            if (failure.reason === 'closed') closed = true;
            return of(uploadFailureText(failure));
          }),
          tap((note) => {
            if (note && this.access.isCurrent(generation)) notes.set(file, note);
          }),
        );
      }),
      toArray(),
      // Ao fim: ficam só os recusados, com o motivo; a mensagem pendente só vale enquanto algum anexo dela faltar.
      map(() => {
        if (this.access.isCurrent(generation)) {
          this.files.set(files.filter((f) => notes.has(f)));
          this.notes.set(notes);
          if (!notes.size) this.pendingMessageId = null;
        }
        return closed;
      }),
    );
  }

  /** Erros do envio. Em todos, o rascunho continua no campo (só o envio aceito o apaga). 5xx: mensagem padrão. */
  private onSendError(error: unknown, generation: number): void {
    if (!(error instanceof HttpErrorResponse)) return;
    if (error.status === 400) {
      this.sendFailure.set(SEND_FAILURES.invalid);
    } else if (error.status === 429) {
      this.sendFailure.set(
        tooManyAttempts(error.headers.get('Retry-After'), TOO_MANY_MESSAGES_LEAD).message,
      );
    } else if (error.status === 409) {
      const codes = errorCodes(error.error);
      if (codes.includes('MESSAGE_LIMIT_REACHED')) {
        this.sendFailure.set(SEND_FAILURES.limit);
        return;
      }
      // REPORT_CLOSED (ou outro conflito): o andamento é recarregado; encerrada, a tela mostra as mensagens sem o
      // campo de resposta e o rascunho só para leitura.
      if (!codes.includes('REPORT_CLOSED')) this.sendFailure.set(SEND_FAILURES.conflict);
      this.unsent.set(true);
      this.reload(generation);
    }
  }

  private reload(generation: number): void {
    forkJoin({
      report: this.api.report(),
      messages: this.api.messagesOrNull(),
      attachments: this.attachmentsApi.listOrNull(),
    }).subscribe((view) => {
      if (this.access.isCurrent(generation)) this.view.set(view);
    });
  }
}
