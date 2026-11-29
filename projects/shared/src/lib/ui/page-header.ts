import { Component, type ElementRef, input, viewChild } from '@angular/core';

/**
 * Título da página (h1). `focus()` move o foco para o título, por exemplo quando o wizard troca de etapa, para o leitor
 * de tela anunciar onde a pessoa está. O título fica fora da ordem de tabulação (tabindex="-1"). A ação principal da
 * página (exportar, cadastrar, sair) vai em `[pageActions]`: à direita do título em telas largas, abaixo dele quando não
 * couber (feature 018).
 */
@Component({
  selector: 'lib-page-header',
  template: `
    <header class="page-header">
      <div class="text">
        <h1 #heading tabindex="-1">{{ title() }}</h1>
        @if (subtitle()) {
          <p class="subtitle">{{ subtitle() }}</p>
        }
      </div>
      <div class="actions">
        <ng-content select="[pageActions]" />
      </div>
    </header>
  `,
  styles: `
    .page-header {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      justify-content: space-between;
      gap: var(--canal-space-075) var(--canal-space-150);
      margin-block-end: var(--canal-space-150);
    }
    .text {
      flex: 1 1 20rem;
      min-inline-size: 0;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--canal-space-075) var(--canal-space-100);
    }
    .actions:empty {
      display: none;
    }
    h1 {
      margin: 0;
      font: var(--mat-sys-headline-small);
      overflow-wrap: anywhere;
    }
    .subtitle {
      margin: var(--canal-space-025) 0 0;
      color: var(--mat-sys-on-surface-variant);
    }
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
  private readonly heading = viewChild.required<ElementRef<HTMLHeadingElement>>('heading');

  focus(): void {
    this.heading().nativeElement.focus();
  }
}
