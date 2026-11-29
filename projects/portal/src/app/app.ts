import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterOutlet } from '@angular/router';
import { PageContainer } from '@canal/shared/layout';

@Component({
  selector: 'app-root',
  imports: [MatButtonModule, MatToolbarModule, PageContainer, RouterLink, RouterOutlet],
  template: `
    <!-- Layout do portal (feature 018): barra do topo, conteúdo e rodapé na mesma coluna centralizada de 72ch. -->
    <mat-toolbar class="toolbar">
      <lib-page class="bar">
        <a class="brand" routerLink="/">Canal de Denúncias</a>
        <nav aria-label="Principal" class="nav">
          <a mat-button routerLink="/nova-denuncia">Nova denúncia</a>
          <a mat-button routerLink="/consultar">Consultar</a>
          <a mat-button routerLink="/ajuda">Ajuda</a>
        </nav>
      </lib-page>
    </mat-toolbar>
    <main class="content">
      <lib-page>
        <router-outlet />
      </lib-page>
    </main>
    <footer class="footer">
      <lib-page class="footer-row">
        <a routerLink="/privacidade">Aviso de privacidade</a>
        <span>Este canal não usa cookies de rastreamento nem registra o seu IP.</span>
      </lib-page>
    </footer>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100dvh;
    }
    /* Em telas estreitas (320 px, zoom de 200%) a barra quebra linha em vez de rolar na horizontal. */
    .toolbar {
      flex-wrap: wrap;
      height: auto;
      min-height: var(--mat-toolbar-standard-height, 64px);
      white-space: normal;
      row-gap: var(--canal-space-025);
      padding-block: var(--canal-space-050);
    }
    /* A largura em ch depende da fonte do próprio contêiner: a coluna usa a fonte do texto, como o conteúdo. */
    .bar {
      font: var(--mat-sys-body-large);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--canal-space-025) var(--canal-space-100);
    }
    .brand {
      color: inherit;
      text-decoration: none;
      font: var(--mat-sys-title-large);
      font-weight: 500;
    }
    /* O texto dos botões da navegação fica alinhado à coluna (o botão tem padding próprio). */
    .nav {
      display: flex;
      flex-wrap: wrap;
      margin-inline-end: calc(-1 * var(--canal-space-075));
    }
    .content {
      flex: 1;
      padding: var(--canal-space-150) max(var(--canal-gutter-inline), env(safe-area-inset-left));
    }
    .footer {
      padding: var(--canal-space-100) max(var(--canal-gutter-inline), env(safe-area-inset-left));
    }
    .footer-row {
      font: var(--mat-sys-body-large);
      display: flex;
      flex-wrap: wrap;
      gap: var(--canal-space-050) var(--canal-space-150);
    }
    .footer-row > * {
      font: var(--mat-sys-body-medium);
    }
  `,
})
export class App {}
