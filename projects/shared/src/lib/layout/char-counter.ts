import { Component, computed, input } from '@angular/core';

const pt = (value: number): string => value.toLocaleString('pt-BR');

/**
 * Contador de caracteres (feature 018, D6): visível no formato "123 / 5.000" (com "(mínimo N)" quando houver) e, para
 * leitor de tela, "123 de 5.000 caracteres". Vai no `mat-hint` do campo; o limite continua no validador (nunca
 * `maxlength`, que corta em silêncio).
 */
@Component({
  selector: 'lib-char-counter',
  template: `<span aria-hidden="true">{{ visible() }}</span
    ><span class="canal-visually-hidden">{{ spoken() }}</span>`,
  styles: `
    :host {
      position: relative;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class CharCounter {
  readonly length = input.required<number>();
  readonly max = input.required<number>();
  readonly min = input<number>();
  private readonly minText = computed(() => {
    const min = this.min();
    return min === undefined ? '' : ` (mínimo ${pt(min)})`;
  });
  protected readonly visible = computed(
    () => `${pt(this.length())} / ${pt(this.max())}${this.minText()}`,
  );
  protected readonly spoken = computed(
    () => `${pt(this.length())} de ${pt(this.max())} caracteres${this.minText()}`,
  );
}
