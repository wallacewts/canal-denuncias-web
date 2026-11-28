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
import { ActivatedRoute, Router } from '@angular/router';
import { EmptyState, LoadingState, PageHeader } from '@canal/shared';
import { Subject, catchError, map, of, switchMap } from 'rxjs';
import { AuditApi } from './audit.api';
import { AuditFiltersForm } from './audit-filters-form';
import {
  NO_AUDIT_FILTERS,
  auditFiltersFromParams,
  auditFiltersToParams,
  hasAuditFilters,
} from './audit-filters';
import { AuditTable } from './audit-table';
import { AuditVerificationPanel } from './audit-verification-panel';
import type { AuditFilters, AuditPage, AuditRecord } from './audit.types';

interface PageRequest {
  readonly filters: AuditFilters;
  readonly after: string | null;
}
type PageResult =
  | { readonly kind: 'page'; readonly page: AuditPage; readonly request: PageRequest }
  | { readonly kind: 'error'; readonly status: number; readonly request: PageRequest };

const loaded = (n: number) => (n === 1 ? '1 registro carregado.' : `${n} registros carregados.`);

/**
 * Trilha de auditoria (BAUD-01 e BAUD-02). Lista o que a API devolve, na ordem dela, com "Carregar mais" pelo cursor
 * (research R4). Os filtros vêm da query string (R3); o cursor, os registros e o resultado da verificação ficam só nesta
 * tela. Uma página que chega depois de uma troca de filtros é descartada (`switchMap`).
 */
@Component({
  selector: 'app-audit-trail-page',
  imports: [
    AuditFiltersForm,
    AuditTable,
    AuditVerificationPanel,
    EmptyState,
    LoadingState,
    MatButtonModule,
    PageHeader,
  ],
  template: `
    <lib-page-header
      title="Trilha de auditoria"
      subtitle="Quem fez o quê e quando, com a verificação de integridade da cadeia."
    />

    <app-audit-verification-panel />

    <section aria-labelledby="audit-records-title">
      <h2 id="audit-records-title" class="section-title">Registros</h2>
      <app-audit-filters-form
        [filters]="filters()"
        (apply)="changeFilters($event)"
        (clear)="clearFilters()"
      />

      @switch (state()) {
        @case ('loading') {
          <lib-loading-state label="Carregando a trilha…" />
        }
        @case ('error') {
          <div class="problem" role="alert">
            <p>Não foi possível carregar a trilha.</p>
            <button mat-stroked-button type="button" (click)="retry()">Tentar de novo</button>
          </div>
        }
        @case ('invalid') {
          <div class="problem" role="alert">
            <p>Não foi possível aplicar os filtros. Confira os valores e tente de novo.</p>
            <button mat-stroked-button type="button" (click)="clearFilters()">
              Limpar filtros
            </button>
          </div>
        }
        @default {
          @if (items().length === 0) {
            @if (filtered()) {
              <lib-empty-state title="Nenhum registro com esses filtros." />
            } @else {
              <lib-empty-state title="Nenhum registro na trilha." />
            }
          } @else {
            <app-audit-table
              [items]="items()"
              [expanded]="expanded()"
              (toggleDetails)="toggle($event)"
            />
            @if (moreFailed()) {
              <div class="problem" role="alert">
                <p>Não foi possível carregar mais registros.</p>
                <button mat-stroked-button type="button" (click)="loadMore()">
                  Tentar de novo
                </button>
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
    </section>
    <p role="status" data-testid="audit-announcer" class="announcer">{{ announcement() }}</p>
  `,
  styles: `
    .section-title {
      font: var(--mat-sys-title-large);
      margin: var(--canal-space-150) 0 var(--canal-space-075);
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
  `,
})
export class AuditTrailPage {
  private readonly api = inject(AuditApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly moreButton = viewChild<string, ElementRef<HTMLButtonElement>>('moreButton', {
    read: ElementRef,
  });
  private readonly requests = new Subject<PageRequest>();
  private lastRequest: PageRequest = { filters: NO_AUDIT_FILTERS, after: null };

  protected readonly filters = signal<AuditFilters>(NO_AUDIT_FILTERS);
  protected readonly items = signal<readonly AuditRecord[]>([]);
  protected readonly nextCursor = signal<string | null>(null);
  protected readonly state = signal<'loading' | 'ready' | 'error' | 'invalid'>('loading');
  protected readonly loadingMore = signal(false);
  protected readonly moreFailed = signal(false);
  protected readonly expanded = signal<ReadonlySet<string>>(new Set());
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
      .pipe(map(auditFiltersFromParams), takeUntilDestroyed())
      .subscribe((filters) => {
        this.filters.set(filters);
        this.request({ filters, after: null });
      });
  }

  /** Filtros na query string (research R3): uma entrada no histórico por mudança; a lista recomeça pela rota. */
  protected changeFilters(filters: AuditFilters): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: auditFiltersToParams(filters),
    });
  }

  protected clearFilters(): void {
    this.changeFilters(NO_AUDIT_FILTERS);
  }

  protected filtered(): boolean {
    return hasAuditFilters(this.filters());
  }

  protected toggle(id: string): void {
    this.expanded.update((open) => {
      const next = new Set(open);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  /** Uma busca por vez: um segundo clique durante a carga é ignorado. */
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
      this.expanded.set(new Set());
      this.state.set('loading');
    }
    this.requests.next(request);
  }

  private apply(result: PageResult): void {
    const { request } = result;
    if (result.kind === 'error') {
      if (request.after === null) {
        this.state.set(result.status === 400 ? 'invalid' : 'error');
        return;
      }
      this.loadingMore.set(false);
      if (result.status === 400) {
        // Cursor recusado: recomeça do início com os mesmos filtros (research R4).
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
    }
  }

  /** Foco no botão enquanto houver mais; quando ele some, no botão de detalhes da primeira linha nova. */
  private focusAfterMore(firstNewId: string | undefined): void {
    afterNextRender(
      () => {
        const button = this.moreButton()?.nativeElement;
        if (button) return button.focus();
        if (firstNewId)
          this.host.nativeElement
            .querySelector<HTMLElement>(`[aria-controls="audit-details-${firstNewId}"]`)
            ?.focus();
      },
      { injector: this.injector },
    );
  }
}
