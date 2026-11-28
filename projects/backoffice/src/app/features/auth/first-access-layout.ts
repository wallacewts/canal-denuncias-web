import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { EnrollmentState } from './enrollment-state';

/** Componente-pai do primeiro acesso: fornece o estado de tela compartilhado pelas etapas (R5, R7). */
@Component({
  selector: 'app-first-access-layout',
  imports: [RouterOutlet],
  providers: [EnrollmentState],
  template: `<main class="page"><router-outlet /></main>`,
  styles: `
    .page {
      max-width: 36rem;
      margin: var(--canal-space-200) auto;
      padding-inline: max(var(--canal-gutter-inline), env(safe-area-inset-left));
    }
  `,
})
export class FirstAccessLayout {}
