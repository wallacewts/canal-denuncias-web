import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router } from '@angular/router';
import { EmptyState, LoadingState, PageHeader } from '@canal/shared';
import { downloadFile } from '@canal/shared/files';
import { catchError, map, of, switchMap, tap, type Subscription } from 'rxjs';
import { MonthlyChart } from './monthly-chart';
import { ReportingApi } from './reporting.api';
import type { MonthlyItem, ReportingSummary } from './reporting.types';
import { periodFromParams, periodToParams, todayInSaoPaulo, type Period } from './reporting-period';
import { ReportingPeriodForm } from './reporting-period-form';
import { ReportingSummaryView } from './reporting-summary';

type SummaryState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly value: ReportingSummary }
  | { readonly status: 'refused' }
  | { readonly status: 'error' };

type MonthlyState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly items: readonly MonthlyItem[] }
  | { readonly status: 'error' };

type ExportState = 'idle' | 'exporting' | 'refused' | 'error';

const isRefusal = (e: unknown) => e instanceof HttpErrorResponse && e.status === 400;
const samePeriod = (a: Period, b: Period) => a.from === b.from && a.to === b.to;

/**
 * Relatórios agregados (feature 017, BRPT-02 a BRPT-04; contracts/reporting-screens.md). Período na query string (não é
 * dado sensível); indicadores, série e CSV só na memória da tela. Cada consulta dos indicadores e cada exportação ficam
 * na trilha da API, então nada é consultado de novo sem ação da pessoa.
 */
@Component({
  selector: 'app-reporting-page',
  imports: [
    EmptyState,
    LoadingState,
    MatButtonModule,
    MonthlyChart,
    PageHeader,
    ReportingPeriodForm,
    ReportingSummaryView,
  ],
  template: `
    <lib-page-header
      title="Relatórios"
      subtitle='Números agregados do canal, sem dados de nenhuma denúncia. Grupos com menos de 3 denúncias aparecem como "Menos de 3".'
    />

    <section class="period" aria-label="Período e exportação">
      <app-reporting-period-form [period]="period()" (apply)="applyPeriod($event)" />
      <div class="export">
        <button
          mat-stroked-button
          type="button"
          data-testid="export"
          [disabled]="exportState() === 'exporting'"
          (click)="exportCsv()"
        >
          {{ exportState() === 'exporting' ? 'Exportando…' : 'Exportar CSV' }}
        </button>
        @if (exportState() === 'refused') {
          <p class="problem" role="alert">
            O período não foi aceito. Revise as datas e tente de novo.
          </p>
        }
        @if (exportState() === 'error') {
          <p class="problem" role="alert">
            Não foi possível exportar. Tente de novo em alguns minutos.
          </p>
        }
      </div>
    </section>

    <section class="block" data-testid="summary" aria-live="off">
      @switch (summary().status) {
        @case ('loading') {
          <lib-loading-state label="Carregando os indicadores…" />
        }
        @case ('refused') {
          <p class="problem" role="alert">
            O período não foi aceito. Revise as datas e tente de novo.
          </p>
        }
        @case ('error') {
          <div role="alert">
            <p class="problem">Não foi possível carregar os indicadores.</p>
            <button mat-stroked-button type="button" (click)="reloadSummary()">
              Tentar de novo
            </button>
          </div>
        }
        @case ('ready') {
          @if (summaryValue(); as value) {
            @if (value.total === 0) {
              <lib-empty-state
                title="Nenhuma denúncia recebida neste período"
                description="Escolha outro período."
              />
            } @else {
              <app-reporting-summary [summary]="value" />
            }
          }
        }
      }
    </section>

    <section class="block" data-testid="monthly" aria-labelledby="monthly-title">
      <h2 id="monthly-title">Recebidas e encerradas por mês</h2>
      @switch (monthly().status) {
        @case ('loading') {
          <lib-loading-state label="Carregando a série mensal…" />
        }
        @case ('error') {
          <div role="alert">
            <p class="problem">Não foi possível carregar a série mensal.</p>
            <button mat-stroked-button type="button" (click)="loadMonthly()">Tentar de novo</button>
          </div>
        }
        @case ('ready') {
          <app-monthly-chart [items]="monthlyItems()" />
        }
      }
    </section>

    <p class="announcer" role="status" data-testid="announcer">{{ announcement() }}</p>
  `,
  styles: `
    :host {
      display: block;
    }
    .period {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      justify-content: space-between;
      gap: var(--canal-space-075) var(--canal-space-150);
      margin-block-end: var(--canal-space-150);
    }
    .export {
      margin-block-start: var(--canal-space-050);
    }
    .block {
      margin-block-end: var(--canal-space-200);
    }
    .block h2 {
      margin: 0 0 var(--canal-space-075);
      font: var(--mat-sys-title-medium);
    }
    .problem {
      margin: 0 0 var(--canal-space-075);
    }
    .announcer {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `,
})
export class ReportingPage {
  private readonly api = inject(ReportingApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private monthlySubscription: Subscription | null = null;
  private exportSubscription: Subscription | null = null;

  protected readonly period = signal<Period>(
    periodFromParams(this.route.snapshot.queryParamMap, todayInSaoPaulo()),
  );
  protected readonly summary = signal<SummaryState>({ status: 'loading' });
  protected readonly monthly = signal<MonthlyState>({ status: 'loading' });
  protected readonly exportState = signal<ExportState>('idle');
  protected readonly announcement = signal('');

  constructor() {
    this.route.queryParamMap
      .pipe(
        map((params) => periodFromParams(params, todayInSaoPaulo())),
        tap((period) => {
          this.period.set(period);
          this.summary.set({ status: 'loading' });
        }),
        // Troca de período descarta a resposta anterior.
        switchMap((period) =>
          this.api.summary(period).pipe(
            map((value): SummaryState => ({ status: 'ready', value })),
            catchError((e: unknown) =>
              of<SummaryState>({ status: isRefusal(e) ? 'refused' : 'error' }),
            ),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((state) => this.summary.set(state));
    this.loadMonthly();
    this.destroyRef.onDestroy(() => {
      this.monthlySubscription?.unsubscribe();
      this.exportSubscription?.unsubscribe();
    });
  }

  protected summaryValue(): ReportingSummary | null {
    const state = this.summary();
    return state.status === 'ready' ? state.value : null;
  }

  protected monthlyItems(): readonly MonthlyItem[] {
    const state = this.monthly();
    return state.status === 'ready' ? state.items : [];
  }

  protected applyPeriod(period: Period): void {
    if (samePeriod(period, this.period()) && this.summary().status !== 'loading') {
      this.reloadSummary();
      return;
    }
    void this.router.navigate([], { relativeTo: this.route, queryParams: periodToParams(period) });
  }

  protected reloadSummary(): void {
    const period = this.period();
    this.summary.set({ status: 'loading' });
    this.api
      .summary(period)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (value) => {
          if (samePeriod(period, this.period())) this.summary.set({ status: 'ready', value });
        },
        error: (e: unknown) => {
          if (samePeriod(period, this.period()))
            this.summary.set({ status: isRefusal(e) ? 'refused' : 'error' });
        },
      });
  }

  protected loadMonthly(): void {
    this.monthlySubscription?.unsubscribe();
    this.monthly.set({ status: 'loading' });
    this.monthlySubscription = this.api.monthly().subscribe({
      next: (series) => this.monthly.set({ status: 'ready', items: series.items }),
      error: () => this.monthly.set({ status: 'error' }),
    });
  }

  /** Exporta o período aplicado (o da URL, o mesmo dos indicadores na tela), nunca o rascunho dos campos. */
  protected exportCsv(): void {
    if (this.exportState() === 'exporting') return;
    const period = this.period();
    this.exportState.set('exporting');
    this.announcement.set('');
    this.exportSubscription = this.api.exportCsv(period).subscribe({
      next: (blob) => {
        downloadFile(`indicadores-${period.from}-a-${period.to}.csv`, blob);
        this.exportState.set('idle');
        this.announcement.set('Arquivo exportado.');
      },
      error: (e: unknown) => this.exportState.set(isRefusal(e) ? 'refused' : 'error'),
    });
  }
}
