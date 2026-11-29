import { Component, ViewEncapsulation, input } from '@angular/core';

/**
 * Aviso fixo (feature 018): bloco com borda `--canal-border`, raio `corner-small` e fundo `surface-container`
 * (`neutral`) ou o par de atenção do canal (`warning`), na largura de leitura. Os avisos do canal são texto fixo da
 * tela; anúncios e erros usam `role` próprio.
 */
@Component({
  selector: 'lib-notice',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'canal-notice',
    '[class.canal-notice--warning]': "tone() === 'warning'",
  },
  template: `<ng-content />`,
  styles: `
    .canal-notice {
      display: block;
      box-sizing: border-box;
      max-inline-size: var(--canal-width-reading);
      margin-block: 0 var(--canal-space-100);
      padding: var(--canal-space-075) var(--canal-space-100);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
      background: var(--mat-sys-surface-container);
      color: var(--mat-sys-on-surface);
    }
    .canal-notice--warning {
      background: var(--canal-warning-container);
      color: var(--canal-on-warning-container);
    }
    .canal-notice > :first-child {
      margin-block-start: 0;
    }
    .canal-notice > :last-child {
      margin-block-end: 0;
    }
  `,
})
export class Notice {
  readonly tone = input<'neutral' | 'warning'>('neutral');
}
