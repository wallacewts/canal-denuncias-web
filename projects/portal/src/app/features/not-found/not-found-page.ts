import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { PageHeader } from '@canal/shared';
import { FormActions } from '@canal/shared/layout';

/**
 * Página não encontrada (PINF-04, feature 009), na rota curinga. Texto fixo: o componente não lê o endereço (nem
 * `Router`, `Location` ou `ActivatedRoute`), porque a pessoa pode ter colado protocolo ou chave na barra de endereço.
 */
@Component({
  selector: 'app-not-found-page',
  imports: [MatButtonModule, RouterLink, PageHeader, FormActions],
  template: `
    <lib-page-header title="Página não encontrada" />
    <p class="text">
      O endereço que você abriu não existe no canal. Confira se ele foi digitado certo ou use um dos
      caminhos abaixo.
    </p>
    <lib-form-actions>
      <a mat-flat-button routerLink="/">Ir para o início</a>
      <a mat-stroked-button routerLink="/nova-denuncia">Fazer uma denúncia</a>
      <a mat-stroked-button routerLink="/consultar">Consultar uma denúncia</a>
    </lib-form-actions>
  `,
  styles: `
    .text {
      margin: 0;
      max-width: var(--canal-width-reading);
    }
  `,
})
export class NotFoundPage {}
