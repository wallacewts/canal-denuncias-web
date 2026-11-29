import { type AfterViewInit, Component, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { PageHeader } from '@canal/shared';
import { forkJoin } from 'rxjs';
import { AttachmentsApi } from '../attachments/attachments.api';
import { ExpiryBanner } from './expiry-banner';
import { ReporterAccess } from './reporter-access';
import { TrackingApi } from './tracking.api';
import { TrackingViewState } from './tracking-view.state';
import { TrackingStatus } from './tracking-status';
import { TrackingTimeline } from './tracking-timeline';
import { TrackingMessages } from './tracking-messages';
import { TrackingAttachments } from './tracking-attachments';
import { PageSection } from '@canal/shared/layout';

/** Acompanhamento da denúncia (PTRK-01 a PTRK-04). Só abre com a credencial em memória (guard). */
@Component({
  selector: 'app-tracking-page',
  imports: [
    MatButtonModule,
    PageHeader,
    ExpiryBanner,
    TrackingStatus,
    TrackingTimeline,
    TrackingMessages,
    TrackingAttachments,
    PageSection,
  ],
  providers: [TrackingViewState],
  template: `
    <lib-page-header title="Acompanhamento da denúncia">
      <button pageActions mat-stroked-button type="button" (click)="exit()">Sair</button>
    </lib-page-header>
    <app-expiry-banner />
    @if (view.value(); as v) {
      <app-tracking-status [report]="v.report" (replyNow)="focusReply()" />
      <app-tracking-timeline [entries]="v.report.timeline" />
      <app-tracking-messages />
      <app-tracking-attachments />
    } @else if (loadFailed()) {
      <p>Não foi possível carregar o andamento agora. Tente de novo em alguns minutos.</p>
    } @else {
      <p role="status">Carregando o andamento…</p>
    }
    <lib-section heading="Ao terminar" headingId="tracking-guidance-title" class="guidance">
      <p>
        Clique em Sair e feche a aba. Não salve a chave no navegador. Se estiver num computador de
        outra pessoa, nada da denúncia fica guardado nele.
      </p>
      <button mat-stroked-button type="button" (click)="exit()">Sair</button>
    </lib-section>
  `,
  styles: `
    /* Mesmo ritmo das outras páginas: o espaço entre os blocos é o das seções (space-150). */
    app-expiry-banner,
    app-tracking-status,
    app-tracking-timeline,
    app-tracking-messages,
    app-tracking-attachments {
      display: block;
      margin-block-end: var(--canal-space-150);
    }
    .guidance p {
      max-width: var(--canal-width-reading);
    }
  `,
})
export class TrackingPage implements AfterViewInit {
  private readonly api = inject(TrackingApi);
  private readonly access = inject(ReporterAccess);
  private readonly attachments = inject(AttachmentsApi);
  protected readonly view = inject(TrackingViewState);
  private readonly header = viewChild.required(PageHeader);
  protected readonly loadFailed = signal(false);

  constructor() {
    this.load();
  }

  ngAfterViewInit(): void {
    this.header().focus();
  }

  /** Sair (PTRK-04): o ReporterAccess apaga a credencial e volta para a consulta; a tela e o estado são destruídos. */
  protected exit(): void {
    this.access.end('logout');
  }

  protected focusReply(): void {
    document.getElementById('reply-field')?.focus();
  }

  private load(): void {
    const generation = this.access.generation();
    forkJoin({
      report: this.api.report(),
      messages: this.api.messagesOrNull(),
      attachments: this.attachments.listOrNull(),
    }).subscribe({
      next: (view) => {
        if (this.access.isCurrent(generation)) this.view.set(view);
      },
      error: () => {
        if (this.access.isCurrent(generation)) this.loadFailed.set(true);
      },
    });
  }
}
