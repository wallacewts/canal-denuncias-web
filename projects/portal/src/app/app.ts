import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [MatButtonModule, MatToolbarModule, RouterLink, RouterOutlet],
  template: `
    <mat-toolbar class="toolbar">
      <a class="brand" routerLink="/">Canal de Denúncias</a>
      <span class="spacer"></span>
      <nav aria-label="Principal" class="nav">
        <a mat-button routerLink="/nova-denuncia">Nova denúncia</a>
        <a mat-button routerLink="/consultar">Consultar</a>
        <a mat-button routerLink="/ajuda">Ajuda</a>
      </nav>
    </mat-toolbar>
    <main class="content">
      <router-outlet />
    </main>
    <footer class="footer">
      <a routerLink="/privacidade">Aviso de privacidade</a>
      <span>Este canal não usa cookies de rastreamento nem registra o seu IP.</span>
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
    .brand {
      color: inherit;
      text-decoration: none;
      font-weight: 500;
    }
    .spacer {
      flex: 1;
    }
    .nav {
      display: flex;
      flex-wrap: wrap;
    }
    .content {
      flex: 1;
      padding: var(--canal-space-150) max(var(--canal-gutter-inline), env(safe-area-inset-left));
    }
    .footer {
      display: flex;
      flex-wrap: wrap;
      gap: var(--canal-space-050) var(--canal-space-150);
      padding: var(--canal-space-100) max(var(--canal-gutter-inline), env(safe-area-inset-left));
      font: var(--mat-sys-body-medium);
    }
  `,
})
export class App {}
