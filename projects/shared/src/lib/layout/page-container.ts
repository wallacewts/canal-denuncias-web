import { Component, ViewEncapsulation, input } from '@angular/core';

/** Larguras por tipo de página (tokens do tema, docs/design-system, "Espaço e layout"). */
export type PageWidth = 'reading' | 'narrow' | 'first-access' | 'admin' | 'full';

/**
 * Contêiner de página (feature 018): a única forma de dar largura a uma página. `reading` (72ch) é a coluna do portal e
 * das telas de leitura da equipe; `narrow` (28rem) e `first-access` (36rem), as telas de entrada do backoffice; `admin`
 * (90rem), a moldura das telas da equipe; `full`, sem limite. Centralizado por padrão; `align="start"` encosta no início
 * (telas de leitura dentro da moldura administrativa).
 */
@Component({
  selector: 'lib-page',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'canal-page',
    '[class.canal-page--reading]': "width() === 'reading'",
    '[class.canal-page--narrow]': "width() === 'narrow'",
    '[class.canal-page--first-access]': "width() === 'first-access'",
    '[class.canal-page--admin]': "width() === 'admin'",
    '[class.canal-page--start]': "align() === 'start'",
  },
  template: `<ng-content />`,
  styles: `
    .canal-page {
      display: block;
      box-sizing: border-box;
      inline-size: 100%;
      margin-inline: auto;
    }
    .canal-page--reading {
      max-inline-size: var(--canal-content-max-width);
    }
    .canal-page--narrow {
      max-inline-size: var(--canal-width-form-narrow);
    }
    .canal-page--first-access {
      max-inline-size: var(--canal-width-first-access);
    }
    .canal-page--admin {
      max-inline-size: var(--canal-width-admin);
    }
    .canal-page--start {
      margin-inline: 0;
    }
  `,
})
export class PageContainer {
  readonly width = input<PageWidth>('reading');
  readonly align = input<'center' | 'start'>('center');
}
