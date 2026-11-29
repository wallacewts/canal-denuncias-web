import { Component, ElementRef, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { PortalDatePipe } from '@canal/shared';
import {
  PRIVACY_NOTICE,
  type PrivacyNoticeData,
  type TextPart,
  resolvePart,
} from './privacy-notice.content';

/**
 * Aviso de privacidade (PINF-02, feature 009), usado pela página /privacidade e pelo diálogo da revisão. O texto vem de
 * `privacy-notice.content.ts` e é só interpolado (nunca HTML: CSP com Trusted Types). O índice usa botões que rolam até
 * o título da seção e põem o foco nele, sem mudar a URL.
 */
@Component({
  selector: 'app-privacy-notice-content',
  imports: [MatButtonModule, PortalDatePipe],
  template: `
    <p class="version" data-testid="notice-version">
      Versão {{ data().version }} · atualizada em {{ data().date | portalDate }}
    </p>
    @if (data().status === 'for-dpo-review') {
      <p class="review-banner" role="note" data-testid="notice-review-banner">
        <strong>Versão para validação do DPO.</strong> Este texto ainda pode mudar.
      </p>
    }
    <p class="intro">
      @for (part of intro(); track $index) {
        @if (part.placeholder) {
          <span class="placeholder" data-testid="placeholder">{{ part.text }}</span>
        } @else {
          {{ part.text }}
        }
      }
    </p>
    @if (showToc()) {
      <nav aria-label="Seções do aviso" class="toc">
        <ul>
          @for (section of sections(); track section.id) {
            <li>
              <button mat-button type="button" (click)="goTo(section.id)">
                {{ section.title }}
              </button>
            </li>
          }
        </ul>
      </nav>
    }
    @for (section of sections(); track section.id) {
      <section [attr.aria-labelledby]="section.id">
        <h2 [id]="section.id" tabindex="-1">{{ section.title }}</h2>
        @for (block of section.blocks; track $index) {
          @if (block.kind === 'paragraph') {
            <p>
              @for (part of block.parts; track $index) {
                <span
                  [class.placeholder]="part.placeholder"
                  [attr.data-testid]="part.placeholder ? 'placeholder' : null"
                  >{{ part.text }}</span
                >
              }
            </p>
          } @else {
            <ul>
              @for (item of block.items; track $index) {
                <li>
                  @for (part of item; track $index) {
                    <span
                      [class.placeholder]="part.placeholder"
                      [attr.data-testid]="part.placeholder ? 'placeholder' : null"
                      >{{ part.text }}</span
                    >
                  }
                </li>
              }
            </ul>
          }
        }
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
      max-width: var(--canal-width-reading);
    }
    p {
      margin: 0 0 var(--canal-space-075);
    }
    .version {
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
    .review-banner {
      padding: var(--canal-space-075) var(--canal-space-100);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
      background: var(--canal-warning-container);
      color: var(--canal-on-warning-container);
    }
    .placeholder {
      padding: 0 var(--canal-space-025);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
      background: var(--canal-warning-container);
      color: var(--canal-on-warning-container);
      overflow-wrap: anywhere;
    }
    .toc ul {
      display: flex;
      flex-wrap: wrap;
      gap: var(--canal-space-025) var(--canal-space-050);
      margin: 0 0 var(--canal-space-100);
      padding: 0;
      list-style: none;
    }
    .toc button {
      white-space: normal;
      height: auto;
      text-align: start;
    }
    h2 {
      font: var(--mat-sys-title-medium);
      margin: var(--canal-space-150) 0 var(--canal-space-050);
    }
    section > ul {
      margin: 0 0 var(--canal-space-075);
      padding-inline-start: var(--canal-space-125);
      display: flex;
      flex-direction: column;
      gap: var(--canal-space-025);
    }
  `,
})
export class PrivacyNoticeContent {
  /** Índice das seções: só na página (no diálogo, o conteúdo rola sozinho). */
  readonly showToc = input(false);
  readonly data = input<PrivacyNoticeData>(PRIVACY_NOTICE);

  protected readonly intro = computed(() => this.resolveAll(this.data().intro));
  protected readonly sections = computed(() =>
    this.data().sections.map((section) => ({
      id: section.id,
      title: section.title,
      blocks: section.blocks.map((block) =>
        block.kind === 'paragraph'
          ? { kind: 'paragraph' as const, parts: this.resolveAll(block.parts) }
          : { kind: 'list' as const, items: block.items.map((item) => this.resolveAll(item)) },
      ),
    })),
  );

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected goTo(id: string): void {
    const heading = this.host.nativeElement.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
    heading?.scrollIntoView({ block: 'start' });
    heading?.focus();
  }

  private resolveAll(parts: readonly TextPart[]) {
    return parts.map((part) => resolvePart(part, this.data()));
  }
}
