import { Component, ViewEncapsulation, input } from '@angular/core';

/**
 * Lista de dados (feature 018) num `dl` nativo: `<lib-data-list>` com `dt`/`dd` (ou `div` com `dt`/`dd`) projetados. O termo fica em
 * `title-small` (500), abaixo do título da seção (`title-medium`) na hierarquia. `stacked` empilha termo e valor;
 * `inline` põe os dois em colunas a partir de 600 px; `grid` distribui os pares (envolvidos num `div`) em colunas que
 * se ajustam à largura (tratativa compacta).
 */
@Component({
  selector: 'lib-data-list',
  encapsulation: ViewEncapsulation.None,
  template: `<dl
    class="canal-data-list"
    [class.canal-data-list--inline]="layout() === 'inline'"
    [class.canal-data-list--grid]="layout() === 'grid'"
  >
    <ng-content />
  </dl>`,
  styles: `
    lib-data-list {
      display: block;
    }
    .canal-data-list {
      margin: 0;
    }
    .canal-data-list dt {
      font: var(--mat-sys-title-small);
      color: var(--mat-sys-on-surface-variant);
    }
    .canal-data-list dd {
      margin: 0 0 var(--canal-space-075);
      overflow-wrap: anywhere;
    }
    .canal-data-list dd:last-child,
    .canal-data-list > div:last-child > dd {
      margin-block-end: 0;
    }
    @media (min-width: 600px) {
      .canal-data-list--inline {
        display: grid;
        grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
        gap: var(--canal-space-050) var(--canal-space-150);
        align-items: baseline;
      }
      .canal-data-list--inline dd {
        margin: 0;
      }
    }
    .canal-data-list--grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(12rem, 100%), 1fr));
      gap: var(--canal-space-075) var(--canal-space-150);
    }
    .canal-data-list--grid dd {
      margin: 0;
    }
  `,
})
export class DataList {
  readonly layout = input<'stacked' | 'inline' | 'grid'>('stacked');
}
