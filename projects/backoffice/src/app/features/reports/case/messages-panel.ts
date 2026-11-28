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
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FieldErrorLink, FormFieldError, LoadingState, StaffDateTimePipe } from '@canal/shared';
import { finalize, type Subscription } from 'rxjs';
import { classifyCaseError, classifyMessageError } from '../case-messages';
import { CaseApi } from '../case.api';
import type { MessageAuthor, StaffMessage } from '../case.types';
import { closingResult, type CaseResult } from './case-result';
import { NOTE_MAX, counterText, requiredText, tooLongMessage } from './case-text';

/** Limite do texto da mensagem no contrato (MSG-03): o mesmo da nota. */
const MESSAGE_MAX = NOTE_MAX;
const loaded = (n: number) => (n === 1 ? '1 mensagem carregada.' : `${n} mensagens carregadas.`);
const fresh = (n: number) =>
  n === 0 ? 'Nenhuma mensagem nova.' : n === 1 ? '1 mensagem nova.' : `${n} mensagens novas.`;

/** Autor como a equipe vê: o nome da pessoa da equipe ou "Denunciante" (para o denunciante, "Equipe de apuração"). */
export const messageAuthorLabel = (author: MessageAuthor): string =>
  author.type === 'STAFF' ? author.user.name : 'Denunciante';

/**
 * Aba "Mensagens" do detalhe (BREP-04; feature 012, R4 a R6): conversa com o denunciante da mais antiga para a mais
 * nova, "Atualizar" e "Carregar mais", e o campo de envio só para quem trata a denúncia não encerrada (o DPO só lê,
 * D20). A conversa e o rascunho ficam só nesta aba (destruída com a rota) e só são buscados quando ela abre: cada
 * leitura é auditada e marca como lidas as mensagens do denunciante para quem trata.
 */
@Component({
  selector: 'app-messages-panel',
  imports: [
    ReactiveFormsModule,
    LoadingState,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    FormFieldError,
    FieldErrorLink,
    StaffDateTimePipe,
  ],
  template: `
    <div data-testid="messages">
      <div class="head">
        <h2 id="messages-title">Conversa com o denunciante</h2>
        <button
          mat-stroked-button
          type="button"
          [attr.aria-busy]="refreshing()"
          [disabled]="state() === 'idle' || state() === 'loading'"
          (click)="refresh()"
        >
          Atualizar
        </button>
      </div>
      @switch (state()) {
        @case ('loading') {
          <lib-loading-state label="Carregando as mensagens…" />
        }
        @case ('error') {
          <div class="problem" role="alert">
            <p>Não foi possível carregar as mensagens.</p>
            <button mat-stroked-button type="button" (click)="reload()">Tentar de novo</button>
          </div>
        }
        @case ('ready') {
          @if (messages().length === 0) {
            <p>Nenhuma mensagem ainda.</p>
          } @else {
            <ol class="messages" aria-labelledby="messages-title">
              @for (m of messages(); track m.id) {
                <li data-testid="message-item" [class.team]="m.author.type === 'STAFF'">
                  <p class="meta">
                    <span class="author">{{ author(m) }}</span> ·
                    {{ m.createdAt | staffDateTime }}
                    @if (m.author.type === 'STAFF') {
                      · {{ m.read ? 'Lida pelo denunciante' : 'Ainda não lida pelo denunciante' }}
                    }
                  </p>
                  <p class="body">{{ m.body }}</p>
                </li>
              }
            </ol>
          }
          @if (moreFailed()) {
            <div class="problem" role="alert">
              <p>Não foi possível carregar mais mensagens.</p>
              <button mat-stroked-button type="button" (click)="loadMore()">Tentar de novo</button>
            </div>
          } @else if (nextCursor()) {
            <button
              mat-stroked-button
              type="button"
              class="more"
              [attr.aria-busy]="loadingMore()"
              (click)="loadMore()"
            >
              Carregar mais
            </button>
          }
        }
      }

      @if (showForm()) {
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate class="write">
          <p class="notice">
            O denunciante vê a mensagem como "Equipe de apuração", sem o seu nome.
          </p>
          <mat-form-field appearance="outline">
            <mat-label>Nova mensagem</mat-label>
            <textarea
              matInput
              rows="4"
              formControlName="body"
              [libFieldError]="bodyError"
              autocomplete="off"
            ></textarea>
            <mat-hint>{{ counter() }}</mat-hint>
          </mat-form-field>
          <lib-form-field-error
            #bodyError
            [control]="form.controls.body"
            [messages]="{ required: 'Escreva a mensagem.', maxlength: tooLong }"
          />
          @if (refusal()) {
            <p class="refusal" role="alert">{{ refusal() }}</p>
          }
          <button mat-flat-button type="submit" [disabled]="sending() || closedRefusal()">
            Enviar mensagem
          </button>
        </form>
      } @else if (canWrite() && closed()) {
        <p class="closed">Esta denúncia foi encerrada. A conversa fica disponível para leitura.</p>
      }
      <p role="status" class="announcer" data-testid="messages-announcer">{{ announcement() }}</p>
    </div>
  `,
  styles: `
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--canal-space-050) var(--canal-space-100);
      margin-bottom: var(--canal-space-075);
    }
    h2 {
      font: var(--mat-sys-title-medium);
      margin: 0;
    }
    .messages {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--canal-space-075);
    }
    li {
      padding: var(--canal-space-075) var(--canal-space-100);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
    }
    li.team {
      background: var(--mat-sys-surface-container);
    }
    li p {
      margin: 0;
    }
    .meta {
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
      margin-bottom: var(--canal-space-025);
    }
    .author {
      font-weight: 700;
    }
    .body {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .more {
      margin-top: var(--canal-space-100);
    }
    .write {
      margin-top: var(--canal-space-150);
    }
    .write mat-form-field {
      width: 100%;
    }
    .notice {
      margin-top: 0;
      padding: var(--canal-space-075) var(--canal-space-100);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
      background: var(--mat-sys-surface-container);
    }
    .closed {
      margin-top: var(--canal-space-150);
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
export class MessagesPanel {
  readonly reportId = input.required<string>();
  /** Quem trata a denúncia envia (`reports.treat`); o DPO só lê (D20). */
  readonly canWrite = input(false);
  /** Denúncia encerrada (`closedAt` da API): sem campo de envio. */
  readonly closed = input(false);
  /** Aba visível: a conversa só é buscada na primeira vez que a aba aparece. */
  readonly active = input(false);
  readonly result = output<CaseResult>();

  private readonly api = inject(CaseApi);
  private subscription: Subscription | null = null;

  protected readonly tooLong = tooLongMessage(MESSAGE_MAX);
  protected readonly messages = signal<readonly StaffMessage[]>([]);
  protected readonly nextCursor = signal<string | null>(null);
  protected readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  protected readonly refreshing = signal(false);
  protected readonly loadingMore = signal(false);
  protected readonly moreFailed = signal(false);
  protected readonly sending = signal(false);
  protected readonly refusal = signal('');
  /** O envio foi recusado porque a denúncia foi encerrada: o rascunho fica no campo, sem novo envio (R6). */
  protected readonly closedRefusal = signal(false);
  protected readonly announcement = signal('');
  protected readonly form = new FormGroup({
    body: new FormControl('', { nonNullable: true, validators: requiredText(MESSAGE_MAX) }),
  });
  private readonly text = toSignal(this.form.controls.body.valueChanges, { initialValue: '' });
  protected readonly counter = computed(() => counterText(this.text().length, MESSAGE_MAX));
  protected readonly showForm = computed(
    () => this.canWrite() && (!this.closed() || this.closedRefusal()),
  );

  constructor() {
    effect(() => {
      if (this.active() && untracked(this.state) === 'idle') untracked(() => this.reload());
    });
    inject(DestroyRef).onDestroy(() => this.subscription?.unsubscribe());
  }

  protected author(m: StaffMessage): string {
    return messageAuthorLabel(m.author);
  }

  protected reload(): void {
    this.subscription?.unsubscribe();
    this.messages.set([]);
    this.nextCursor.set(null);
    this.moreFailed.set(false);
    this.loadingMore.set(false);
    this.refreshing.set(false);
    this.state.set('loading');
    this.subscription = this.api.messages(this.reportId(), null).subscribe({
      next: (page) => {
        this.messages.set(page.items);
        this.nextCursor.set(page.nextCursor);
        this.state.set('ready');
      },
      error: (error: unknown) => this.failed(error, () => this.state.set('error')),
    });
  }

  /** "Atualizar": recomeça da primeira página, mantendo a conversa na tela até a resposta (R4). */
  protected refresh(): void {
    if (this.refreshing() || this.state() !== 'ready') {
      if (this.state() === 'error') this.reload();
      return;
    }
    const known = new Set(this.messages().map((m) => m.id));
    this.subscription?.unsubscribe();
    this.loadingMore.set(false);
    this.refreshing.set(true);
    this.subscription = this.api
      .messages(this.reportId(), null)
      .pipe(finalize(() => this.refreshing.set(false)))
      .subscribe({
        next: (page) => {
          this.messages.set(page.items);
          this.nextCursor.set(page.nextCursor);
          this.moreFailed.set(false);
          this.announcement.set(fresh(page.items.filter((m) => !known.has(m.id)).length));
        },
        error: (error: unknown) => this.failed(error, () => this.state.set('error')),
      });
  }

  /** Uma busca por vez; cursor recusado (400) recomeça do início, como nas notas. */
  protected loadMore(): void {
    const after = this.nextCursor();
    if (!after || this.loadingMore() || this.refreshing()) return;
    this.moreFailed.set(false);
    this.loadingMore.set(true);
    this.subscription = this.api.messages(this.reportId(), after).subscribe({
      next: (page) => {
        this.messages.update((messages) => [...messages, ...page.items]);
        this.nextCursor.set(page.nextCursor);
        this.loadingMore.set(false);
        this.announcement.set(loaded(page.items.length));
      },
      error: (error: unknown) => {
        this.loadingMore.set(false);
        if (error instanceof HttpErrorResponse && error.status === 400) {
          this.announcement.set('A conversa recomeçou do início.');
          return this.reload();
        }
        this.failed(error, () => this.moreFailed.set(true));
      },
    });
  }

  protected submit(): void {
    if (this.sending() || this.closedRefusal()) return;
    const control = this.form.controls.body;
    control.markAsTouched();
    if (control.invalid) return;
    this.refusal.set('');
    this.sending.set(true);
    this.api
      .sendMessage(this.reportId(), control.value.trim())
      .pipe(finalize(() => this.sending.set(false)))
      .subscribe({
        next: (created) => {
          // Com páginas por carregar, a mensagem nova (a mais recente) aparece quando a lista chegar ao fim.
          if (this.state() === 'ready' && this.nextCursor() === null)
            this.messages.update((messages) => [...messages, created]);
          this.form.reset();
          this.result.emit({ kind: 'refresh', message: 'Mensagem enviada.' });
        },
        error: (error: unknown) => {
          const failure = classifyMessageError(error);
          switch (failure.kind) {
            case 'invalid':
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
