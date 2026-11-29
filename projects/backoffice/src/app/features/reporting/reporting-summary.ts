import { Component, computed, input } from '@angular/core';
import type { ReportingSummary } from './reporting.types';
import {
  countText,
  durationText,
  outcomeLabel,
  reporterTypeLabel,
  sampleText,
  statusLabel,
} from './reporting-values';

interface Row {
  readonly key: string;
  readonly label: string;
  readonly count: string;
}

interface Group {
  readonly id: string;
  readonly caption: string;
  readonly rows: readonly Row[];
}

/** Dia `AAAA-MM-DD` como `dd/MM/aaaa`, sem passar por `Date` (o dia é o da API, no fuso do canal). */
const day = (s: string) => s.split('-').reverse().join('/');

/**
 * Indicadores do período (feature 017, BRPT-02; contracts/reporting-screens.md): destaques e uma tabela por
 * agrupamento, na ordem da API. Só mostra os números da resposta: nenhuma soma, diferença ou percentual (R5).
 */
@Component({
  selector: 'app-reporting-summary',
  template: `
    <h2 id="reporting-summary-title">{{ title() }}</h2>
    <dl class="highlights" data-testid="highlights">
      <div>
        <dt>Denúncias recebidas</dt>
        <dd data-testid="total">{{ count(summary().total) }}</dd>
      </div>
      <div>
        <dt>Vencidas agora</dt>
        <dd data-testid="overdue">{{ count(summary().overdue) }}</dd>
      </div>
      <div>
        <dt>Mediana até a triagem</dt>
        <dd data-testid="time-to-triage">
          {{ duration(summary().timeToTriage.medianSeconds) }}
          <span class="sample">{{ sample(summary().timeToTriage.sample) }}</span>
        </dd>
      </div>
      <div>
        <dt>Mediana até o encerramento</dt>
        <dd data-testid="time-to-close">
          {{ duration(summary().timeToClose.medianSeconds) }}
          <span class="sample">{{ sample(summary().timeToClose.sample) }}</span>
        </dd>
      </div>
    </dl>

    <div class="groups">
      @for (group of groups(); track group.id) {
        <div class="table" role="region" [attr.aria-label]="'Tabela ' + group.caption" tabindex="0">
          <table [attr.data-testid]="'group-' + group.id">
            <caption>
              {{
                group.caption
              }}
            </caption>
            <thead>
              <tr>
                <th scope="col">Grupo</th>
                <th scope="col">Denúncias</th>
              </tr>
            </thead>
            <tbody>
              @for (row of group.rows; track row.key) {
                <tr>
                  <th scope="row">{{ row.label }}</th>
                  <td>{{ row.count }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    h2 {
      margin: 0 0 var(--canal-space-075);
      font: var(--mat-sys-title-medium);
    }
    .highlights {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(14rem, 100%), 1fr));
      gap: var(--canal-space-075);
      margin: 0 0 var(--canal-space-150);
    }
    .highlights > div {
      padding: var(--canal-space-075) var(--canal-space-100);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
      background: var(--mat-sys-surface-container-low);
    }
    dt {
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-medium);
    }
    dd {
      margin: var(--canal-space-025) 0 0;
      font: var(--mat-sys-title-large);
    }
    .sample {
      display: block;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
    .groups {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(20rem, 100%), 1fr));
      gap: var(--canal-space-100);
      align-items: start;
    }
    .table {
      position: relative;
      overflow-x: auto;
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
    }
    .table:focus-visible {
      outline: 2px solid var(--mat-sys-primary);
      outline-offset: 2px;
    }
    table {
      inline-size: 100%;
      border-collapse: collapse;
      font: var(--mat-sys-body-medium);
    }
    caption {
      text-align: start;
      padding: var(--canal-space-050) var(--canal-space-075);
      font: var(--mat-sys-title-small);
    }
    th,
    td {
      padding: var(--canal-space-050) var(--canal-space-075);
      border-block-start: 1px solid var(--canal-border);
      text-align: start;
    }
    thead th {
      font: var(--mat-sys-title-small);
      background: var(--mat-sys-surface-container);
    }
    tbody th {
      font-weight: 400;
    }
    td {
      white-space: nowrap;
    }
  `,
})
export class ReportingSummaryView {
  readonly summary = input.required<ReportingSummary>();

  protected readonly count = countText;
  protected readonly duration = durationText;
  protected readonly sample = sampleText;

  protected readonly title = computed(() => {
    const { from, to } = this.summary().period;
    return `Indicadores de ${day(from)} a ${day(to)}`;
  });

  protected readonly groups = computed<readonly Group[]>(() => {
    const s = this.summary();
    return [
      {
        id: 'status',
        caption: 'Por status',
        rows: s.byStatus.map((g) => ({
          key: g.status,
          label: statusLabel(g.status),
          count: countText(g.count),
        })),
      },
      {
        id: 'category',
        caption: 'Por categoria',
        rows: s.byCategory.map((g) => ({
          key: g.category.id,
          label: g.category.active ? g.category.name : `${g.category.name} (desativada)`,
          count: countText(g.count),
        })),
      },
      {
        id: 'reporter-type',
        caption: 'Por tipo de denunciante',
        rows: s.byReporterType.map((g) => ({
          key: g.reporterType,
          label: reporterTypeLabel(g.reporterType),
          count: countText(g.count),
        })),
      },
      {
        id: 'outcome',
        caption: 'Por desfecho',
        rows: s.byOutcome.map((g) => ({
          key: g.outcome,
          label: outcomeLabel(g.outcome),
          count: countText(g.count),
        })),
      },
    ];
  });
}
