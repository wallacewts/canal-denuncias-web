import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { ComponentType } from '@angular/cdk/portal';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, type MatDialogConfig, type MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { Router } from '@angular/router';
import {
  ConfirmDialog,
  EmptyState,
  LoadingState,
  PageHeader,
  StaffDateTimePipe,
  StatusChip,
  type StatusTone,
} from '@canal/shared';
import { errorCodes, errorDetail } from '@canal/shared/http';
import { Subject, catchError, finalize, map, of, switchMap } from 'rxjs';
import { StaffSession } from '../auth/staff-session';
import { CreateUserDialog } from './create-user-dialog';
import { EditNameDialog, type EditNameData, type EditNameResult } from './edit-name-dialog';
import { EditRolesDialog, type EditRolesData, type EditRolesResult } from './edit-roles-dialog';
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
import { LoadError } from '@canal/shared/layout';

const STATUS: Record<UserStatus, { label: string; tone: StatusTone }> = {
  ACTIVE: { label: 'Ativa', tone: 'success' },
  BLOCKED: { label: 'Bloqueada', tone: 'warning' },
  DISABLED: { label: 'Desativada', tone: 'neutral' },
};
/** Confirmações de status (contracts/users-screens.md): os dois botões dizem o que fazem (docs/design-system). */
const STATUS_ACTIONS: Record<
  UserStatus,
  {
    readonly menu: string;
    readonly from: readonly UserStatus[];
    readonly title: (name: string) => string;
    readonly message: string;
    readonly confirmLabel: string;
    readonly cancelLabel: string;
    readonly done: (name: string) => string;
  }
> = {
  BLOCKED: {
    menu: 'Bloquear',
    from: ['ACTIVE'],
    title: (name) => `Bloquear ${name}?`,
    message:
      'A pessoa não consegue entrar enquanto estiver bloqueada, e as sessões abertas dela são encerradas agora. Você pode reativar depois.',
    confirmLabel: 'Bloquear',
    cancelLabel: 'Manter acesso',
    done: USER_MESSAGES.blocked,
  },
  DISABLED: {
    menu: 'Desativar',
    from: ['ACTIVE', 'BLOCKED'],
    title: (name) => `Desativar ${name}?`,
    message:
      'Use quando a pessoa sai da equipe. Ela não consegue mais entrar, e as sessões abertas dela são encerradas agora. O cadastro continua no histórico e pode ser reativado.',
    confirmLabel: 'Desativar',
    cancelLabel: 'Manter acesso',
    done: USER_MESSAGES.disabled,
  },
  ACTIVE: {
    menu: 'Reativar',
    from: ['BLOCKED', 'DISABLED'],
    title: (name) => `Reativar ${name}?`,
    message: 'A pessoa volta a poder entrar com a senha e o segundo fator que já tem.',
    confirmLabel: 'Reativar',
    cancelLabel: 'Manter como está',
    done: USER_MESSAGES.reactivated,
  },
};
const STATUS_ORDER: readonly UserStatus[] = ['BLOCKED', 'DISABLED', 'ACTIVE'];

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
    MatMenuModule,
    PageHeader,
    StaffDateTimePipe,
    StatusChip,
    LoadError,
  ],
  template: `
    <lib-page-header
      title="Usuários e perfis"
      subtitle="Equipe interna, perfis de acesso e situação das contas."
    >
      <button pageActions mat-flat-button type="button" #createButton (click)="openCreate()">
        Cadastrar pessoa
      </button>
    </lib-page-header>
    <p role="alert" data-testid="refusal" class="refusal">{{ refusal() }}</p>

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
        <lib-load-error message="Não foi possível carregar a equipe." (retry)="retry()" />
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
          <div class="table-region" role="region" aria-label="Tabela da equipe" tabindex="0">
            <table>
              <caption class="canal-visually-hidden">
                Pessoas da equipe
              </caption>
              <thead>
                <tr>
                  <th scope="col">Nome</th>
                  <th scope="col">E-mail</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Perfis</th>
                  <th scope="col">Último acesso</th>
                  <th scope="col"><span class="canal-visually-hidden">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                @for (user of items(); track user.id) {
                  <tr data-testid="user-row">
                    <th scope="row">
                      <span class="name" data-testid="user-name">{{ user.name }}</span>
                      @if (user.id === selfId()) {
                        <lib-status-chip label="Você" tone="neutral" />
                      }
                    </th>
                    <td class="email" data-testid="user-email">{{ user.email }}</td>
                    <td>
                      <div class="chips">
                        <lib-status-chip
                          [label]="statusOf(user).label"
                          [tone]="statusOf(user).tone"
                        />
                        <lib-status-chip
                          [label]="
                            user.mfaEnabled ? 'Segundo fator cadastrado' : 'Sem segundo fator'
                          "
                          [tone]="user.mfaEnabled ? 'neutral' : 'warning'"
                        />
                        @if (user.passwordChangeRequired) {
                          <lib-status-chip label="Aguardando o primeiro acesso" tone="warning" />
                        }
                      </div>
                    </td>
                    <td>{{ labels(user.roles) }}</td>
                    <td class="nowrap">
                      @if (user.lastLoginAt) {
                        {{ user.lastLoginAt | staffDateTime }}
                      } @else {
                        Nunca entrou
                      }
                    </td>
                    <td>
                      <button
                        mat-stroked-button
                        type="button"
                        data-testid="user-actions"
                        [matMenuTriggerFor]="actionsMenu"
                        [matMenuTriggerData]="{ user }"
                        [disabled]="busyId() === user.id"
                        [disabledInteractive]="true"
                        (click)="actionOrigin = $any($event.currentTarget)"
                        [attr.aria-label]="'Ações para ' + user.name"
                      >
                        Ações
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (nextCursor()) {
            <button mat-stroked-button type="button" class="more" (click)="loadMore()">
              Carregar mais
            </button>
          }
        }
      }
    }
    <mat-menu #actionsMenu="matMenu">
      <ng-template matMenuContent let-user="user">
        <button
          mat-menu-item
          type="button"
          [disabled]="busyId() === user.id"
          (click)="openRename(user)"
        >
          Corrigir nome
        </button>
        <button
          mat-menu-item
          type="button"
          [disabled]="busyId() === user.id"
          (click)="openRoles(user)"
        >
          Perfis
        </button>
        @if (user.id !== selfId()) {
          @for (target of statusTargets(user); track target) {
            <button
              mat-menu-item
              type="button"
              [disabled]="busyId() === user.id"
              (click)="changeStatus(user, target)"
            >
              {{ statusAction(target).menu }}
            </button>
          }
          @if (user.mfaEnabled) {
            <button
              mat-menu-item
              type="button"
              [disabled]="busyId() === user.id"
              (click)="resetMfa(user)"
            >
              Redefinir segundo fator
            </button>
          }
        }
      </ng-template>
    </mat-menu>
    <p role="status" data-testid="announcer" class="announcer">{{ announcement() }}</p>
  `,
  styles: `
    .filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 var(--canal-space-100);
    }
    .filters mat-form-field {
      flex: 1 1 12rem;
      max-width: var(--canal-width-form-narrow);
    }
    /* Tabela de dados (docs/design-system, DataTable; D7): só a região rola na horizontal, nunca a página. */
    .table-region {
      position: relative;
      overflow-x: auto;
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
    }
    .table-region:focus-visible {
      outline: 2px solid var(--mat-sys-primary);
      outline-offset: 2px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font: var(--mat-sys-body-medium);
    }
    th,
    td {
      padding: var(--canal-space-050) var(--canal-space-075);
      text-align: start;
      vertical-align: middle;
      border-bottom: 1px solid var(--canal-border);
    }
    tbody tr:last-child > * {
      border-bottom: none;
    }
    thead th {
      font: var(--mat-sys-title-small);
      white-space: nowrap;
      background: var(--mat-sys-surface-container);
    }
    tbody th {
      font-weight: 500;
    }
    tbody th .name {
      margin-inline-end: var(--canal-space-050);
      overflow-wrap: anywhere;
    }
    .email {
      overflow-wrap: anywhere;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: var(--canal-space-050);
    }
    .nowrap {
      white-space: nowrap;
    }
    .more {
      margin-top: var(--canal-space-100);
    }
    .refusal {
      color: var(--mat-sys-error);
      max-width: var(--canal-width-reading);
    }
    .refusal:empty {
      margin: 0;
    }
    .announcer:empty {
      margin: 0;
    }
  `,
})
export class UsersPage {
  private readonly api = inject(UsersApi);
  private readonly session = inject(StaffSession);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmDialog);
  private readonly router = inject(Router);
  private readonly createButton = viewChild.required('createButton', {
    read: ElementRef<HTMLElement>,
  });
  /**
   * Botão "Ações" que abriu a ação em andamento: o foco volta para ele quando o diálogo fecha (o item do menu, que
   * tinha o foco ao abrir a confirmação, já não existe). Ele não é desabilitado de verdade durante a chamada
   * (`disabledInteractive`), para o foco não cair no início da página.
   */
  protected actionOrigin: HTMLElement | null = null;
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
  /** Recusa da API com mensagem própria (409, 404), anunciada como alerta. */
  protected readonly refusal = signal('');
  /** Pessoa com ação em andamento: as ações dela ficam indisponíveis (FR-021). */
  protected readonly busyId = signal<string | null>(null);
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

  protected statusTargets(user: StaffUser): UserStatus[] {
    return STATUS_ORDER.filter((target) => STATUS_ACTIONS[target].from.includes(user.status));
  }

  protected statusAction(target: UserStatus) {
    return STATUS_ACTIONS[target];
  }

  protected changeStatus(user: StaffUser, target: UserStatus): void {
    const action = STATUS_ACTIONS[target];
    this.refusal.set('');
    this.confirm
      .open({
        title: action.title(user.name),
        message: action.message,
        confirmLabel: action.confirmLabel,
        cancelLabel: action.cancelLabel,
      })
      .subscribe((confirmed) => {
        this.restoreFocus();
        if (!confirmed) return;
        this.busyId.set(user.id);
        this.api
          .changeStatus(user.id, target)
          .pipe(finalize(() => this.busyId.set(null)))
          .subscribe({
            next: (updated) => {
              this.replace(updated);
              this.announcement.set(action.done(updated.name));
            },
            error: (error: unknown) => this.refused(error, USER_MESSAGES.assignedOnDisable),
          });
      });
  }

  /** Redefinir o segundo fator (BADM-05): a API responde 204, então a linha é relida pela leitura de uma pessoa. */
  protected resetMfa(user: StaffUser): void {
    this.refusal.set('');
    this.confirm
      .open({
        title: `Redefinir o segundo fator de ${user.name}?`,
        message:
          'O aplicativo autenticador e os códigos de recuperação atuais deixam de valer, e as sessões abertas dela são encerradas. No próximo login, ela vai cadastrar o autenticador de novo.',
        confirmLabel: 'Redefinir',
        cancelLabel: 'Manter o atual',
      })
      .subscribe((confirmed) => {
        this.restoreFocus();
        if (!confirmed) return;
        this.busyId.set(user.id);
        this.api
          .resetMfa(user.id)
          .pipe(
            switchMap(() => this.api.get(user.id)),
            finalize(() => this.busyId.set(null)),
          )
          .subscribe({
            next: (updated) => {
              this.replace(updated);
              this.announcement.set(USER_MESSAGES.mfaReset(updated.name));
            },
            error: (error: unknown) => this.refused(error),
          });
      });
  }

  protected openRename(user: StaffUser): void {
    this.refusal.set('');
    this.open<EditNameDialog, EditNameData, EditNameResult>(EditNameDialog, { data: { user } })
      .afterClosed()
      .subscribe((result) => {
        if (result === 'not-found') return this.notFound();
        if (!result) return;
        this.replace(result);
        this.announcement.set(USER_MESSAGES.renamed);
        if (result.id === this.selfId()) void this.session.refresh();
      });
  }

  /** Perfis: na própria linha o diálogo abre só para leitura (D21); as recusas com código ficam no diálogo. */
  protected openRoles(user: StaffUser): void {
    this.refusal.set('');
    this.open<EditRolesDialog, EditRolesData, EditRolesResult>(EditRolesDialog, {
      data: { user, self: user.id === this.selfId() },
    })
      .afterClosed()
      .subscribe((result) => {
        if (result === 'not-found') return this.notFound();
        if (result === 'forbidden') return void this.recheckAccess();
        if (!result) return;
        this.replace(result);
        this.announcement.set(USER_MESSAGES.rolesChanged);
      });
  }

  /** Troca a linha pelo estado devolvido pela API, que vale como verdade (outro administrador pode ter mudado). */
  private replace(updated: StaffUser): void {
    this.items.update((items) => items.map((u) => (u.id === updated.id ? updated : u)));
  }

  private notFound(): void {
    this.refusal.set(USER_MESSAGES.notFound);
    this.reload();
  }

  /** Recusas tratadas pela tela (research R5); as demais já foram avisadas pela base de erros. */
  private refused(error: unknown, assigned?: (count: number) => string): void {
    if (!(error instanceof HttpErrorResponse)) return;
    if (error.status === 404) return this.notFound();
    if (error.status === 403) return void this.recheckAccess();
    const codes = errorCodes(error.error);
    if (codes.includes('LAST_ACTIVE_ADMIN')) this.refusal.set(USER_MESSAGES.lastActiveAdmin);
    else if (assigned && codes.includes('USER_HAS_ASSIGNED_REPORTS'))
      this.refusal.set(assigned(errorDetail(error.error, 'assignedReports') ?? 0));
  }

  /** 403 numa ação: relê o /me; sem a permissão de gerir a equipe, vai ao acesso negado (perfil retirado no meio). */
  private async recheckAccess(): Promise<void> {
    await this.session.refresh();
    if (!this.session.can('users.manage')) await this.router.navigateByUrl('/acesso-negado');
  }

  protected openCreate(): void {
    this.open<CreateUserDialog, void, CreatedUser>(CreateUserDialog, {
      restoreFocus: this.createButton().nativeElement,
    })
      .afterClosed()
      .subscribe((created) => {
        if (created) this.showTemporaryPassword(created);
      });
  }

  /** A senha vai direto para o aviso, sem passar por nenhum estado da página (research R2). */
  private showTemporaryPassword(created: CreatedUser): void {
    this.open<TemporaryPasswordDialog, TemporaryPasswordData, void>(TemporaryPasswordDialog, {
      // Foco no título (a senha é lida em seguida) e, ao fechar, de volta a "Cadastrar pessoa".
      autoFocus: 'first-heading',
      restoreFocus: this.createButton().nativeElement,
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
        this.createButton().nativeElement.focus();
      });
  }

  /** Devolve o foco ao botão "Ações" de origem, se ele ainda estiver na página. */
  private restoreFocus(): void {
    if (this.actionOrigin?.isConnected) this.actionOrigin.focus();
  }

  private open<C, D, R>(component: ComponentType<C>, config: MatDialogConfig<D>) {
    const ref = this.dialog.open<C, D, R>(component, {
      autoFocus: 'first-tabbable',
      restoreFocus: this.actionOrigin?.isConnected ? this.actionOrigin : true,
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
