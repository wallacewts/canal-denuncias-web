import { Component, input } from '@angular/core';

export const STATUS_TONES = ['neutral', 'info', 'success', 'warning', 'danger'] as const;
export type StatusTone = (typeof STATUS_TONES)[number];

/**
 * Indicador de status: o significado está sempre no texto; a cor só reforça (WCAG 1.4.1). Cada tom é um par fundo + texto
 * com pelo menos 4,5:1 e fundos distinguíveis entre si nos quatro temas (docs/design-system, feature 006): sucesso na
 * terciária verde, atenção no par amarelo do canal.
 */
@Component({
  selector: 'lib-status-chip',
  host: { '[class]': '"tone-" + tone()' },
  template: `{{ label() }}`,
  styles: `
    :host {
      display: inline-block;
      padding: var(--canal-space-0125) var(--canal-space-0625);
      border-radius: var(--mat-sys-corner-full);
      font: var(--mat-sys-label-large);
      border: 1px solid currentColor;
    }
    :host(.tone-neutral) {
      background: var(--mat-sys-surface-container-high);
      color: var(--mat-sys-on-surface);
    }
    :host(.tone-info) {
      background: var(--mat-sys-primary-container);
      color: var(--mat-sys-on-primary-container);
    }
    :host(.tone-success) {
      background: var(--mat-sys-tertiary-container);
      color: var(--mat-sys-on-tertiary-container);
    }
    :host(.tone-warning) {
      background: var(--canal-warning-container);
      color: var(--canal-on-warning-container);
    }
    :host(.tone-danger) {
      background: var(--mat-sys-error-container);
      color: var(--mat-sys-on-error-container);
    }
  `,
})
export class StatusChip {
  readonly label = input.required<string>();
  readonly tone = input<StatusTone>('neutral');
}
