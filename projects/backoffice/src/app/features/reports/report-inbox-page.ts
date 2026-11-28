import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Location } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EmptyState, LoadingState, PageHeader, StaffDateTimePipe, StatusChip } from '@canal/shared';
import { Subject, catchError, map, of, switchMap } from 'rxjs';
import { ReportDue } from './report-due';
import { filtersFromParams, filtersToParams, hasFilters, NO_FILTERS } from './report-filters';
import {
  PRIORITIES,
  PRIORITY_LABELS,
  REPORTER_TYPE_LABELS,
  REPORT_STATUSES,
  STATUS_LABELS,
  statusTone,
} from './report-labels';
import { ReportsApi } from './reports.api';
import type {
  Priority,
  ReportFilters,
  ReportPage,
  ReportStatus,
  ReportSummary,
} from './reports.types';

interface PageRequest {
  readonly filters: ReportFilters;
  readonly after: string | null;
}
type PageResult =
  | { readonly kind: 'page'; readonly page: ReportPage; readonly request: PageRequest }
  | { readonly kind: 'error'; readonly status: number; readonly request: PageRequest };

const loaded = (n: number) => (n === 1 ? '1 denúncia carregada.' : `${n} denúncias carregadas.`);

/**
 * Caixa de denúncias (BREP-01). Lista o que a API devolve para o perfil (o escopo é da API), na ordem dela, com
 * "Carregar mais" pelo cursor. Os filtros vêm da query string (research R2); o cursor e os itens ficam só nesta tela.
 * Uma página que chega depois de uma troca de filtros é descartada (`switchMap`).
 */
@Component({
  selector: 'app-report-inbox-page',
  imports: [
    EmptyState,
    LoadingState,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    PageHeader,
    ReportDue,
    RouterLink,
    StaffDateTimePipe,
    StatusChip,
  ],
  template: `
    <lib-page-header
      #header
      title="Caixa de denúncias"
      subtitle="Denúncias que o seu perfil pode ver, vencidas primeiro."
    />

    <section class="filters" aria-label="Filtros" data-testid="report-filters">
      <mat-form-field appearance="outline">
        <mat-label>Status</mat-label>
        <select matNativeControl id="filter-status" (change)="setStatus($any($event.target).value)">
          <option value="">Todos</option>
          @for (status of statusOptions; track status) {
            <option [value]="status" [selected]="filters().status === status">
              {{ statuses[status] }}
            </option>
          }
        </select>
      </mat-form-field>
      <mat-form-field appearance="outline">
        <mat-label>Prioridade</mat-label>
        <select
          matNativeControl
          id="filter-priority"
          (change)="setPriority($any($event.target).value)"
        >
          <option value="">Todas</option>
          @for (priority of priorityOptions; track priority) {
            <option [value]="priority" [selected]="filters().priority === priority">
              {{ priorities[priority] }}
            </option>
          }
        </select>
      </mat-form-field>
      <mat-checkbox id="filter-mine" [checked]="filters().mine" (change)="setMine($event.checked)">
        Atribuídas a mim
      </mat-checkbox>
      <mat-checkbox
        id="filter-overdue"
        [checked]="filters().overdue"
        (change)="setOverdue($event.checked)"
      >
        Vencidas
      </mat-checkbox>
      @if (filtered()) {
        <button mat-button type="button" (click)="clearFilters()">Limpar filtros</button>
      }
    </section>

    @switch (state()) {
      @case ('loading') {
        <lib-loading-state label="Carregando as denúncias…" />
      }
      @case ('error') {
        <div class="problem" role="alert">
          <p>Não foi possível carregar as denúncias.</p>
          <button mat-stroked-button type="button" (click)="retry()">Tentar de novo</button>
        </div>
      }
      @default {
        @if (items().length === 0) {
          @if (filtered()) {
            <lib-empty-state title="Nenhuma denúncia com esses filtros." />
            <button mat-button type="button" (click)="clearFilters()">Limpar filtros</button>
          } @else {
            <lib-empty-state title="Nenhuma denúncia por aqui." />
          }
        } @else {
          <div class="table-region" role="region" aria-label="Tabela de denúncias" tabindex="0">
            <table>
              <caption class="visually-hidden">
                Denúncias
              </caption>
              <thead>
                <tr>
                  <th scope="col">Protocolo</th>
                  <th scope="col">Categoria</th>
                  <th scope="col">Tipo de denunciante</th>
                  <th scope="col">Status</th>
                  <th scope="col">Prioridade</th>
                  <th scope="col">Responsável</th>
                  <th scope="col">Recebida em</th>
                  <th scope="col">Prazo</th>
                </tr>
              </thead>
              <tbody>
                @for (report of items(); track report.id) {
                  <tr data-testid="report-row">
                    <td>
                      <a
                        class="protocol"
                        [id]="'report-link-' + report.id"
                        [routerLink]="['/denuncias', report.id]"
                        [state]="{ inboxFilters: navigationFilters(), fromReport: report.id }"
                        >{{ report.protocol }}</a
                      >
                    </td>
                    <td>{{ report.category.name }}</td>
                    <td>{{ reporterTypes[report.reporterType] }}</td>
                    <td>
                      <lib-status-chip [label]="statuses[report.status]" [tone]="tone(report)" />
                    </td>
                    <td>{{ report.priority ? priorities[report.priority] : 'Sem prioridade' }}</td>
                    <td>{{ report.assignedTo?.name ?? 'Sem responsável' }}</td>
                    <td class="nowrap">{{ report.receivedAt | staffDateTime }}</td>
                    <td>
                      <app-report-due
                        [status]="report.status"
                        [dueAt]="report.dueAt"
                        [overdue]="report.overdue"
                      />
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (moreFailed()) {
            <div class="problem" role="alert">
              <p>Não foi possível carregar mais denúncias.</p>
              <button mat-stroked-button type="button" (click)="loadMore()">Tentar de novo</button>
            </div>
          } @else if (nextCursor()) {
            <button
              #moreButton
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
    }
    <p role="status" data-testid="announcer" class="announcer">{{ announcement() }}</p>
  `,
  styles: `
    .table-region {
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
    tbody tr:last-child td {
      border-bottom: none;
    }
    th {
      font: var(--mat-sys-title-small);
      white-space: nowrap;
      background: var(--mat-sys-surface-container);
    }
    .protocol {
      font-weight: 500;
      white-space: nowrap;
    }
    .nowrap {
      white-space: nowrap;
    }
    .filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 var(--canal-space-100);
      margin-bottom: var(--canal-space-050);
    }
    .filters mat-form-field {
      flex: 0 1 14rem;
      min-width: 0;
    }
    .more {
      margin-top: var(--canal-space-100);
    }
    .problem {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-075) var(--canal-space-100);
      margin-top: var(--canal-space-100);
    }
    .problem p {
      margin: 0;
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
export class ReportInboxPage {
  private readonly api = inject(ReportsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly header = viewChild.required(PageHeader);
  /** Denúncia de onde a pessoa voltou (estado da navegação do detalhe): recebe o foco uma vez (contracts). */
  private returnFocusTo: string | null = this.originReport();
  private readonly moreButton = viewChild<string, ElementRef<HTMLButtonElement>>('moreButton', {
    read: ElementRef,
  });
  private readonly requests = new Subject<PageRequest>();
  private lastRequest: PageRequest = { filters: NO_FILTERS, after: null };

  protected readonly statuses = STATUS_LABELS;
  protected readonly priorities = PRIORITY_LABELS;
  protected readonly reporterTypes = REPORTER_TYPE_LABELS;
  protected readonly statusOptions = REPORT_STATUSES;
  protected readonly priorityOptions = PRIORITIES;
  protected readonly filters = signal<ReportFilters>(NO_FILTERS);
  protected readonly items = signal<readonly ReportSummary[]>([]);
  protected readonly nextCursor = signal<string | null>(null);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly loadingMore = signal(false);
  protected readonly moreFailed = signal(false);
  protected readonly announcement = signal('');

  constructor() {
    this.requests
      .pipe(
        switchMap((request) =>
          this.api.list(request.filters, request.after).pipe(
            map((page): PageResult => ({ kind: 'page', page, request })),
            catchError((error: unknown) =>
              of<PageResult>({
                kind: 'error',
                status: error instanceof HttpErrorResponse ? error.status : 0,
                request,
              }),
            ),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => this.apply(result));
    this.route.queryParamMap
      .pipe(map(filtersFromParams), takeUntilDestroyed())
      .subscribe((filters) => {
        this.filters.set(filters);
        this.request({ filters, after: null });
      });
  }

  protected setStatus(value: string): void {
    this.changeFilters({ ...this.filters(), status: (value || null) as ReportStatus | null });
  }

  protected setPriority(value: string): void {
    this.changeFilters({ ...this.filters(), priority: (value || null) as Priority | null });
  }

  protected setMine(mine: boolean): void {
    this.changeFilters({ ...this.filters(), mine });
  }

  protected setOverdue(overdue: boolean): void {
    this.changeFilters({ ...this.filters(), overdue });
  }

  protected clearFilters(): void {
    this.changeFilters(NO_FILTERS);
  }

  /**
   * Filtros na query string (research R2): uma entrada no histórico por mudança, e a lista recomeça quando a rota
   * entrega os novos parâmetros.
   */
  private changeFilters(filters: ReportFilters): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: filtersToParams(filters),
    });
  }

  protected filtered(): boolean {
    return hasFilters(this.filters());
  }

  /** Filtros levados ao detalhe no estado da navegação (nunca na URL do detalhe), para a volta (contracts). */
  protected navigationFilters(): Record<string, string> {
    return filtersToParams(this.filters()) as Record<string, string>;
  }

  protected tone(report: ReportSummary) {
    return statusTone(report.status);
  }

  /** Uma busca por vez: um segundo clique durante a carga é ignorado (FR-004). */
  protected loadMore(): void {
    const after = this.nextCursor();
    if (!after || this.loadingMore()) return;
    this.moreFailed.set(false);
    this.loadingMore.set(true);
    this.request({ filters: this.filters(), after });
  }

  protected retry(): void {
    this.request(this.lastRequest);
  }

  private request(request: PageRequest): void {
    this.lastRequest = request;
    if (request.after === null) {
      this.items.set([]);
      this.nextCursor.set(null);
      this.moreFailed.set(false);
      this.loadingMore.set(false);
      this.state.set('loading');
    }
    this.requests.next(request);
  }

  private apply(result: PageResult): void {
    const { request } = result;
    if (result.kind === 'error') {
      if (request.after === null) {
        this.state.set('error');
        return;
      }
      this.loadingMore.set(false);
      if (result.status === 400) {
        // Cursor recusado (expirado ou inválido): recomeça do início com os mesmos filtros (research R6).
        this.request({ filters: request.filters, after: null });
        this.announcement.set('A lista recomeçou do início.');
        return;
      }
      this.moreFailed.set(true);
      return;
    }
    const { page } = result;
    this.items.update((items) => (request.after === null ? page.items : [...items, ...page.items]));
    this.nextCursor.set(page.nextCursor);
    this.state.set('ready');
    this.loadingMore.set(false);
    if (request.after !== null) {
      this.announcement.set(loaded(page.items.length));
      this.focusAfterMore(page.items[0]?.id);
    } else if (this.returnFocusTo !== null) {
      this.focusOrigin(this.returnFocusTo);
      this.returnFocusTo = null;
    }
  }

  /** Volta do detalhe: foco no link do protocolo de origem; se ele não estiver carregado, no título da caixa. */
  private focusOrigin(id: string): void {
    afterNextRender(
      () => {
        const link = this.host.nativeElement.querySelector<HTMLElement>(`#report-link-${id}`);
        if (link) link.focus();
        else this.header().focus();
      },
      { injector: this.injector },
    );
  }

  private originReport(): string | null {
    const state = inject(Location).getState() as { fromReport?: unknown } | null;
    return typeof state?.fromReport === 'string' ? state.fromReport : null;
  }

  /** Foco no botão enquanto houver mais; quando ele some, na primeira linha nova (research R9). */
  private focusAfterMore(firstNewId: string | undefined): void {
    afterNextRender(
      () => {
        const button = this.moreButton()?.nativeElement;
        if (button) return button.focus();
        if (firstNewId)
          this.host.nativeElement.querySelector<HTMLElement>(`#report-link-${firstNewId}`)?.focus();
      },
      { injector: this.injector },
    );
  }
}
