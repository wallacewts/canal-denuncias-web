import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { ComponentType } from '@angular/cdk/portal';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, type MatDialogConfig, type MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import {
  EmptyState,
  LoadingState,
  PageHeader,
  StaffDateTimePipe,
  StatusChip,
  type StatusTone,
} from '@canal/shared';
import { Subject, catchError, map, of, switchMap } from 'rxjs';
import { StaffSession } from '../auth/staff-session';
import { CreateUserDialog } from './create-user-dialog';
import { TemporaryPasswordDialog, type TemporaryPasswordData } from './temporary-password-dialog';
import { ROLES, roleLabels } from './roles';
import { USER_MESSAGES } from './user-messages';
import { UsersApi } from './users.api';
import type {
  CreatedUser,
  Role,
  StaffUser,
  StaffUserPage,
  UserFilters,
  UserStatus,
} from './users.types';

const STATUS: Record<UserStatus, { label: string; tone: StatusTone }> = {
  ACTIVE: { label: 'Ativa', tone: 'success' },
  BLOCKED: { label: 'Bloqueada', tone: 'warning' },
  DISABLED: { label: 'Desativada', tone: 'neutral' },
};
const STATUS_OPTIONS = Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label }));
const NO_FILTERS: UserFilters = { status: null, role: null };

interface PageRequest {
  readonly filters: UserFilters;
  readonly after: string | null;
}
type PageResult = { readonly page: StaffUserPage; readonly after: string | null } | 'error';

/**
 * Status em `StatusChip` (docs/design-system): o significado está no texto. Como o tema ainda tem success e info com a
 * mesma cor (DSYS-04), o cartão usa success só para "Ativa", warning para o que pede atenção e neutral para o resto.
 */

/**
 * Usuários e perfis (BADM-01 a BADM-05). A equipe vive só nesta página: filtros e cursor ficam em memória (nunca na
 * URL) e tudo some com a página no encerramento da sessão (research R3 e R9). Trocar um filtro recomeça a lista, e uma
 * página que chega depois da troca é descartada (`switchMap`).
 */
@Component({
  selector: 'app-users-page',
  imports: [
    EmptyState,
    LoadingState,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    PageHeader,
    StaffDateTimePipe,
    StatusChip,
  ],
  template: `
    <lib-page-header
      title="Usuários e perfis"
      subtitle="Equipe interna, perfis de acesso e situação das contas."
    />
    <div class="toolbar">
      <button mat-flat-button type="button" (click)="openCreate()">Cadastrar pessoa</button>
    </div>

    <section class="filters" aria-label="Filtros">
      <mat-form-field appearance="outline">
        <mat-label>Status</mat-label>
        <select
          matNativeControl
          id="filter-status"
          [value]="filters().status ?? ''"
          (change)="setStatus($any($event.target).value)"
        >
          <option value="">Todos</option>
          @for (option of statusOptions; track option.value) {
            <option [value]="option.value">{{ option.label }}</option>
          }
        </select>
      </mat-form-field>
      <mat-form-field appearance="outline">
        <mat-label>Perfil</mat-label>
        <select
          matNativeControl
          id="filter-role"
          [value]="filters().role ?? ''"
          (change)="setRole($any($event.target).value)"
        >
          <option value="">Todos</option>
          @for (role of roles; track role.role) {
            <option [value]="role.role">{{ role.label }}</option>
          }
        </select>
      </mat-form-field>
      @if (hasFilters()) {
        <button mat-button type="button" (click)="clearFilters()">Limpar filtros</button>
      }
    </section>

    @switch (state()) {
      @case ('loading') {
        <lib-loading-state label="Carregando a equipe…" />
      }
      @case ('error') {
        <div class="problem" role="alert">
          <p>Não foi possível carregar a equipe.</p>
          <button mat-stroked-button type="button" (click)="retry()">Tentar de novo</button>
        </div>
      }
      @default {
        @if (items().length === 0) {
          @if (hasFilters()) {
            <lib-empty-state title="Ninguém com esses filtros." />
            <button mat-button type="button" (click)="clearFilters()">Limpar filtros</button>
          } @else {
            <lib-empty-state title="Nenhuma pessoa cadastrada." />
          }
        } @else {
          <ul class="cards">
            @for (user of items(); track user.id) {
              <li>
                <article data-testid="user-card" [attr.aria-labelledby]="'user-' + user.id">
                  <header class="card-header">
                    <h2 [id]="'user-' + user.id">{{ user.name }}</h2>
                    @if (user.id === selfId()) {
                      <lib-status-chip label="Você" tone="neutral" />
                    }
                  </header>
                  <p class="email" data-testid="user-email">{{ user.email }}</p>
                  <div class="chips">
                    <lib-status-chip [label]="statusOf(user).label" [tone]="statusOf(user).tone" />
                    <lib-status-chip
                      [label]="user.mfaEnabled ? 'Segundo fator cadastrado' : 'Sem segundo fator'"
                      [tone]="user.mfaEnabled ? 'neutral' : 'warning'"
                    />
                    @if (user.passwordChangeRequired) {
                      <lib-status-chip label="Aguardando o primeiro acesso" tone="warning" />
                    }
                  </div>
                  <dl>
                    <dt>Perfis</dt>
                    <dd>{{ labels(user.roles) }}</dd>
                    <dt>Último acesso</dt>
                    <dd>
                      @if (user.lastLoginAt) {
                        <span class="visually-hidden">Último acesso: </span
                        >{{ user.lastLoginAt | staffDateTime }}
                      } @else {
                        Nunca entrou
                      }
                    </dd>
                  </dl>
                </article>
              </li>
            }
          </ul>
          @if (nextCursor()) {
            <button mat-stroked-button type="button" class="more" (click)="loadMore()">
              Carregar mais
            </button>
          }
        }
      }
    }
    <p role="status" data-testid="announcer" class="announcer">{{ announcement() }}</p>
  `,
  styles: `
    .toolbar {
      margin-bottom: 1rem;
    }
    .filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 1rem;
    }
    .filters mat-form-field {
      flex: 1 1 12rem;
      max-width: 18rem;
    }
    .cards {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 0.75rem;
    }
    article {
      /* Borda que delimita o cartão: outline (≥ 4,27:1 sobre a superfície), nunca outline-variant (docs/design-system). */
      border: 1px solid var(--mat-sys-outline);
      border-radius: var(--mat-sys-corner-small);
      padding: 1rem;
    }
    .card-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
    }
    h2 {
      margin: 0;
      font: var(--mat-sys-title-medium);
      overflow-wrap: anywhere;
    }
    .email {
      margin: 0.25rem 0 0.5rem;
      overflow-wrap: anywhere;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    dl {
      display: grid;
      grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
      gap: 0.25rem 1rem;
      margin: 0.75rem 0 0;
    }
    dt {
      font-weight: 700;
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
    .more {
      margin-top: 1rem;
    }
    .announcer:empty {
      margin: 0;
    }
    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `,
})
export class UsersPage {
  private readonly api = inject(UsersApi);
  private readonly session = inject(StaffSession);
  private readonly dialog = inject(MatDialog);
  /** Diálogos abertos por esta página: fechados quando ela é destruída (inclusive no encerramento da sessão). */
  private readonly dialogs = new Set<MatDialogRef<unknown, unknown>>();
  private readonly requests = new Subject<PageRequest>();
  private lastRequest: PageRequest = { filters: NO_FILTERS, after: null };

  protected readonly statusOptions = STATUS_OPTIONS;
  protected readonly roles = ROLES;
  protected readonly filters = signal<UserFilters>(NO_FILTERS);
  protected readonly items = signal<readonly StaffUser[]>([]);
  protected readonly nextCursor = signal<string | null>(null);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly announcement = signal('');
  protected readonly selfId = computed(() => this.session.user()?.id ?? null);
  protected readonly hasFilters = computed(() => {
    const f = this.filters();
    return f.status !== null || f.role !== null;
  });

  constructor() {
    this.requests
      .pipe(
        switchMap((request) =>
          this.api.list(request.filters, request.after).pipe(
            map((page): PageResult => ({ page, after: request.after })),
            catchError(() => of<PageResult>('error')),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => this.apply(result));
    this.request({ filters: NO_FILTERS, after: null });
    // O MatDialog só fecha sozinho no voltar do navegador; a ida ao login pelo roteador destrói esta página.
    inject(DestroyRef).onDestroy(() => this.dialogs.forEach((ref) => ref.close()));
  }

  protected openCreate(): void {
    this.open<CreateUserDialog, void, CreatedUser>(CreateUserDialog, {})
      .afterClosed()
      .subscribe((created) => {
        if (created) this.showTemporaryPassword(created);
      });
  }

  /** A senha vai direto para o aviso, sem passar por nenhum estado da página (research R2). */
  private showTemporaryPassword(created: CreatedUser): void {
    this.open<TemporaryPasswordDialog, TemporaryPasswordData, void>(TemporaryPasswordDialog, {
      data: {
        name: created.user.name,
        email: created.user.email,
        temporaryPassword: created.temporaryPassword,
      },
    })
      .afterClosed()
      .subscribe(() => {
        this.reload();
        this.announcement.set(USER_MESSAGES.created);
      });
  }

  private open<C, D, R>(component: ComponentType<C>, config: MatDialogConfig<D>) {
    const ref = this.dialog.open<C, D, R>(component, {
      autoFocus: 'first-tabbable',
      restoreFocus: true,
      width: 'min(36rem, calc(100vw - 2rem))',
      maxWidth: 'calc(100vw - 2rem)',
      ...config,
    });
    this.dialogs.add(ref as MatDialogRef<unknown, unknown>);
    ref.afterClosed().subscribe(() => this.dialogs.delete(ref as MatDialogRef<unknown, unknown>));
    return ref;
  }

  protected statusOf(user: StaffUser) {
    return STATUS[user.status];
  }

  protected labels(roles: readonly Role[]): string {
    return roleLabels(roles);
  }

  protected setStatus(value: string): void {
    this.changeFilters({ ...this.filters(), status: (value || null) as UserFilters['status'] });
  }

  protected setRole(value: string): void {
    this.changeFilters({ ...this.filters(), role: (value || null) as UserFilters['role'] });
  }

  protected clearFilters(): void {
    this.changeFilters(NO_FILTERS);
  }

  protected loadMore(): void {
    const after = this.nextCursor();
    if (after) this.request({ filters: this.filters(), after });
  }

  protected retry(): void {
    this.request(this.lastRequest);
  }

  /** Recarrega a lista do início com os filtros atuais (depois de um cadastro ou de um 404). */
  protected reload(): void {
    this.request({ filters: this.filters(), after: null });
  }

  private changeFilters(filters: UserFilters): void {
    this.filters.set(filters);
    this.request({ filters, after: null });
  }

  private request(request: PageRequest): void {
    this.lastRequest = request;
    this.announcement.set('');
    if (request.after === null) {
      this.items.set([]);
      this.nextCursor.set(null);
      this.state.set('loading');
    }
    this.requests.next(request);
  }

  private apply(result: PageResult): void {
    if (result === 'error') {
      this.state.set('error');
      return;
    }
    const { page, after } = result;
    this.items.update((items) => (after === null ? page.items : [...items, ...page.items]));
    this.nextCursor.set(page.nextCursor);
    this.state.set('ready');
    if (after !== null) this.announcement.set(USER_MESSAGES.loaded(page.items.length));
  }
}
