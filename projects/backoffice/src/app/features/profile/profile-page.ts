import { Component, inject, signal, viewChild } from '@angular/core';
import { PageHeader, StaffDateTimePipe } from '@canal/shared';
import { PasswordChangeForm } from '../auth/password-change-form';
import { StaffSession } from '../auth/staff-session';
import { roleLabels } from '../users/roles';
import { OwnSessionsSection } from './own-sessions-section';
import { PageContainer } from '@canal/shared/layout';

/**
 * Meu perfil (BPRF-01, BPRF-02 e, na feature 010, BPRF-03: sessões abertas). Os dados vêm do `StaffSession` (carregados do `/me` ao entrar, só em memória). A troca
 * de senha reaproveita o formulário do primeiro acesso; depois do sucesso a API renova a sessão (cookie novo) e encerra
 * as outras sessões da pessoa.
 */
@Component({
  selector: 'app-profile-page',
  imports: [OwnSessionsSection, PageHeader, PasswordChangeForm, StaffDateTimePipe, PageContainer],
  template: `
    <lib-page width="reading" align="start">
      <lib-page-header
        title="Meu perfil"
        subtitle="Seus dados de acesso, as sessões abertas e a troca de senha."
      />
      @if (session.user(); as user) {
        <!--
          Seções sem aria-labelledby, de propósito: com campo de senha na tela, o Firefox derruba a página ao calcular o
          nome acessível de seções rotuladas (docs/validacoes/acompanhamento.md). Os h2 dão a estrutura de títulos.
        -->
        <section>
          <h2>Seus dados</h2>
          <dl data-testid="profile-data">
            <dt>Nome</dt>
            <dd>{{ user.name }}</dd>
            <dt>E-mail</dt>
            <dd>{{ user.email }}</dd>
            <dt>Perfis</dt>
            <dd>{{ roles(user.roles) }}</dd>
            <dt>Segundo fator ativado em</dt>
            <dd>{{ user.mfaEnabledAt ? (user.mfaEnabledAt | staffDateTime) : 'Não ativado' }}</dd>
          </dl>
        </section>
      }
      <app-own-sessions-section />
      <section>
        <h2>Trocar senha</h2>
        <p role="status" class="notice">
          @if (changed()) {
            <span data-testid="password-changed">
              Senha trocada. Sua sessão foi renovada e as outras sessões abertas foram encerradas.
            </span>
          }
        </p>
        <app-password-change-form (started)="changed.set(false)" (changed)="passwordChanged()" />
      </section>
    </lib-page>
  `,
  styles: `
    dl {
      display: grid;
      grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
      gap: var(--canal-space-050) var(--canal-space-150);
      margin: 0 0 var(--canal-space-200);
    }
    dt {
      font-weight: 500;
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
    @media (max-width: 599.98px) {
      dl {
        grid-template-columns: minmax(0, 1fr);
      }
      dd {
        margin-bottom: var(--canal-space-050);
      }
    }
    .notice:empty {
      margin: 0;
    }
  `,
})
export class ProfilePage {
  protected readonly session = inject(StaffSession);
  protected readonly changed = signal(false);

  private readonly sessions = viewChild.required(OwnSessionsSection);

  /** A troca de senha encerra as outras sessões na API: a lista é lida de novo (BPRF-03). */
  protected passwordChanged(): void {
    this.changed.set(true);
    this.sessions().load();
  }

  protected roles(roles: readonly string[]): string {
    return roleLabels(roles);
  }
}
