import { Component, ViewEncapsulation } from '@angular/core';

/**
 * Barra de ações de formulário (feature 018, D4): botões lado a lado com quebra de linha e largura automática; abaixo de
 * 600 px (`breakpoint-narrow`) cada botão ocupa a largura disponível. Uma ação principal (`mat-flat-button`) por barra.
 */
@Component({
  selector: 'lib-form-actions',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'canal-form-actions' },
  template: `<ng-content />`,
  styles: `
    .canal-form-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-075) var(--canal-space-100);
      margin-block-start: var(--canal-space-150);
    }
    @media (max-width: 599.98px) {
      .canal-form-actions > * {
        flex: 1 1 auto;
      }
    }
  `,
})
export class FormActions {}
