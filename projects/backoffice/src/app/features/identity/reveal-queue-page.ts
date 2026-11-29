import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LoadingState, PageHeader, StaffDateTimePipe } from '@canal/shared';
import { filter, finalize, map, switchMap, type Subscription } from 'rxjs';
import { StaffSession } from '../auth/staff-session';
import {
  ApproveRevealDialog,
  REVEAL_DIALOG_WIDTH,
  type RevealDialogData,
} from './approve-reveal-dialog';
import { IDENTITY_TEXTS, classifyDecisionError, revealStatusLabel } from './identity-messages';
import { IdentityApi } from './identity.api';
import type {
  RevealQueueStatus,
  RevealRequestForDecision,
  RevealRequestSummary,
} from './identity.types';
import { RejectRevealDialog } from './reject-reveal-dialog';
import {
  QUEUE_STATUSES,
  QUEUE_STATUS_OPTIONS,
  queueStatusFromParams,
  queueStatusToParams,
} from './reveal-queue-filters';
import { LoadError, PageContainer } from '@canal/shared/layout';

const loaded = (n: number) => (n === 1 ? '1 pedido carregado.' : `${n} pedidos carregados.`);

/**
 * Fila de pedidos de revelação do DPO (BIDV-02 e BIDV-03; feature 015, R10 e R11). Filtro "Status" na query string,
 * cursor e pedidos só em memória. A justificativa vem em cada item (não há rota de detalhe do pedido) e só aparece ao
 * abrir o pedido. "Aprovar" e "Rejeitar" só com `canDecide` da API (quem pediu nunca decide); a decisão aceita é
 * aplicada sobre o item, sem reler a fila (cada leitura grava `IDENTITY_REVEAL_REQUESTS_VIEWED`).
 */
@Component({
  selector: 'app-reveal-queue-page',
  imports: [
    LoadingState,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    PageHeader,
    RouterLink,
    StaffDateTimePipe,
    LoadError,
    PageContainer,
  ],
  template: `
    <lib-page width="reading" align="start">
      <lib-page-header
        title="Pedidos de identidade"
        subtitle="Pedidos de revelação da identidade do denunciante. Quem pediu nunca decide o próprio pedido."
      />

      <section class="filters" aria-label="Filtros">
        <mat-form-field appearance="outline">
          <mat-label>Status</mat-label>
          <select
            matNativeControl
            id="queue-status"
            (change)="setStatus($any($event.target).value)"
          >
            <option value="">Todos</option>
            @for (status of statuses; track status) {
              <option [value]="status" [selected]="status === currentStatus()">
                {{ statusOptions[status] }}
              </option>
            }
          </select>
        </mat-form-field>
      </section>

      @if (refusal()) {
        <p class="refusal" role="alert" data-testid="queue-refusal">{{ refusal() }}</p>
      }

      @switch (state()) {
        @case ('loading') {
          <lib-loading-state label="Carregando os pedidos…" />
        }
        @case ('error') {
          <lib-load-error message="Não foi possível carregar os pedidos." (retry)="reload()" />
        }
        @case ('ready') {
          @if (items().length === 0) {
            <p>Nenhum pedido encontrado.</p>
          } @else {
            <ul class="items" aria-label="Pedidos de revelação">
              @for (r of items(); track r.id) {
                <li data-testid="reveal-queue-item">
                  <div class="head">
                    <p class="protocol">{{ r.report.protocol }}</p>
                    <p class="status">{{ statusLabel(r) }}</p>
                  </div>
                  <p>{{ r.report.category.name }}</p>
                  <p class="meta">
                    Pedido por {{ r.requestedBy.name }} em {{ r.createdAt | staffDateTime }}
                  </p>
                  <div class="actions">
                    <button
                      mat-stroked-button
                      type="button"
                      [attr.aria-expanded]="expanded().has(r.id)"
                      [attr.aria-controls]="'reveal-details-' + r.id"
                      (click)="toggle(r.id)"
                    >
                      Ver justificativa
                    </button>
                    @if (r.canDecide) {
                      <button
                        mat-flat-button
                        type="button"
                        [disabled]="deciding() !== null"
                        (click)="decide(r, 'approve')"
                      >
                        Aprovar
                      </button>
                      <button
                        mat-stroked-button
                        type="button"
                        [disabled]="deciding() !== null"
                        (click)="decide(r, 'reject')"
                      >
                        Rejeitar
                      </button>
                    }
                  </div>
                  @if (expanded().has(r.id)) {
                    <div class="details" [id]="'reveal-details-' + r.id">
                      <p class="label">Justificativa</p>
                      @if (r.justification !== null) {
                        <p class="pre">{{ r.justification }}</p>
                      } @else {
                        <p>A justificativa não está mais disponível (denúncia expurgada).</p>
                      }
                      @if (r.decidedAt) {
                        <p>
                          Decidido{{ r.decidedBy ? ' por ' + r.decidedBy.name : '' }} em
                          {{ r.decidedAt | staffDateTime }}
                        </p>
                      }
                      @if (r.expiresAt) {
                        <p>Janela até {{ r.expiresAt | staffDateTime }}</p>
                      }
                      <a [routerLink]="['/denuncias', r.report.id]">Abrir denúncia</a>
                    </div>
                  }
                </li>
              }
            </ul>
          }
          @if (moreFailed()) {
            <lib-load-error
              message="Não foi possível carregar mais pedidos."
              (retry)="loadMore()"
            />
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
      <p role="status" class="announcer" data-testid="announcer">{{ announcement() }}</p>
    </lib-page>
  `,
  styles: `
    :host {
      display: block;
    }
    .filters mat-form-field {
      inline-size: 100%;
      max-inline-size: var(--canal-width-form-narrow);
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
      padding: var(--canal-space-075) var(--canal-space-100);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
    }
    li p {
      margin: 0 0 var(--canal-space-025);
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: var(--canal-space-050);
    }
    .protocol,
    .status,
    .label {
      font-weight: 700;
    }
    .meta {
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--canal-space-050);
      margin-top: var(--canal-space-050);
    }
    .details {
      margin-top: var(--canal-space-075);
      padding-top: var(--canal-space-075);
      border-top: 1px solid var(--canal-border);
    }
    .pre {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .more {
      margin-top: var(--canal-space-100);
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
export class RevealQueuePage {
  private readonly api = inject(IdentityApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly session = inject(StaffSession);
  private subscription: Subscription | null = null;

  protected readonly statuses = QUEUE_STATUSES;
  protected readonly statusOptions = QUEUE_STATUS_OPTIONS;
  protected readonly currentStatus = signal<RevealQueueStatus | null>(null);
  protected readonly items = signal<readonly RevealRequestForDecision[]>([]);
  protected readonly nextCursor = signal<string | null>(null);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly loadingMore = signal(false);
  protected readonly moreFailed = signal(false);
  protected readonly expanded = signal<ReadonlySet<string>>(new Set());
  protected readonly deciding = signal<string | null>(null);
  protected readonly refusal = signal('');
  protected readonly announcement = signal('');

  constructor() {
    this.route.queryParamMap
      .pipe(map(queueStatusFromParams), takeUntilDestroyed())
      .subscribe((status) => {
        this.currentStatus.set(status);
        this.reload();
      });
    inject(DestroyRef).onDestroy(() => {
      this.subscription?.unsubscribe();
      this.dialog.closeAll();
    });
  }

  protected statusLabel(r: RevealRequestForDecision): string {
    return revealStatusLabel(r.status);
  }

  protected setStatus(value: string): void {
    const status = QUEUE_STATUSES.find((s) => s === value) ?? null;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: queueStatusToParams(status),
    });
  }

  protected toggle(id: string): void {
    this.expanded.update((open) => {
      const next = new Set(open);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  protected reload(): void {
    this.subscription?.unsubscribe();
    this.state.set('loading');
    this.moreFailed.set(false);
    this.loadingMore.set(false);
    this.subscription = this.api.queue({ status: this.currentStatus(), after: null }).subscribe({
      next: (page) => {
        this.items.set(page.items);
        this.nextCursor.set(page.nextCursor);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  /** Uma busca por vez; cursor recusado (400) recomeça do início. */
  protected loadMore(): void {
    const after = this.nextCursor();
    if (!after || this.loadingMore()) return;
    this.moreFailed.set(false);
    this.loadingMore.set(true);
    this.subscription = this.api
      .queue({ status: this.currentStatus(), after })
      .pipe(finalize(() => this.loadingMore.set(false)))
      .subscribe({
        next: (page) => {
          this.items.update((items) => [...items, ...page.items]);
          this.nextCursor.set(page.nextCursor);
          this.announcement.set(loaded(page.items.length));
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 400) {
            this.announcement.set('A lista recomeçou do início.');
            return this.reload();
          }
          this.moreFailed.set(true);
        },
      });
  }

  /** Confirmação no diálogo e uma decisão por vez (R11). */
  protected decide(request: RevealRequestForDecision, kind: 'approve' | 'reject'): void {
    if (this.deciding() !== null) return;
    this.deciding.set(request.id);
    this.refusal.set('');
    const data: RevealDialogData = { protocol: request.report.protocol };
    const component = kind === 'approve' ? ApproveRevealDialog : RejectRevealDialog;
    this.dialog
      .open<unknown, RevealDialogData, boolean>(component, {
        data,
        role: 'alertdialog',
        width: REVEAL_DIALOG_WIDTH,
        autoFocus: 'first-tabbable',
        restoreFocus: true,
      })
      .afterClosed()
      .pipe(
        filter((confirmed) => {
          if (confirmed !== true) this.deciding.set(null);
          return confirmed === true;
        }),
        switchMap(() =>
          kind === 'approve' ? this.api.approve(request.id) : this.api.reject(request.id),
        ),
        finalize(() => this.deciding.set(null)),
      )
      .subscribe({
        next: (decided) => {
          this.apply(request.id, decided);
          this.announcement.set(
            kind === 'approve' ? IDENTITY_TEXTS.approved : IDENTITY_TEXTS.rejected,
          );
        },
        error: (error: unknown) => {
          const failure = classifyDecisionError(error);
          if (failure.kind === 'other') return;
          this.refusal.set(failure.message);
          if (failure.kind === 'reload') this.reload();
          else this.patch(request.id, { canDecide: false });
        },
      });
  }

  private apply(id: string, decided: RevealRequestSummary): void {
    const user = this.session.user();
    this.patch(id, {
      status: decided.status,
      decidedAt: decided.decidedAt,
      expiresAt: decided.expiresAt,
      canDecide: false,
      decidedBy: user ? { id: user.id, name: user.name } : null,
    });
  }

  private patch(id: string, changes: Partial<RevealRequestForDecision>): void {
    this.items.update((items) => items.map((r) => (r.id === id ? { ...r, ...changes } : r)));
  }
}
