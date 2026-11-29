import { Component, ViewEncapsulation, computed, input } from '@angular/core';

let nextId = 0;

/**
 * Seção de página (feature 018): `section` com `h2` (`title-medium`) ligado por `aria-labelledby`, ações opcionais à
 * direita do título (`[sectionActions]`, quebram linha) e o mesmo espaço entre seções em todas as telas.
 */
@Component({
  selector: 'lib-section',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'canal-section' },
  template: `
    <section [attr.aria-labelledby]="id()">
      <div class="canal-section__head">
        <h2 class="canal-section__title" [id]="id()">{{ heading() }}</h2>
        <ng-content select="[sectionActions]" />
      </div>
      <ng-content />
    </section>
  `,
  styles: `
    .canal-section {
      display: block;
      margin-block-end: var(--canal-space-150);
    }
    .canal-section:last-child {
      margin-block-end: 0;
    }
    .canal-section__head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--canal-space-050) var(--canal-space-100);
      margin-block-end: var(--canal-space-075);
    }
    .canal-section__title {
      margin: 0;
      font: var(--mat-sys-title-medium);
      overflow-wrap: anywhere;
    }
    .canal-section__head + * {
      margin-block-start: 0;
    }
    .canal-section > section > :last-child {
      margin-block-end: 0;
    }
  `,
})
export class PageSection {
  readonly heading = input.required<string>();
  readonly headingId = input<string>();
  private readonly generated = `canal-section-${nextId++}`;
  protected readonly id = computed(() => this.headingId() ?? this.generated);
}
