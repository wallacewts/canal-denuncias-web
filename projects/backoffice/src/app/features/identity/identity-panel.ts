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
import {
  type AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  type ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FieldErrorLink, FormFieldError, LoadingState, StaffDateTimePipe } from '@canal/shared';
import { finalize, type Subscription } from 'rxjs';
import { classifyCaseError } from '../reports/case-messages';
import { closingResult, type CaseResult } from '../reports/case/case-result';
import {
  IDENTITY_TEXTS,
  JUSTIFICATION_MAX,
  JUSTIFICATION_MIN,
  classifyRequestError,
  classifyRevealError,
  identityView,
  remainingText,
  revealStatusLabel,
} from './identity-messages';
import { IdentityApi } from './identity.api';
import type { RevealedIdentity, RevealRequestSummary } from './identity.types';

const pt = (n: number) => n.toLocaleString('pt-BR');

/** Só espaços conta como vazio (a API recusa). */
const notBlank = (control: AbstractControl): ValidationErrors | null =>
  typeof control.value === 'string' && control.value !== '' && control.value.trim() === ''
    ? { required: true }
    : null;

/**
 * Aba "Identidade" do detalhe (BIDV-01 e BIDV-04; feature 015, R7 a R9), só para quem pode pedir a revelação numa
 * denúncia com identificação. Estado derivado só da lista da API e da hora da API. A identidade revelada vive só no
 * sinal `revealed` deste componente: some no fim da janela, quando a aba deixa de estar visível e na destruição (saída
 * da rota, encerramento da sessão). Nunca vai para anúncio, título, URL ou armazenamento.
 */
@Component({
  selector: 'app-identity-panel',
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
    <div data-testid="identity">
      <h2 id="identity-title">Identidade do denunciante</h2>
      @switch (state()) {
        @case ('loading') {
          <lib-loading-state label="Carregando os pedidos de revelação…" />
        }
        @case ('error') {
          <div class="problem" role="alert">
            <p>Não foi possível carregar os pedidos de revelação.</p>
            <button mat-stroked-button type="button" (click)="reload()">Tentar de novo</button>
          </div>
        }
        @case ('ready') {
          @switch (view().kind) {
            @case ('pending') {
              <div class="status">
                <p class="lead">Aguardando a decisão do DPO.</p>
                @if (current(); as r) {
                  <p>
                    {{ r.requestedByMe ? 'Você pediu em' : 'Outra pessoa da equipe pediu em' }}
                    {{ r.createdAt | staffDateTime }}.
                  </p>
                }
              </div>
            }
            @case ('approved') {
              <div class="status">
                <p class="lead">Seu pedido foi aprovado.</p>
                <p class="notice">
                  Cada vez que você mostra a identidade, a consulta fica registrada na trilha de
                  auditoria. A identidade some da tela quando a janela termina ou quando você sai
                  desta aba.
                </p>
                <p role="timer" aria-live="off" data-testid="reveal-countdown">
                  A janela termina em {{ remaining() }}.
                </p>
                <button
                  mat-flat-button
                  type="button"
                  [attr.aria-busy]="revealing()"
                  (click)="reveal()"
                >
                  Mostrar identidade
                </button>
                @if (revealed(); as identity) {
                  <dl class="revealed" data-testid="revealed-identity">
                    <dt>Nome</dt>
                    <dd>{{ identity.name }}</dd>
                    @if (identity.jobTitle) {
                      <dt>Cargo</dt>
                      <dd>{{ identity.jobTitle }}</dd>
                    }
                    @if (identity.contact) {
                      <dt>Contato</dt>
                      <dd>{{ identity.contact }}</dd>
                    }
                  </dl>
                }
              </div>
            }
            @default {
              <form [formGroup]="form" (ngSubmit)="submit()" novalidate class="request">
                <p class="notice">
                  O pedido e cada visualização ficam registrados na trilha de auditoria. O DPO
                  decide se aprova; se aprovar, só você poderá ver a identidade, por tempo limitado.
                </p>
                <mat-form-field appearance="outline">
                  <mat-label>Justificativa</mat-label>
                  <textarea
                    matInput
                    rows="5"
                    formControlName="justification"
                    [libFieldError]="justificationError"
                    autocomplete="off"
                  ></textarea>
                  <mat-hint>{{ counter() }}</mat-hint>
                </mat-form-field>
                <lib-form-field-error
                  #justificationError
                  [control]="justification"
                  [messages]="errorMessages"
                />
                <button mat-flat-button type="submit" [disabled]="sending()">Enviar pedido</button>
              </form>
            }
          }
          @if (items().length) {
            <section aria-labelledby="identity-history-title" class="history">
              <h3 id="identity-history-title">Pedidos desta denúncia</h3>
              <ul>
                @for (r of items(); track r.id) {
                  <li data-testid="reveal-request">
                    <p>
                      <span class="label">{{ statusLabel(r) }}</span> ·
                      {{ r.requestedByMe ? 'Seu pedido' : 'Pedido de outra pessoa' }}
                    </p>
                    <p class="meta">
                      Pedido em {{ r.createdAt | staffDateTime }}
                      @if (r.decidedAt) {
                        · Decidido em {{ r.decidedAt | staffDateTime }}
                      }
                      @if (r.expiresAt) {
                        · Janela até {{ r.expiresAt | staffDateTime }}
                      }
                    </p>
                  </li>
                }
              </ul>
            </section>
          }
        }
      }
      @if (refusal()) {
        <p class="refusal" role="alert" data-testid="identity-refusal">{{ refusal() }}</p>
      }
      <p role="status" class="announcer" data-testid="identity-announcer">{{ announcement() }}</p>
    </div>
  `,
  styles: `
    h2 {
      font: var(--mat-sys-title-medium);
      margin: 0 0 var(--canal-space-075);
    }
    h3 {
      font: var(--mat-sys-title-small);
      margin: 0 0 var(--canal-space-050);
    }
    .lead {
      font-weight: 700;
    }
    .notice {
      padding: var(--canal-space-075) var(--canal-space-100);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
      background: var(--mat-sys-surface-container);
    }
    .request mat-form-field {
      width: 100%;
    }
    .revealed {
      margin: var(--canal-space-100) 0 0;
      padding: var(--canal-space-075) var(--canal-space-100);
      border: 1px solid var(--canal-warning-border);
      border-radius: var(--mat-sys-corner-small);
      background: var(--canal-warning-container);
      color: var(--canal-warning-on-container);
    }
    .revealed dt {
      font-weight: 700;
    }
    .revealed dd {
      margin: 0 0 var(--canal-space-050);
      overflow-wrap: anywhere;
    }
    .history {
      margin-top: var(--canal-space-150);
    }
    .history ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--canal-space-050);
    }
    .history li {
      padding: var(--canal-space-050) var(--canal-space-100);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
    }
    .history p {
      margin: 0;
    }
    .label {
      font-weight: 700;
    }
    .meta {
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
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
export class IdentityPanel {
  readonly reportId = input.required<string>();
  /** Aba visível: os pedidos são buscados na primeira vez; sair da aba apaga a identidade (BIDV-04). */
  readonly active = input(false);
  readonly result = output<CaseResult>();

  private readonly api = inject(IdentityApi);
  private subscription: Subscription | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  /** Diferença entre a hora da API e o relógio local, medida na última leitura dos pedidos (R9). */
  private skew = 0;

  protected readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  protected readonly items = signal<readonly RevealRequestSummary[]>([]);
  /** Relógio local, atualizado a cada segundo enquanto há uma janela aberta. */
  private readonly now = signal(Date.now());
  protected readonly view = computed(() =>
    identityView(this.items(), untracked(this.now) + this.skew),
  );
  /** Pedido pendente ou aprovado em vigor que define o estado da aba. */
  protected readonly current = computed(() => {
    const view = this.view();
    return view.kind === 'open' ? null : view.request;
  });
  protected readonly revealed = signal<RevealedIdentity | null>(null);
  /** Fim da janela no relógio local: o da identidade exibida ou o do pedido aprovado. */
  private readonly revealedDeadline = signal<number | null>(null);
  private readonly deadline = computed(() => {
    const shown = this.revealedDeadline();
    if (shown !== null) return shown;
    const view = this.view();
    return view.kind === 'approved' && view.request.expiresAt
      ? Date.parse(view.request.expiresAt) - this.skew
      : null;
  });
  protected readonly remaining = computed(() => {
    const deadline = this.deadline();
    return deadline === null ? '' : remainingText(deadline - this.now());
  });
  protected readonly sending = signal(false);
  protected readonly revealing = signal(false);
  protected readonly refusal = signal('');
  protected readonly announcement = signal('');
  protected readonly justification = new FormControl('', {
    nonNullable: true,
    validators: [
      Validators.required,
      notBlank,
      Validators.minLength(JUSTIFICATION_MIN),
      Validators.maxLength(JUSTIFICATION_MAX),
    ],
  });
  protected readonly form = new FormGroup({ justification: this.justification });
  private readonly text = toSignal(this.justification.valueChanges, { initialValue: '' });
  protected readonly counter = computed(
    () =>
      `${pt(this.text().length)} de ${pt(JUSTIFICATION_MAX)} caracteres (mínimo ${JUSTIFICATION_MIN})`,
  );
  protected readonly errorMessages = {
    required: 'Escreva a justificativa.',
    minlength: `A justificativa precisa ter pelo menos ${JUSTIFICATION_MIN} caracteres.`,
    maxlength: `A justificativa pode ter até ${pt(JUSTIFICATION_MAX)} caracteres.`,
  };

  constructor() {
    effect(() => {
      if (this.active()) {
        if (untracked(this.state) === 'idle') untracked(() => this.reload());
      } else untracked(() => this.forget());
    });
    // A contagem só roda com uma janela aberta; no fim, a identidade some.
    effect(() => {
      const deadline = this.deadline();
      untracked(() => this.schedule(deadline));
    });
    inject(DestroyRef).onDestroy(() => {
      this.subscription?.unsubscribe();
      this.stopTimer();
      this.forget();
    });
  }

  protected statusLabel(r: RevealRequestSummary): string {
    return revealStatusLabel(r.status);
  }

  protected reload(): void {
    this.subscription?.unsubscribe();
    this.state.set('loading');
    this.subscription = this.api.requests(this.reportId()).subscribe({
      next: ({ items, serverNow }) => {
        this.skew = serverNow - Date.now();
        this.now.set(Date.now());
        this.items.set(items);
        this.state.set('ready');
      },
      error: (error: unknown) => this.failed(error, () => this.state.set('error')),
    });
  }

  protected submit(): void {
    if (this.sending()) return;
    this.justification.markAsTouched();
    if (this.justification.invalid) return;
    this.refusal.set('');
    this.sending.set(true);
    this.api
      .request(this.reportId(), this.justification.value)
      .pipe(finalize(() => this.sending.set(false)))
      .subscribe({
        next: (created) => {
          this.items.update((items) => [created, ...items]);
          this.justification.reset();
          this.announcement.set(IDENTITY_TEXTS.requested);
        },
        error: (error: unknown) => {
          const failure = classifyRequestError(error);
          switch (failure.kind) {
            case 'refused':
              this.refusal.set(failure.message);
              return;
            case 'pending':
              this.refusal.set(failure.message);
              this.reload();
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

  /** Cada clique é uma abertura auditada; a identidade não é guardada entre aberturas da aba (R8). */
  protected reveal(): void {
    const view = this.view();
    if (this.revealing() || view.kind !== 'approved') return;
    this.refusal.set('');
    this.revealing.set(true);
    this.api
      .identity(view.request.id)
      .pipe(finalize(() => this.revealing.set(false)))
      .subscribe({
        next: ({ identity, serverNow }) => {
          if (!this.active()) return;
          this.revealedDeadline.set(Date.parse(identity.expiresAt) - (serverNow - Date.now()));
          this.now.set(Date.now());
          this.revealed.set(identity);
          this.announcement.set(IDENTITY_TEXTS.shown);
        },
        error: (error: unknown) => {
          const failure = classifyRevealError(error);
          switch (failure.kind) {
            case 'stale':
              this.forget();
              this.refusal.set(failure.message);
              this.reload();
              return;
            case 'refused':
              this.refusal.set(failure.message);
              return;
            case 'shredded':
              this.forget();
              this.result.emit({ kind: 'gone', view: 'shredded' });
              return;
            default:
              return;
          }
        },
      });
  }

  /** Apaga a identidade da tela e da memória. */
  private forget(): void {
    this.revealed.set(null);
    this.revealedDeadline.set(null);
  }

  private schedule(deadline: number | null): void {
    this.stopTimer();
    if (deadline === null) return;
    this.timer = setInterval(() => {
      this.now.set(Date.now());
      if (Date.now() >= deadline) this.windowEnded();
    }, 1_000);
  }

  private windowEnded(): void {
    this.stopTimer();
    const wasShown = this.revealed() !== null;
    this.forget();
    if (wasShown) this.announcement.set(IDENTITY_TEXTS.windowEnded);
    this.reload();
  }

  private stopTimer(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  /** Leitura: 404/410 encerram a tela (a página trata); o resto fica nesta aba. */
  private failed(error: unknown, stay: () => void): void {
    const closing = closingResult(classifyCaseError(error));
    if (closing && closing.kind === 'gone') this.result.emit(closing);
    else stay();
  }
}
