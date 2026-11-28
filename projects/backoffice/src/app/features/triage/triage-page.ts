import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { EmptyState, LoadingState, PageHeader } from '@canal/shared';
import type { Subscription } from 'rxjs';
import { classifyCaseError } from '../reports/case-messages';
import { CaseApi } from '../reports/case.api';
import { NO_FILTERS } from '../reports/report-filters';
import { ReportTable } from '../reports/report-table';
import { ReportsApi } from '../reports/reports.api';
import type { ReportStatus, ReportSummary } from '../reports/reports.types';

const loaded = (n: number) => (n === 1 ? '1 denúncia carregada.' : `${n} denúncias carregadas.`);
const CHANGED = 'Essa denúncia mudou enquanto você trabalhava. A lista foi atualizada.';

/** Uma lista da fila (recebidas ou em triagem): itens, cursor e estado, só nesta tela. */
class QueueList {
  readonly items = signal<readonly ReportSummary[]>([]);
  readonly nextCursor = signal<string | null>(null);
  readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  readonly loadingMore = signal(false);
  readonly moreFailed = signal(false);
  private subscription: Subscription | null = null;

  constructor(
    readonly status: ReportStatus,
    private readonly api: ReportsApi,
    private readonly announce: (text: string) => void,
    private readonly onFirstPage: () => void = () => undefined,
  ) {}

  reload(): void {
    this.subscription?.unsubscribe();
    this.items.set([]);
    this.nextCursor.set(null);
    this.moreFailed.set(false);
    this.loadingMore.set(false);
    this.state.set('loading');
    this.subscription = this.api.list({ ...NO_FILTERS, status: this.status }).subscribe({
      next: (page) => {
        this.items.set(page.items);
        this.nextCursor.set(page.nextCursor);
        this.state.set('ready');
        this.onFirstPage();
      },
      error: () => this.state.set('error'),
    });
  }

  /** Uma busca por vez (um segundo clique durante a carga é ignorado). */
  loadMore(): void {
    const after = this.nextCursor();
    if (!after || this.loadingMore()) return;
    this.moreFailed.set(false);
    this.loadingMore.set(true);
    this.subscription = this.api.list({ ...NO_FILTERS, status: this.status }, after).subscribe({
      next: (page) => {
        this.items.update((items) => [...items, ...page.items]);
        this.nextCursor.set(page.nextCursor);
        this.loadingMore.set(false);
        this.announce(loaded(page.items.length));
      },
      error: () => {
        this.loadingMore.set(false);
        this.moreFailed.set(true);
      },
    });
  }

  remove(id: string): void {
    this.items.update((items) => items.filter((r) => r.id !== id));
  }

  destroy(): void {
    this.subscription?.unsubscribe();
  }
}

/**
 * Fila de triagem (BCASE-01; feature 008, R13): recebidas e em triagem, cada uma na ordem da API (prazo mais próximo
 * primeiro) com "Carregar mais" próprio. "Iniciar triagem" fica na linha das recebidas para quem tem a permissão de
 * triagem (a rota exige); a API decide no clique e a recusa é explicada com as listas recarregadas.
 */
@Component({
  selector: 'app-triage-page',
  imports: [EmptyState, LoadingState, MatButtonModule, PageHeader, ReportTable],
  template: `
    <lib-page-header
      title="Triagem e atribuição"
      subtitle="Denúncias recebidas e em triagem, prazo mais próximo primeiro."
    />

    @for (section of sections; track section.list.status) {
      <section [attr.aria-labelledby]="section.id" [attr.data-testid]="section.testid">
        <h2 [id]="section.id" tabindex="-1">{{ section.title }}</h2>
        @switch (section.list.state()) {
          @case ('loading') {
            <lib-loading-state label="Carregando a lista…" />
          }
          @case ('error') {
            <div class="problem" role="alert">
              <p>Não foi possível carregar a lista.</p>
              <button mat-stroked-button type="button" (click)="section.list.reload()">
                Tentar de novo
              </button>
            </div>
          }
          @default {
            @if (section.list.items().length === 0) {
              <lib-empty-state [title]="section.empty" />
            } @else {
              <app-report-table
                [caption]="section.title"
                [regionLabel]="'Tabela: ' + section.title"
                [items]="section.list.items()"
                [linkState]="linkState"
                [actionHeader]="section.withAction ? 'Ação' : null"
                [action]="section.withAction ? startAction : null"
              />
              @if (section.list.moreFailed()) {
                <div class="problem" role="alert">
                  <p>Não foi possível carregar mais denúncias.</p>
                  <button mat-stroked-button type="button" (click)="section.list.loadMore()">
                    Tentar de novo
                  </button>
                </div>
              } @else if (section.list.nextCursor()) {
                <button
                  mat-stroked-button
                  type="button"
                  class="more"
                  [attr.aria-busy]="section.list.loadingMore()"
                  (click)="section.list.loadMore()"
                >
                  Carregar mais
                </button>
              }
            }
          }
        }
      </section>
    }
    <ng-template #startAction let-report>
      <button
        mat-stroked-button
        type="button"
        class="start"
        [attr.data-report]="report.id"
        [attr.aria-label]="'Iniciar triagem da denúncia ' + report.protocol"
        [disabled]="busy() === report.id"
        (click)="startTriage(report)"
      >
        Iniciar triagem
      </button>
    </ng-template>
    <p role="status" data-testid="announcer" class="announcer">{{ announcement() }}</p>
  `,
  styles: `
    section {
      margin-block-end: var(--canal-space-200);
    }
    h2 {
      font: var(--mat-sys-title-medium);
      margin: 0 0 var(--canal-space-075);
    }
    .start {
      white-space: nowrap;
    }
    .more {
      margin-top: var(--canal-space-100);
    }
    .problem {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-075) var(--canal-space-100);
    }
    .problem p {
      margin: 0;
    }
    .announcer:empty {
      margin: 0;
    }
  `,
})
export class TriagePage {
  private readonly reportsApi = inject(ReportsApi);
  private readonly caseApi = inject(CaseApi);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly announcement = signal('');
  /** Denúncia com "Iniciar triagem" em andamento (envio único por linha). */
  protected readonly busy = signal<string | null>(null);
  private readonly announce = (text: string) => this.announcement.set(text);
  private readonly received = new QueueList('RECEIVED', this.reportsApi, this.announce);
  private readonly inTriage = new QueueList('IN_TRIAGE', this.reportsApi, this.announce);

  protected readonly sections = [
    {
      list: this.received,
      id: 'triage-received-title',
      testid: 'triage-received',
      title: 'Recebidas',
      empty: 'Nenhuma denúncia recebida.',
      withAction: true,
    },
    {
      list: this.inTriage,
      id: 'triage-in-triage-title',
      testid: 'triage-in-triage',
      title: 'Em triagem',
      empty: 'Nenhuma denúncia em triagem.',
      withAction: false,
    },
  ];

  /** Origem da volta do detalhe (estado da navegação): a fila não tem filtros. */
  protected readonly linkState = (report: ReportSummary) => ({ fromReport: report.id });

  constructor() {
    this.received.reload();
    this.inTriage.reload();
    inject(DestroyRef).onDestroy(() => {
      this.received.destroy();
      this.inTriage.destroy();
    });
  }

  protected startTriage(report: ReportSummary): void {
    if (this.busy()) return;
    this.busy.set(report.id);
    const index = this.received.items().findIndex((r) => r.id === report.id);
    this.caseApi.transition(report.id, { to: 'IN_TRIAGE', from: 'RECEIVED' }).subscribe({
      next: () => {
        this.busy.set(null);
        this.received.remove(report.id);
        this.inTriage.reload();
        this.announcement.set('Triagem iniciada.');
        this.focusAfterStart(index);
      },
      error: (error: unknown) => {
        this.busy.set(null);
        const failure = classifyCaseError(error);
        if (failure.kind === 'other') return;
        this.announcement.set(CHANGED);
        this.received.reload();
        this.inTriage.reload();
      },
    });
  }

  /** Foco na próxima linha das recebidas (ou na anterior, se era a última); sem linhas, no título da seção. */
  private focusAfterStart(index: number): void {
    afterNextRender(
      () => {
        const root = this.host.nativeElement;
        const buttons = root.querySelectorAll<HTMLElement>(
          '[data-testid="triage-received"] .start',
        );
        const target = buttons[Math.min(index, buttons.length - 1)];
        if (target) target.focus();
        else root.querySelector<HTMLElement>('#triage-received-title')?.focus();
      },
      { injector: this.injector },
    );
  }
}
