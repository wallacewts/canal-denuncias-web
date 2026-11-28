import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ConfirmDialog, LoadingState, StaffDateTimePipe } from '@canal/shared';
import { StaffSession } from '../auth/staff-session';
import { SessionsApi } from './sessions.api';
import type { OwnSession } from './sessions.types';

/**
 * Sessões abertas da própria pessoa (BPRF-03). Encerrar outra sessão pede confirmação e usa o id público da API (que
 * não aparece na tela). Encerrar a atual é o mesmo que "Sair" (BAUTH-07), pelo `StaffSession.signOut`: o encerramento
 * por id não apaga o cookie. O navegador aparece como o texto do user agent, sem interpretação.
 */
@Component({
  selector: 'app-own-sessions-section',
  imports: [LoadingState, MatButtonModule, StaffDateTimePipe],
  template: `
    <section>
      <h2>Sessões abertas</h2>
      <p class="intro">Navegadores em que você está conectado ao backoffice.</p>
      <p role="status" class="announcer" data-testid="sessions-announcer">{{ announcement() }}</p>
      @switch (state()) {
        @case ('loading') {
          <lib-loading-state label="Carregando suas sessões…" />
        }
        @case ('error') {
          <div class="load-error">
            <p>Não foi possível carregar suas sessões.</p>
            <button mat-stroked-button type="button" (click)="load()">Tentar de novo</button>
          </div>
        }
        @default {
          <ul class="sessions">
            @for (s of sessions(); track s.id) {
              <li data-testid="session-row" [class.current]="s.current">
                <dl>
                  <dt>Criada em</dt>
                  <dd>
                    {{ s.createdAt | staffDateTime }}
                    @if (s.current) {
                      <strong class="mark">Esta sessão</strong>
                    }
                  </dd>
                  <dt>Último uso</dt>
                  <dd>{{ s.lastActiveAt | staffDateTime }}</dd>
                  <dt>IP</dt>
                  <dd>{{ s.ip ?? 'Não informado' }}</dd>
                  <dt>Navegador</dt>
                  <dd class="agent">{{ s.userAgent ?? 'Não informado' }}</dd>
                </dl>
                @if (s.current) {
                  <button mat-stroked-button type="button" (click)="signOut()">
                    Sair desta sessão
                  </button>
                } @else {
                  <button
                    mat-stroked-button
                    type="button"
                    [attr.aria-label]="'Encerrar sessão criada em ' + (s.createdAt | staffDateTime)"
                    [disabled]="busy()"
                    (click)="revoke(s)"
                  >
                    Encerrar sessão
                  </button>
                }
              </li>
            }
          </ul>
        }
      }
    </section>
  `,
  styles: `
    h2 {
      font: var(--mat-sys-title-medium);
    }
    .intro {
      color: var(--mat-sys-on-surface-variant);
    }
    .announcer:empty {
      margin: 0;
    }
    .load-error {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-075) var(--canal-space-100);
    }
    .sessions {
      list-style: none;
      margin: 0 0 var(--canal-space-200);
      padding: 0;
      display: grid;
      gap: var(--canal-space-075);
    }
    li {
      padding: var(--canal-space-075) var(--canal-space-100);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
    }
    li.current {
      background: var(--mat-sys-surface-container);
    }
    dl {
      display: grid;
      grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
      gap: var(--canal-space-025) var(--canal-space-100);
      margin: 0 0 var(--canal-space-075);
    }
    dt {
      font-weight: 500;
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
    .mark {
      margin-inline-start: var(--canal-space-050);
    }
    @media (max-width: 599.98px) {
      dl {
        grid-template-columns: minmax(0, 1fr);
      }
      dd {
        margin-bottom: var(--canal-space-050);
      }
    }
  `,
})
export class OwnSessionsSection {
  private readonly api = inject(SessionsApi);
  private readonly confirm = inject(ConfirmDialog);
  private readonly session = inject(StaffSession);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly sessions = signal<readonly OwnSession[]>([]);
  protected readonly announcement = signal('');
  protected readonly busy = signal(false);

  constructor() {
    this.load();
  }

  /** Recarrega a lista (também depois da troca de senha, que encerra as outras sessões). */
  load(): void {
    this.state.set('loading');
    this.api.list().subscribe({
      next: (list) => {
        this.sessions.set(list);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  protected revoke(target: OwnSession): void {
    this.announcement.set('');
    this.confirm
      .open({
        title: 'Encerrar esta sessão?',
        message: 'Quem estiver usando esse navegador vai precisar entrar de novo.',
        confirmLabel: 'Encerrar sessão',
        cancelLabel: 'Manter',
      })
      .subscribe((confirmed) => {
        if (!confirmed) return;
        this.busy.set(true);
        this.api.revoke(target.id).subscribe({
          next: () => {
            this.busy.set(false);
            this.sessions.update((list) => list.filter((s) => s.id !== target.id));
            this.announcement.set('Sessão encerrada.');
          },
          error: (error: unknown) => {
            this.busy.set(false);
            if (error instanceof HttpErrorResponse && error.status === 404) {
              this.announcement.set('Essa sessão já estava encerrada.');
              this.load();
            }
          },
        });
      });
  }

  protected signOut(): void {
    this.confirm
      .open({
        title: 'Sair do backoffice?',
        message: 'Você vai precisar entrar de novo.',
        confirmLabel: 'Sair',
        cancelLabel: 'Ficar',
      })
      .subscribe((confirmed) => {
        if (confirmed) this.session.signOut();
      });
  }
}
