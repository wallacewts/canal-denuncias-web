import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmptyState, PageHeader } from '@canal/shared';
import type { Subscription } from 'rxjs';
import { StaffSession } from '../auth/staff-session';
import { DashboardCard } from './dashboard-card';
import {
  cardsFor,
  countOf,
  overdueOf,
  type DashboardCardDef,
  type DashboardCardKind,
  type DashboardCardState,
} from './dashboard-cards';
import { DashboardApi } from './dashboard.api';

/**
 * Painel inicial por perfil (feature 017, BRPT-01): cartões pelas permissões do `/me`, cada um com uma consulta à caixa
 * (até 3 em paralelo, cada leitura auditada pela API) e atalho para a caixa filtrada. Sem cartão, nenhuma requisição.
 * Os itens da caixa só são contados e descartados.
 */
@Component({
  selector: 'app-dashboard-page',
  imports: [DashboardCard, EmptyState, PageHeader, RouterLink],
  template: `
    <lib-page-header title="Painel" subtitle="O que pede a sua atenção agora." />

    @if (cards.length > 0) {
      <ul class="cards">
        @for (card of cards; track card.kind) {
          <li>
            <app-dashboard-card [def]="card" [state]="states()[card.kind]" (retry)="load(card)" />
          </li>
        }
      </ul>
    }

    @if (canSeeReports) {
      <section class="reports" aria-labelledby="dashboard-reports">
        <h2 id="dashboard-reports">Relatórios</h2>
        <p>Indicadores agregados do canal, série mensal e exportação.</p>
        <a routerLink="/relatorios">Ver relatórios</a>
      </section>
    }

    @if (cards.length === 0 && !canSeeReports) {
      <lib-empty-state
        title="Nada para mostrar no painel"
        description="Use o menu para abrir as telas do seu perfil."
      />
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .cards {
      list-style: none;
      margin: 0 0 var(--canal-space-150);
      padding: 0;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(16rem, 100%), 1fr));
      gap: var(--canal-space-100);
    }
    .reports {
      max-width: var(--canal-content-max-width);
    }
    .reports h2 {
      margin: 0 0 var(--canal-space-050);
      font: var(--mat-sys-title-medium);
    }
    .reports p {
      margin: 0 0 var(--canal-space-050);
    }
  `,
})
export class DashboardPage {
  private readonly api = inject(DashboardApi);
  private readonly session = inject(StaffSession);
  private readonly subscriptions = new Map<DashboardCardKind, Subscription>();

  protected readonly cards = cardsFor((a) => this.session.can(a));
  protected readonly canSeeReports = this.session.can('dashboard.read');
  protected readonly states = signal<Record<DashboardCardKind, DashboardCardState>>({
    assigned: { status: 'loading' },
    awaitingTriage: { status: 'loading' },
    overdue: { status: 'loading' },
  });

  constructor() {
    for (const card of this.cards) this.load(card);
    inject(DestroyRef).onDestroy(() => this.subscriptions.forEach((s) => s.unsubscribe()));
  }

  protected load(card: DashboardCardDef): void {
    this.subscriptions.get(card.kind)?.unsubscribe();
    this.set(card.kind, { status: 'loading' });
    this.subscriptions.set(
      card.kind,
      this.api.page(card.filters).subscribe({
        next: (page) =>
          this.set(card.kind, {
            status: 'ready',
            total: countOf(page),
            overdue: card.overdueFilters ? overdueOf(page) : null,
          }),
        error: () => this.set(card.kind, { status: 'error' }),
      }),
    );
  }

  private set(kind: DashboardCardKind, state: DashboardCardState): void {
    this.states.update((states) => ({ ...states, [kind]: state }));
  }
}
