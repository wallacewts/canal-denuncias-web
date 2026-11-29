import { Location } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatTabsModule } from '@angular/material/tabs';
import { Router, RouterLink, convertToParamMap, type Params } from '@angular/router';
import {
  DataList,
  LoadError,
  LoadingState,
  Notice,
  PageHeader,
  PageSection,
  StaffDateTimePipe,
} from '@canal/shared';
import { errorCodes } from '@canal/shared/http';
import type { Subscription } from 'rxjs';
import { StaffSession } from '../auth/staff-session';
import { applyCaseState } from './case-state';
import { IdentityPanel } from '../identity/identity-panel';
import { AttachmentsPanel } from './case/attachments-panel';
import { CaseActions } from './case/case-actions';
import { ConflictsPanel } from './case/conflicts-panel';
import { HistoryPanel } from './case/history-panel';
import { MessagesPanel } from './case/messages-panel';
import { NotesPanel } from './case/notes-panel';
import type { CaseResult } from './case/case-result';
import { ReportDetailState } from './report-detail.state';
import { CONFLICT_NOTICE } from './report-navigation';
import { filtersFromParams, filtersToParams } from './report-filters';
import {
  DATA_TYPE_LABELS,
  NOT_INFORMED,
  REPORTER_TYPE_LABELS,
  occurredLabel,
} from './report-labels';
import { ReportsApi } from './reports.api';
import type { ReportDetail } from './reports.types';

type ViewState = 'loading' | 'ready' | 'error' | 'not-found' | 'shredded';

/**
 * Erros que a tela trata (research R6): inexistente, fora do escopo e id malformado têm a mesma mensagem, sem confirmar
 * se a denúncia existe (BREP-06); 410 `REPORT_SHREDDED` é a denúncia expurgada. O resto segue o errorInterceptor.
 */
function viewForError(error: unknown): ViewState {
  if (!(error instanceof HttpErrorResponse)) return 'error';
  if (error.status === 404 || error.status === 400) return 'not-found';
  if (error.status === 410 && errorCodes(error.error).includes('REPORT_SHREDDED'))
    return 'shredded';
  return 'error';
}

const textOrNotInformed = (value: string | undefined): string =>
  value && value.trim() !== '' ? value : NOT_INFORMED;

/**
 * Detalhe da denúncia (BREP-02) com a tratativa (feature 008): bloco "Tratativa" e abas; mensagens com o denunciante
 * desde a feature 012 (BREP-04); anexos (BREP-05) e identidade (BIDV-01 e BIDV-04) desde a feature 015. O relato fica no
 * `ReportDetailState` desta rota e é buscado a cada abertura (research R5 da 007); as escritas aplicam o estado do caso
 * sem nova leitura (R2). O título da rota é fixo, sem protocolo. O DPO não tem nenhum botão (D20).
 */
@Component({
  selector: 'app-report-detail-page',
  imports: [
    AttachmentsPanel,
    CaseActions,
    ConflictsPanel,
    HistoryPanel,
    IdentityPanel,
    MessagesPanel,
    NotesPanel,
    LoadingState,
    MatButtonModule,
    MatTabsModule,
    PageHeader,
    RouterLink,
    StaffDateTimePipe,
    DataList,
    LoadError,
    Notice,
    PageSection,
  ],
  providers: [ReportDetailState],
  template: `
    <a
      class="back"
      routerLink="/denuncias"
      [queryParams]="backParams"
      [state]="{ fromReport: id() }"
      >Voltar para a caixa</a
    >
    <lib-page-header #header [title]="title()" />

    @switch (view()) {
      @case ('loading') {
        <lib-loading-state label="Abrindo a denúncia…" />
      }
      @case ('not-found') {
        <p class="unavailable" data-testid="report-unavailable">
          Denúncia não encontrada ou sem acesso.
        </p>
      }
      @case ('shredded') {
        <p class="unavailable" data-testid="report-unavailable">
          Denúncia expurgada pela política de retenção.
        </p>
      }
      @case ('error') {
        <lib-load-error message="Não foi possível abrir a denúncia." (retry)="load()" />
      }
      @case ('ready') {
        @if (report(); as r) {
          <!-- Tratativa ao lado das abas quando a área comporta as sete abas sem paginação; acima delas, senão (D3). -->
          <div class="detail">
            <div class="layout">
              <app-case-actions class="case" [report]="r" (result)="onResult($event)" />
              <mat-tab-group
                class="tabs canal-tabs-compact"
                aria-label="Seções da denúncia"
                preserveContent
                mat-stretch-tabs="false"
                [(selectedIndex)]="tab"
              >
                <mat-tab label="Relato">
                  <div class="tab-body">
                    <lib-section heading="Dados da denúncia" headingId="report-meta-title">
                      <lib-data-list layout="inline" data-testid="report-detail">
                        <dt>Categoria</dt>
                        <dd>{{ r.category.name }}</dd>
                        <dt>Tipo de denunciante</dt>
                        <dd>{{ reporterTypes[r.reporterType] }}</dd>
                        <dt>Recebida em</dt>
                        <dd>{{ r.receivedAt | staffDateTime }}</dd>
                      </lib-data-list>
                    </lib-section>
                    @if (r.hasIdentity) {
                      <lib-notice data-testid="identity-notice">
                        O denunciante se identificou. A identidade fica lacrada e só é revelada pelo
                        fluxo de revelação, com justificativa e aprovação.
                      </lib-notice>
                    }
                    <lib-section heading="Relato" headingId="report-content-title" class="reading">
                      <lib-data-list data-testid="report-content">
                        <dt>Descrição</dt>
                        <dd class="pre">{{ r.content.description }}</dd>
                        <dt>Quando aconteceu</dt>
                        <dd>{{ occurred(r) }}</dd>
                        @for (item of texts(r); track item.label) {
                          <dt>{{ item.label }}</dt>
                          <dd class="pre">{{ item.value }}</dd>
                        }
                        <dt>Tipos de dados</dt>
                        <dd>{{ dataTypes(r) }}</dd>
                        <dt>Envolvidos</dt>
                        <dd>
                          @if (involved(r).length) {
                            <ul>
                              @for (person of involved(r); track $index) {
                                <li>{{ person }}</li>
                              }
                            </ul>
                          } @else {
                            Nenhum informado
                          }
                        </dd>
                        @for (item of closingTexts(r); track item.label) {
                          <dt>{{ item.label }}</dt>
                          <dd class="pre">{{ item.value }}</dd>
                        }
                      </lib-data-list>
                    </lib-section>
                  </div>
                </mat-tab>
                <mat-tab label="Mensagens">
                  <ng-template matTabContent>
                    <div class="tab-body">
                      <app-messages-panel
                        [reportId]="r.id"
                        [canWrite]="canTreat()"
                        [closed]="r.closedAt !== null"
                        [active]="tab() === 1"
                        (result)="onResult($event)"
                      />
                    </div>
                  </ng-template>
                </mat-tab>
                <mat-tab label="Anexos">
                  <ng-template matTabContent>
                    <div class="tab-body">
                      <app-attachments-panel
                        [reportId]="r.id"
                        [canWrite]="canTreat()"
                        [closed]="r.closedAt !== null"
                        [active]="tab() === 2"
                        (result)="onResult($event)"
                      />
                    </div>
                  </ng-template>
                </mat-tab>
                <mat-tab label="Notas internas">
                  <ng-template matTabContent>
                    <div class="tab-body">
                      <app-notes-panel
                        [reportId]="r.id"
                        [canWrite]="canTreat()"
                        [active]="tab() === 3"
                        (result)="onResult($event)"
                      />
                    </div>
                  </ng-template>
                </mat-tab>
                <mat-tab label="Linha do tempo">
                  <ng-template matTabContent>
                    <div class="tab-body">
                      <app-history-panel
                        [reportId]="r.id"
                        [active]="tab() === 4"
                        [version]="caseVersion()"
                        (result)="onResult($event)"
                      />
                    </div>
                  </ng-template>
                </mat-tab>
                @if (showIdentity()) {
                  <mat-tab label="Identidade">
                    <ng-template matTabContent>
                      <div class="tab-body">
                        <app-identity-panel
                          [reportId]="r.id"
                          [active]="tab() === identityTab"
                          (result)="onResult($event)"
                        />
                      </div>
                    </ng-template>
                  </mat-tab>
                }
                @if (canTriage()) {
                  <mat-tab label="Conflitos de interesse">
                    <ng-template matTabContent>
                      <div class="tab-body">
                        <app-conflicts-panel
                          [reportId]="r.id"
                          [assignee]="r.assignedTo"
                          [active]="tab() === conflictsTab()"
                          (result)="onResult($event)"
                        />
                      </div>
                    </ng-template>
                  </mat-tab>
                }
              </mat-tab-group>
            </div>
          </div>
        }
      }
    }
    <p role="status" data-testid="announcer" class="announcer">{{ announcement() }}</p>
  `,
  styles: `
    .back {
      display: inline-block;
      margin-bottom: var(--canal-space-075);
    }
    /* Grade do detalhe (feature 018, D3): a consulta de contêiner usa a largura da área do detalhe (sem o menu). */
    .detail {
      container-type: inline-size;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--canal-space-150);
      align-items: start;
    }
    /* 66rem: as sete abas compactas (cerca de 730 px) cabem em 5/7 da área, com a tratativa nos outros 2/7. */
    @container (min-width: 66rem) {
      .layout {
        grid-template-columns: minmax(0, 2fr) minmax(0, 5fr);
      }
    }
    .reading {
      max-width: var(--canal-content-max-width);
    }
    dd ul {
      margin: 0;
      padding-inline-start: var(--canal-space-125);
    }
    .pre {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .unavailable {
      font: var(--mat-sys-title-medium);
    }
    /*
     * O corpo da aba não pode ganhar rolagem interna de poucos px (P10): flow-root contém as margens dos painéis, e o
     * espaço embaixo cobre a área de toque do último botão do Material (48 px num botão de 40 px).
     */
    .tab-body {
      display: flow-root;
      padding-block: var(--canal-space-100) var(--canal-space-050);
    }
    .announcer:empty {
      margin: 0;
    }
  `,
})
export class ReportDetailPage {
  /** Vem do parâmetro de rota :id (withComponentInputBinding). É o id interno, nunca o protocolo. */
  readonly id = input.required<string>();

  private readonly api = inject(ReportsApi);
  private readonly state = inject(ReportDetailState);
  private readonly injector = inject(Injector);
  private readonly header = viewChild.required<PageHeader>('header');
  private readonly router = inject(Router);
  private readonly session = inject(StaffSession);
  private subscription: Subscription | null = null;

  protected readonly reporterTypes = REPORTER_TYPE_LABELS;
  protected readonly view = signal<ViewState>('loading');
  protected readonly report = this.state.value;
  /** Aba selecionada (0 = Relato); os painéis só buscam quando a aba deles está visível (R6, L3). */
  protected readonly tab = signal(0);
  /** Incrementado a cada escrita aceita: a linha do tempo visível recarrega (R12). */
  protected readonly caseVersion = signal(0);
  protected readonly announcement = signal('');
  protected readonly canTriage = computed(() => this.session.can('reports.triage'));
  protected readonly canTreat = computed(() => this.session.can('reports.treat'));
  /** Aba "Identidade" (feature 015, R7): só numa denúncia com identificação e para quem pode pedir a revelação. */
  protected readonly showIdentity = computed(
    () => this.report()?.hasIdentity === true && this.session.can('identity.request'),
  );
  /** Índices das abas condicionais, depois das cinco fixas (Relato, Mensagens, Anexos, Notas, Linha do tempo). */
  protected readonly identityTab = 5;
  protected readonly conflictsTab = computed(() => (this.showIdentity() ? 6 : 5));
  protected readonly title = computed(() => {
    const r = this.report();
    return r ? `Denúncia ${r.protocol}` : 'Denúncia';
  });

  /** Filtros da caixa vindos no estado da navegação, saneados pela mesma regra da query string (contracts). */
  protected readonly backParams: Params = filtersToParams(
    filtersFromParams(convertToParamMap(this.inboxFilters())),
  );

  constructor() {
    effect(() => {
      this.id();
      untracked(() => this.load());
    });
    inject(DestroyRef).onDestroy(() => this.subscription?.unsubscribe());
  }

  /** Resultado de uma ação da tratativa (R2, R4, R10). */
  protected onResult(result: CaseResult): void {
    switch (result.kind) {
      case 'applied': {
        const current = this.state.value();
        if (current) this.state.set(applyCaseState(current, result.state));
        this.caseVersion.update((v) => v + 1);
        this.announcement.set(result.message);
        return;
      }
      case 'changed':
        this.announcement.set(result.message);
        this.load();
        return;
      case 'gone':
        this.subscription?.unsubscribe();
        this.state.clear();
        this.view.set(result.view);
        return;
      case 'refresh':
        if (result.message) this.announcement.set(result.message);
        this.refreshCase();
        return;
      case 'left':
        this.subscription?.unsubscribe();
        this.state.clear();
        void this.router.navigate(['/denuncias'], {
          queryParams: this.backParams,
          state: { notice: CONFLICT_NOTICE, fromReport: this.id() },
        });
        return;
    }
  }

  /**
   * Relê o detalhe sem trocar a tela (a aba e o foco ficam) e aplica só o estado do caso (feature 012, R5): usada depois
   * de uma escrita que não devolve o estado, como a mensagem ao denunciante. 404/410 descartam tudo; outro erro deixa a
   * tela como estava (o errorInterceptor avisa).
   */
  private refreshCase(): void {
    this.subscription?.unsubscribe();
    this.subscription = this.api.detail(this.id()).subscribe({
      next: (fresh) => {
        const current = this.state.value();
        if (!current) return;
        this.state.set(applyCaseState(current, fresh));
        this.caseVersion.update((v) => v + 1);
      },
      error: (error: unknown) => {
        const view = viewForError(error);
        if (view !== 'not-found' && view !== 'shredded') return;
        this.state.clear();
        this.view.set(view);
      },
    });
  }

  protected load(): void {
    this.subscription?.unsubscribe();
    this.state.clear();
    this.view.set('loading');
    this.subscription = this.api.detail(this.id()).subscribe({
      next: (report) => {
        this.state.set(report);
        this.view.set('ready');
        afterNextRender(() => this.header().focus(), { injector: this.injector });
      },
      error: (error: unknown) => this.view.set(viewForError(error)),
    });
  }

  protected occurred(r: ReportDetail): string {
    return occurredLabel(r.content.occurredOn);
  }

  protected texts(r: ReportDetail) {
    return [
      { label: 'Onde aconteceu', value: textOrNotInformed(r.content.location) },
      { label: 'Sistemas afetados', value: textOrNotInformed(r.content.affectedSystems) },
    ];
  }

  protected closingTexts(r: ReportDetail) {
    return [
      { label: 'Como soube', value: textOrNotInformed(r.content.howKnown) },
      { label: 'Evidências', value: textOrNotInformed(r.content.evidenceNotes) },
    ];
  }

  protected dataTypes(r: ReportDetail): string {
    const types = r.content.dataTypes ?? [];
    return types.length ? types.map((t) => DATA_TYPE_LABELS[t]).join(', ') : NOT_INFORMED;
  }

  protected involved(r: ReportDetail): string[] {
    return (r.content.involved ?? [])
      .map((p) => [p.name?.trim(), p.role?.trim()].filter(Boolean).join(' · '))
      .filter((line) => line !== '');
  }

  private inboxFilters(): Record<string, string> {
    const state = inject(Location).getState() as { inboxFilters?: unknown } | null;
    const filters = state?.inboxFilters;
    if (typeof filters !== 'object' || filters === null) return {};
    return Object.fromEntries(
      Object.entries(filters).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string',
      ),
    );
  }
}
