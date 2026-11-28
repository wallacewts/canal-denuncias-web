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
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FieldErrorLink, FormFieldError, LoadingState, StaffDateTimePipe } from '@canal/shared';
import { finalize, type Subscription } from 'rxjs';
import { classifyCaseError } from '../case-messages';
import { CaseApi } from '../case.api';
import type { InternalNote } from '../case.types';
import { closingResult, stayingMessage, type CaseResult } from './case-result';
import { NOTE_MAX, counterText, requiredText, tooLongMessage } from './case-text';

const loaded = (n: number) => (n === 1 ? '1 nota carregada.' : `${n} notas carregadas.`);

/**
 * Aba "Notas internas" (BCASE-05; feature 008, R11): aviso fixo, notas da mais antiga para a mais nova com autor e
 * data e hora exatas, "Carregar mais" pelo cursor e o campo de escrita só para quem trata. As notas ficam só nesta aba
 * (destruída com a rota) e só são buscadas quando ela abre (cada leitura é auditada pela API).
 */
@Component({
  selector: 'app-notes-panel',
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
    <div data-testid="notes">
      <p class="notice">Notas internas não são vistas pelo denunciante.</p>
      @switch (state()) {
        @case ('loading') {
          <lib-loading-state label="Carregando as notas…" />
        }
        @case ('error') {
          <div class="problem" role="alert">
            <p>Não foi possível carregar as notas.</p>
            <button mat-stroked-button type="button" (click)="reload()">Tentar de novo</button>
          </div>
        }
        @case ('ready') {
          @if (notes().length === 0) {
            <p>Nenhuma nota registrada.</p>
          } @else {
            <ol class="notes">
              @for (n of notes(); track n.id) {
                <li data-testid="note-item">
                  <p class="meta">
                    <span class="author">{{ n.author.name }}</span> ·
                    {{ n.createdAt | staffDateTime }}
                  </p>
                  <p class="body">{{ n.body }}</p>
                </li>
              }
            </ol>
          }
          @if (moreFailed()) {
            <div class="problem" role="alert">
              <p>Não foi possível carregar mais notas.</p>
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

      @if (canWrite()) {
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate class="write">
          <mat-form-field appearance="outline">
            <mat-label>Nova nota</mat-label>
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
            [messages]="{ required: 'Escreva a nota.', maxlength: tooLong }"
          />
          @if (refusal()) {
            <p class="refusal" role="alert">{{ refusal() }}</p>
          }
          <button mat-flat-button type="submit" [disabled]="sending()">Registrar nota</button>
        </form>
      }
      <p role="status" class="announcer" data-testid="notes-announcer">{{ announcement() }}</p>
    </div>
  `,
  styles: `
    .notice {
      margin-top: 0;
      padding: var(--canal-space-075) var(--canal-space-100);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
      background: var(--mat-sys-surface-container);
      font-weight: 700;
    }
    .notes {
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
    .problem {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-075) var(--canal-space-100);
    }
    .refusal {
      color: var(--mat-sys-error);
    }
    .announcer:empty {
      margin: 0;
    }
  `,
})
export class NotesPanel {
  readonly reportId = input.required<string>();
  /** Quem trata a denúncia escreve (`reports.treat`); o DPO só lê. */
  readonly canWrite = input(false);
  /** Aba visível: a lista só é buscada na primeira vez que a aba aparece. */
  readonly active = input(false);
  readonly result = output<CaseResult>();

  private readonly api = inject(CaseApi);
  private subscription: Subscription | null = null;

  protected readonly tooLong = tooLongMessage(NOTE_MAX);
  protected readonly notes = signal<readonly InternalNote[]>([]);
  protected readonly nextCursor = signal<string | null>(null);
  protected readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  protected readonly loadingMore = signal(false);
  protected readonly moreFailed = signal(false);
  protected readonly sending = signal(false);
  protected readonly refusal = signal('');
  protected readonly announcement = signal('');
  protected readonly form = new FormGroup({
    body: new FormControl('', { nonNullable: true, validators: requiredText(NOTE_MAX) }),
  });
  private readonly text = toSignal(this.form.controls.body.valueChanges, { initialValue: '' });
  protected readonly counter = computed(() => counterText(this.text().length, NOTE_MAX));

  constructor() {
    effect(() => {
      if (this.active() && untracked(this.state) === 'idle') untracked(() => this.reload());
    });
    inject(DestroyRef).onDestroy(() => this.subscription?.unsubscribe());
  }

  protected reload(): void {
    this.subscription?.unsubscribe();
    this.notes.set([]);
    this.nextCursor.set(null);
    this.moreFailed.set(false);
    this.loadingMore.set(false);
    this.state.set('loading');
    this.subscription = this.api.notes(this.reportId(), null).subscribe({
      next: (page) => {
        this.notes.set(page.items);
        this.nextCursor.set(page.nextCursor);
        this.state.set('ready');
      },
      error: (error: unknown) => this.failed(error, () => this.state.set('error')),
    });
  }

  /** Uma busca por vez; cursor recusado (400) recomeça do início, como na caixa. */
  protected loadMore(): void {
    const after = this.nextCursor();
    if (!after || this.loadingMore()) return;
    this.moreFailed.set(false);
    this.loadingMore.set(true);
    this.subscription = this.api.notes(this.reportId(), after).subscribe({
      next: (page) => {
        this.notes.update((notes) => [...notes, ...page.items]);
        this.nextCursor.set(page.nextCursor);
        this.loadingMore.set(false);
        this.announcement.set(loaded(page.items.length));
      },
      error: (error: unknown) => {
        this.loadingMore.set(false);
        if (error instanceof HttpErrorResponse && error.status === 400) {
          this.announcement.set('A lista recomeçou do início.');
          return this.reload();
        }
        this.failed(error, () => this.moreFailed.set(true));
      },
    });
  }

  protected submit(): void {
    if (this.sending()) return;
    const control = this.form.controls.body;
    control.markAsTouched();
    if (control.invalid) return;
    this.refusal.set('');
    this.sending.set(true);
    this.api
      .addNote(this.reportId(), control.value.trim())
      .pipe(finalize(() => this.sending.set(false)))
      .subscribe({
        next: (created) => {
          // Com páginas por carregar, a nota nova (a mais recente) aparece quando a lista chegar ao fim.
          if (this.nextCursor() === null) this.notes.update((notes) => [...notes, created]);
          this.form.reset();
          this.announcement.set('Nota registrada.');
        },
        error: (error: unknown) => this.failed(error, (message) => this.refusal.set(message)),
      });
  }

  /** 404/410/409 encerram a tela (a página trata); o resto fica nesta aba. */
  private failed(error: unknown, stay: (message: string) => void): void {
    const failure = classifyCaseError(error);
    const closing = closingResult(failure);
    if (closing) this.result.emit(closing);
    else stay(stayingMessage(failure));
  }
}
