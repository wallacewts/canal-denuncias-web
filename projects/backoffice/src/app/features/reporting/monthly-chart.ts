import { Component, computed, input } from '@angular/core';
import type { MonthlyItem } from './reporting.types';
import { countText, monthLabel, monthLongLabel } from './reporting-values';

/** Geometria do gráfico, em unidades do `viewBox` (o SVG escala com a largura da região). */
const BAR = 18;
const GAP = 4;
const GROUP = 2 * BAR + GAP + 16;
const LEFT = 8;
const TOP = 20;
const PLOT = 160;
const BOTTOM = 28;
const BASELINE = TOP + PLOT;

interface Bar {
  readonly series: 'received' | 'closed';
  readonly x: number;
  readonly labelX: number;
  /** `null` quando o valor não é um número (suprimido ou inesperado): sem barra inventada. */
  readonly y: number | null;
  readonly height: number;
  readonly label: string;
  readonly labelY: number;
}

interface Group {
  readonly month: string;
  readonly short: string;
  readonly centerX: number;
  readonly bars: readonly Bar[];
}

const numeric = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;

/**
 * Série mensal em barras agrupadas (feature 017, BRPT-03; research R6). SVG do próprio template, sem biblioteca: só
 * atributos geométricos e classes com tokens, nenhum `style` inline (CSP estrita com Trusted Types). Mês suprimido
 * (`"<3"`) não tem barra; o gráfico mostra "<3" e a tabela ao lado traz os mesmos números por extenso.
 */
@Component({
  selector: 'app-monthly-chart',
  template: `
    <ul class="legend" aria-hidden="true">
      <li><span class="swatch received"></span>Recebidas</li>
      <li><span class="swatch closed"></span>Encerradas</li>
      <li>&lt;3 = menos de 3 denúncias</li>
    </ul>
    <div class="chart" role="region" aria-label="Gráfico da série mensal" tabindex="0">
      <svg
        role="img"
        [attr.viewBox]="viewBox()"
        aria-labelledby="monthly-chart-title monthly-chart-desc"
        data-testid="monthly-chart"
      >
        <title id="monthly-chart-title">Recebidas e encerradas por mês</title>
        <desc id="monthly-chart-desc">{{ description() }}</desc>
        <line
          class="axis"
          [attr.x1]="left"
          [attr.x2]="width() - left"
          [attr.y1]="baseline"
          [attr.y2]="baseline"
        />
        @for (group of groups(); track group.month) {
          <g [attr.data-month]="group.month">
            @for (bar of group.bars; track bar.series) {
              @if (bar.y !== null) {
                <rect
                  [attr.class]="'bar ' + bar.series"
                  [attr.x]="bar.x"
                  [attr.y]="bar.y"
                  [attr.width]="barWidth"
                  [attr.height]="bar.height"
                />
              }
              <text
                class="value"
                [attr.data-series]="bar.series"
                [attr.x]="bar.labelX"
                [attr.y]="bar.labelY"
                text-anchor="middle"
              >
                {{ bar.label }}
              </text>
            }
            <text class="month" [attr.x]="group.centerX" [attr.y]="monthY" text-anchor="middle">
              {{ group.short }}
            </text>
          </g>
        }
      </svg>
    </div>

    <div class="table" role="region" aria-label="Tabela da série mensal" tabindex="0">
      <table data-testid="monthly-table">
        <caption>
          Recebidas e encerradas por mês (números)
        </caption>
        <thead>
          <tr>
            <th scope="col">Mês</th>
            <th scope="col">Recebidas</th>
            <th scope="col">Encerradas</th>
          </tr>
        </thead>
        <tbody>
          @for (item of items(); track item.month) {
            <tr [attr.data-month]="item.month">
              <th scope="row">{{ long(item.month) }}</th>
              <td data-series="received">{{ count(item.received) }}</td>
              <td data-series="closed">{{ count(item.closed) }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .legend {
      list-style: none;
      margin: 0 0 var(--canal-space-075);
      padding: 0;
      display: flex;
      flex-wrap: wrap;
      gap: var(--canal-space-050) var(--canal-space-150);
      font: var(--mat-sys-body-medium);
    }
    .legend li {
      display: flex;
      align-items: center;
      gap: var(--canal-space-050);
    }
    .swatch {
      display: inline-block;
      inline-size: var(--canal-space-100);
      block-size: var(--canal-space-100);
      border-radius: var(--mat-sys-corner-extra-small);
    }
    .swatch.received,
    .bar.received {
      background: var(--mat-sys-primary);
      fill: var(--mat-sys-primary);
    }
    .swatch.closed,
    .bar.closed {
      background: var(--mat-sys-tertiary);
      fill: var(--mat-sys-tertiary);
    }
    .chart,
    .table {
      position: relative;
      overflow-x: auto;
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
      margin-block-end: var(--canal-space-100);
    }
    .chart:focus-visible,
    .table:focus-visible {
      outline: 2px solid var(--mat-sys-primary);
      outline-offset: 2px;
    }
    .chart {
      padding: var(--canal-space-075);
    }
    svg {
      display: block;
      inline-size: 100%;
      min-inline-size: 36rem;
      block-size: auto;
    }
    .axis {
      stroke: var(--canal-border);
    }
    text {
      fill: var(--mat-sys-on-surface);
      font: var(--mat-sys-label-small);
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
      white-space: nowrap;
    }
    thead th {
      font: var(--mat-sys-title-small);
      background: var(--mat-sys-surface-container);
    }
    tbody th {
      font-weight: 400;
    }
  `,
})
export class MonthlyChart {
  readonly items = input.required<readonly MonthlyItem[]>();

  protected readonly left = LEFT;
  protected readonly baseline = BASELINE;
  protected readonly barWidth = BAR;
  protected readonly monthY = BASELINE + BOTTOM - 8;
  protected readonly count = countText;
  protected readonly long = monthLongLabel;

  protected readonly width = computed(() => LEFT * 2 + this.items().length * GROUP);
  protected readonly viewBox = computed(() => `0 0 ${this.width()} ${BASELINE + BOTTOM}`);

  protected readonly description = computed(() => {
    const items = this.items();
    if (items.length === 0) return 'Sem meses na série.';
    return `De ${monthLabel(items[0].month)} a ${monthLabel(items[items.length - 1].month)}. Os números estão na tabela a seguir.`;
  });

  /** Escala pelo maior valor numérico da série (mínimo 1); valores suprimidos ficam fora da escala. */
  protected readonly groups = computed<readonly Group[]>(() => {
    const items = this.items();
    const max = Math.max(
      1,
      ...items.flatMap((i) => [numeric(i.received), numeric(i.closed)]).filter((v) => v !== null),
    );
    return items.map((item, index) => {
      const start = LEFT + index * GROUP + 8;
      const bar = (series: Bar['series'], value: unknown, offset: number): Bar => {
        const n = numeric(value);
        const height = n === null ? 0 : (n / max) * PLOT;
        const x = start + offset;
        return {
          series,
          x,
          labelX: x + BAR / 2,
          y: n === null ? null : BASELINE - height,
          height,
          label: n === null ? (value === '<3' ? '<3' : '?') : n.toLocaleString('pt-BR'),
          labelY: BASELINE - height - 4,
        };
      };
      return {
        month: item.month,
        short: monthLabel(item.month),
        centerX: start + BAR + GAP / 2,
        bars: [bar('received', item.received, 0), bar('closed', item.closed, BAR + GAP)],
      };
    });
  });
}
