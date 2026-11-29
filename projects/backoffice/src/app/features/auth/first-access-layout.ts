import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PageContainer } from '@canal/shared/layout';
import { EnrollmentState } from './enrollment-state';

/** Componente-pai do primeiro acesso: fornece o estado de tela compartilhado pelas etapas (R5, R7). */
@Component({
  selector: 'app-first-access-layout',
  imports: [PageContainer, RouterOutlet],
  providers: [EnrollmentState],
  template: `<main class="page">
    <lib-page width="first-access"><router-outlet /></lib-page>
  </main>`,
  styles: `
    .page {
      display: block;
      padding: var(--canal-space-200) max(var(--canal-gutter-inline), env(safe-area-inset-left));
    }
  `,
})
export class FirstAccessLayout {}
