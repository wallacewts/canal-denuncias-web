import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { PageHeader } from '@canal/shared';
import { FormActions, PageSection } from '@canal/shared/layout';

/**
 * Página inicial (PINF-01): o que é o canal, o que pode ser relatado, quem pode relatar e como o anonimato é
 * protegido. Não depende da API.
 */
@Component({
  selector: 'app-home-page',
  imports: [MatButtonModule, RouterLink, PageHeader, FormActions, PageSection],
  template: `
    <lib-page-header
      title="Canal de Denúncias"
      subtitle="Relate vazamentos de dados e falhas de segurança de forma segura e anônima."
    />
    <lib-form-actions class="hero">
      <a mat-flat-button routerLink="/nova-denuncia">Fazer uma denúncia</a>
      <a mat-stroked-button routerLink="/consultar">Consultar uma denúncia</a>
    </lib-form-actions>

    <lib-section heading="O que você pode relatar">
      <ul>
        <li>
          <strong>Vazamento de dados:</strong> dados da empresa, de clientes ou de colaboradores
          expostos ou acessados indevidamente.
        </li>
        <li>
          <strong>Prática inadequada de segurança:</strong> senhas compartilhadas, acessos sem
          necessidade, dados enviados sem proteção.
        </li>
        <li>
          <strong>Atividade suspeita:</strong> comportamento ou acesso fora do padrão que pode
          indicar um incidente.
        </li>
      </ul>
    </lib-section>

    <lib-section heading="Quem pode relatar">
      <ul>
        <li><strong>Colaboradores</strong> da empresa.</li>
        <li><strong>Parceiros:</strong> empresas e prestadores ligados ao negócio.</li>
        <li><strong>Terceiros:</strong> qualquer pessoa que tenha visto algo suspeito.</li>
      </ul>
    </lib-section>

    <lib-section heading="Como protegemos você">
      <ul>
        <li>
          <strong>Sem cadastro:</strong> você recebe um protocolo e uma chave para acompanhar a
          denúncia.
        </li>
        <li><strong>Sem registro de IP:</strong> o canal não guarda de onde você acessou.</li>
        <li>
          <strong>Relato cifrado:</strong> o que você escreve é cifrado antes de ser guardado.
        </li>
        <li>
          <strong>Identidade opcional e lacrada:</strong> se quiser se identificar, sua identidade
          fica protegida e só é revelada com justificativa e aprovação de outra pessoa.
        </li>
      </ul>
      <p class="tip">
        Para mais anonimato, use um dispositivo e uma rede pessoais, e não os da empresa.
      </p>
    </lib-section>
  `,
  styles: `
    /* As ações da página inicial vêm logo abaixo do título, com o espaço de seção depois delas. */
    .hero {
      margin-block: 0 var(--canal-space-200);
    }
    ul {
      margin: 0;
      padding-inline-start: var(--canal-space-125);
      display: flex;
      flex-direction: column;
      gap: var(--canal-space-025);
    }
    .tip {
      margin-block-start: var(--canal-space-075);
    }
  `,
})
export class HomePage {}
