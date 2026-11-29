import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { LoadingState } from '@canal/shared';
import { filtersToParams } from '../reports/report-filters';
import { countText, type DashboardCardDef, type DashboardCardState } from './dashboard-cards';

/**
 * Cartão do painel (feature 017, contracts/dashboard-screen.md): número em texto, frase e atalho para a caixa filtrada.
 * Cada cartão tem o próprio carregamento e a própria falha, com "Tentar de novo".
 */
@Component({
  selector: 'app-dashboard-card',
  imports: [LoadingState, MatButtonModule, RouterLink],
  host: { '[attr.data-card]': 'def().kind' },
  template: `
    <section class="card" [attr.aria-labelledby]="headingId()">
      <h2 [id]="headingId()">{{ def().title }}</h2>
      @switch (state().status) {
        @case ('loading') {
          <lib-loading-state label="Carregando…" />
        }
        @case ('error') {
          <p class="problem">Não foi possível carregar este número.</p>
          <button mat-stroked-button type="button" (click)="retry.emit()">Tentar de novo</button>
        }
        @case ('ready') {
          <p class="count" data-testid="count">{{ total() }}</p>
          <p class="hint">{{ isZero() ? 'Nada pendente aqui.' : def().hint }}</p>
          @if (overdue(); as overdue) {
            <p class="overdue" data-testid="overdue">{{ overdue }}</p>
          }
          <ul class="links">
            <li>
              <a routerLink="/denuncias" [queryParams]="params()">{{ def().linkLabel }}</a>
            </li>
            @if (overdueParams(); as overdueParams) {
              <li>
                <a routerLink="/denuncias" [queryParams]="overdueParams">{{
                  def().overdueLinkLabel
                }}</a>
              </li>
            }
          </ul>
        }
      }
    </section>
  `,
  styles: `
    :host {
      display: block;
    }
    .card {
      height: 100%;
      box-sizing: border-box;
      padding: var(--canal-space-100) var(--canal-space-125);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
      background: var(--mat-sys-surface-container-low);
    }
    h2 {
      margin: 0 0 var(--canal-space-050);
      font: var(--mat-sys-title-medium);
    }
    p {
      margin: 0;
    }
    .count {
      font: var(--mat-sys-display-small);
    }
    .hint {
      color: var(--mat-sys-on-surface-variant);
    }
    .overdue {
      margin-block-start: var(--canal-space-050);
      font-weight: 700;
    }
    .problem {
      margin-block-end: var(--canal-space-075);
    }
    .links {
      list-style: none;
      margin: var(--canal-space-075) 0 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--canal-space-050);
    }
  `,
})
export class DashboardCard {
  readonly def = input.required<DashboardCardDef>();
  readonly state = input.required<DashboardCardState>();
  readonly retry = output<void>();

  protected readonly headingId = computed(() => `dashboard-card-${this.def().kind}`);
  protected readonly params = computed(() => filtersToParams(this.def().filters));
  private readonly ready = computed(() => {
    const state = this.state();
    return state.status === 'ready' ? state : null;
  });
  protected readonly total = computed(() => {
    const ready = this.ready();
    return ready ? countText(ready.total) : '';
  });
  protected readonly isZero = computed(() => {
    const ready = this.ready();
    return ready !== null && ready.total.count === 0 && !ready.total.more;
  });
  protected readonly overdue = computed(() => {
    const value = this.ready()?.overdue;
    if (!value) return null;
    const one = value.count === 1 && !value.more;
    return `${countText(value)} ${one ? 'vencida' : 'vencidas'}`;
  });
  protected readonly overdueParams = computed(() => {
    const filters = this.def().overdueFilters;
    return filters && this.ready()?.overdue ? filtersToParams(filters) : null;
  });
}
