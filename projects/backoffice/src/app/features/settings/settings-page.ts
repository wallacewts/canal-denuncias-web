import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { LoadingState, Notice, PageHeader } from '@canal/shared';
import { StaffSession } from '../auth/staff-session';
import { CategoriesSection } from './categories-section';
import { SettingRow } from './setting-row';
import { settingGroup } from './settings-labels';
import { SettingsApi } from './settings.api';
import type { Setting } from './settings.types';
import { PageContainer } from '@canal/shared/layout';

/**
 * Configurações (BADM-06 e BADM-07). Cada seção aparece só para quem tem a permissão dela (`abilities` do `/me`); quem
 * edita cada parâmetro é decidido pela API (`editable`), nunca por uma matriz de perfis no front (princípio III). Os
 * parâmetros são lidos de um único `GET /settings` e agrupados pelo prefixo da chave, só para organizar a tela.
 */
@Component({
  selector: 'app-settings-page',
  imports: [
    CategoriesSection,
    LoadingState,
    MatButtonModule,
    PageHeader,
    SettingRow,
    Notice,
    PageContainer,
  ],
  template: `
    <lib-page width="reading" align="start">
      <lib-page-header
        title="Configurações"
        subtitle="Prazos de atendimento, retenção e categorias do formulário público."
      />
      <p role="status" class="announcer" data-testid="settings-announcer">{{ announcement() }}</p>
      <p role="alert" class="refusal" data-testid="settings-refusal">{{ refusal() }}</p>
      @if (canSettings) {
        @switch (state()) {
          @case ('loading') {
            <lib-loading-state label="Carregando os prazos…" />
          }
          @case ('error') {
            <div class="load-error">
              <p>Não foi possível carregar os prazos.</p>
              <button mat-stroked-button type="button" (click)="load()">Tentar de novo</button>
            </div>
          }
          @default {
            @if (service().length) {
              <section>
                <h2>Prazos de atendimento</h2>
                @for (s of service(); track s.key) {
                  <app-setting-row [setting]="s" (saved)="saved($event)" (stale)="stale()" />
                }
              </section>
            }
            @if (retention().length) {
              <section>
                <h2>Retenção</h2>
                <lib-notice class="notice" data-testid="retention-notice">
                  Mudar um prazo de retenção vale só para denúncias encerradas depois da mudança. As
                  datas de expurgo já calculadas não mudam. Os backups são mantidos por tempo
                  indeterminado e não são alcançados pelo expurgo.
                </lib-notice>
                @for (s of retention(); track s.key) {
                  <app-setting-row [setting]="s" (saved)="saved($event)" (stale)="stale()" />
                }
              </section>
            }
            @if (attachments().length) {
              <section>
                <h2>Anexos do denunciante</h2>
                @for (s of attachments(); track s.key) {
                  <app-setting-row [setting]="s" (saved)="saved($event)" (stale)="stale()" />
                }
              </section>
            }
          }
        }
      }
      @if (canCategories) {
        <app-categories-section (announce)="announcement.set($event)" />
      }
    </lib-page>
  `,
  styles: `
    section {
      margin-block-end: var(--canal-space-200);
    }
    h2 {
      font: var(--mat-sys-title-medium);
      margin: 0 0 var(--canal-space-075);
    }
    /* Aviso fixo no formato do aviso das notas internas (design system, InternalNotes; research R5). */
    .notice {
      font-weight: 700;
    }
    .announcer:empty,
    .refusal:empty {
      margin: 0;
    }
    .refusal {
      color: var(--mat-sys-error);
      font-weight: 700;
    }
    .load-error {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-075) var(--canal-space-100);
    }
  `,
})
export class SettingsPage {
  private readonly api = inject(SettingsApi);
  private readonly session = inject(StaffSession);

  protected readonly canSettings =
    this.session.can('settings.sla') || this.session.can('retention.manage');

  protected readonly canCategories = this.session.can('categories.manage');

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly settings = signal<readonly Setting[]>([]);
  protected readonly announcement = signal('');
  protected readonly refusal = signal('');
  protected readonly service = computed(() =>
    this.settings().filter((s) => settingGroup(s.key) === 'service'),
  );
  protected readonly retention = computed(() =>
    this.settings().filter((s) => settingGroup(s.key) === 'retention'),
  );
  protected readonly attachments = computed(() =>
    this.settings().filter((s) => settingGroup(s.key) === 'attachments'),
  );

  constructor() {
    if (this.canSettings) this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.api.list().subscribe({
      next: (list) => {
        this.settings.set(list);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  protected saved(updated: Setting): void {
    this.refusal.set('');
    this.settings.update((list) => list.map((s) => (s.key === updated.key ? updated : s)));
    this.announcement.set(updated.unit === 'COUNT' ? 'Limite salvo.' : 'Prazo salvo.');
  }

  protected stale(): void {
    this.announcement.set('');
    this.refusal.set('Este prazo mudou ou você não pode mais alterá-lo.');
    this.load();
  }
}
