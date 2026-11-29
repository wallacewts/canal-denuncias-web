import { CdkAccordionModule } from '@angular/cdk/accordion';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHeader } from '@canal/shared';
import { type AnswerPart, HELP_FAQ } from './help.content';

/**
 * Ajuda e perguntas frequentes (PINF-03, feature 009). Acordeão do CDK com botões nativos: cada pergunta é um `h2` com
 * um botão (`aria-expanded`, `aria-controls`; Enter e Espaço do próprio botão), a resposta é uma região ligada a ele,
 * todas começam fechadas e várias podem ficar abertas. O `MatExpansionModule` foi evitado porque o `FocusKeyManager`
 * dele ia para o bundle inicial (+7 kB, research R4). O texto vem de `help.content.ts`, só interpolado.
 */
@Component({
  selector: 'app-help-page',
  imports: [CdkAccordionModule, RouterLink, PageHeader],
  template: `
    <lib-page-header
      title="Ajuda"
      subtitle="Respostas para as dúvidas mais comuns sobre o canal."
    />
    <div cdkAccordion multi class="faq">
      @for (item of faq; track item.id) {
        <div cdkAccordionItem #panel="cdkAccordionItem" class="item">
          <h2 class="question">
            <button
              type="button"
              class="header"
              [id]="'pergunta-' + item.id"
              [attr.aria-expanded]="panel.expanded"
              [attr.aria-controls]="'resposta-' + item.id"
              (click)="panel.toggle()"
            >
              <span class="text">{{ item.question }}</span>
              <span class="indicator" [class.open]="panel.expanded" aria-hidden="true"></span>
            </button>
          </h2>
          <div
            class="answer"
            role="region"
            [id]="'resposta-' + item.id"
            [attr.aria-labelledby]="'pergunta-' + item.id"
            [hidden]="!panel.expanded"
          >
            @for (paragraph of item.answer; track $index) {
              <p>
                @for (part of paragraph; track $index) {
                  @if (isLink(part)) {
                    <a [routerLink]="part.link">{{ part.text }}</a>
                  } @else {
                    {{ part }}
                  }
                }
              </p>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    .faq {
      max-width: var(--canal-width-reading);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
    }
    .item + .item {
      border-top: 1px solid var(--canal-border);
    }
    .question {
      margin: 0;
      font: var(--mat-sys-title-small);
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--canal-space-100);
      width: 100%;
      padding: var(--canal-space-100) var(--canal-space-125);
      border: 0;
      background: transparent;
      color: var(--mat-sys-on-surface);
      font: inherit;
      text-align: start;
      cursor: pointer;
    }
    .header:hover {
      background: var(--mat-sys-surface-container);
    }
    .indicator {
      flex: none;
      width: 0.5rem;
      height: 0.5rem;
      border-right: 2px solid currentColor;
      border-bottom: 2px solid currentColor;
      transform: rotate(45deg);
    }
    .indicator.open {
      transform: rotate(-135deg);
    }
    .answer {
      padding: 0 var(--canal-space-125) var(--canal-space-100);
    }
    p {
      margin: 0 0 var(--canal-space-075);
    }
    p:last-child {
      margin-block-end: 0;
    }
  `,
})
export class HelpPage {
  protected readonly faq = HELP_FAQ;

  protected isLink(part: AnswerPart): part is Exclude<AnswerPart, string> {
    return typeof part !== 'string';
  }
}
