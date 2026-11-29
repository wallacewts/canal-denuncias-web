import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { PortalDatePipe } from '@canal/shared';
import { MIME_TYPE_LABELS, type PublicAttachment } from '../attachments/attachment.model';
import { formatBytes } from '../attachments/attachment-rules';
import { AttachmentsApi } from '../attachments/attachments.api';
import { ReporterAccess } from './reporter-access';
import { MESSAGE_AUTHOR_LABELS } from './tracking-labels';
import { TrackingViewState } from './tracking-view.state';

/** Texto da falha do download, na própria seção (nunca snackbar). */
export const DOWNLOAD_FAILED = 'Não foi possível baixar o arquivo agora. Tente de novo.';

/**
 * Anexos da denúncia no acompanhamento (PTRK-03, D98): os do denunciante e os da equipe ligados a mensagens da equipe,
 * em ordem de envio, com "Você" ou "Equipe de apuração", só a data, o tipo e o tamanho, e "Baixar". A lista vem do
 * `TrackingViewState` (memória da tela); o conteúdo baixado vai direto para o arquivo, sem passar pela URL.
 */
@Component({
  selector: 'app-tracking-attachments',
  imports: [MatButtonModule, PortalDatePipe],
  template: `
    <section aria-labelledby="attachments-title">
      <h2 id="attachments-title">Anexos</h2>
      @if (attachments() === null) {
        <p data-testid="attachments-unavailable">Não foi possível carregar os anexos agora.</p>
      } @else if (list().length) {
        <ul data-testid="attachments" class="attachments">
          @for (a of list(); track a.id) {
            <li>
              <span class="name">{{ a.name }}</span>
              <span class="meta">
                {{ author(a) }} · {{ a.sentOn | portalDate }} · {{ type(a) }} · {{ size(a) }}
              </span>
              <button mat-stroked-button type="button" (click)="download(a)">
                Baixar {{ a.name }}
              </button>
            </li>
          }
        </ul>
      } @else {
        <p>Ainda não há anexos.</p>
      }
      @if (downloadFailed()) {
        <p role="alert" class="error" data-testid="download-failed">{{ downloadFailedText }}</p>
      }
    </section>
  `,
  styles: `
    h2 {
      font: var(--mat-sys-title-medium);
      margin: 0 0 var(--canal-space-050);
    }
    .attachments {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--canal-space-050);
    }
    .attachments li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-025) var(--canal-space-075);
      padding: var(--canal-space-050) var(--canal-space-075);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
    }
    .name {
      overflow-wrap: anywhere;
      font-weight: 500;
    }
    .meta {
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
    }
    .error {
      color: var(--mat-sys-error);
      font-weight: 700;
    }
  `,
})
export class TrackingAttachments {
  private readonly api = inject(AttachmentsApi);
  private readonly access = inject(ReporterAccess);
  private readonly view = inject(TrackingViewState);

  protected readonly attachments = computed(() => this.view.value()?.attachments ?? null);
  protected readonly list = computed(() => this.attachments() ?? []);
  protected readonly downloadFailed = signal(false);
  protected readonly downloadFailedText = DOWNLOAD_FAILED;

  protected author(a: PublicAttachment): string {
    return MESSAGE_AUTHOR_LABELS[a.author];
  }

  protected type(a: PublicAttachment): string {
    return MIME_TYPE_LABELS[a.mimeType];
  }

  protected size(a: PublicAttachment): string {
    return formatBytes(a.sizeBytes);
  }

  protected download(a: PublicAttachment): void {
    const generation = this.access.generation();
    this.downloadFailed.set(false);
    this.api
      .save(a, () => this.access.isCurrent(generation))
      .subscribe({
        error: () => {
          if (this.access.isCurrent(generation)) this.downloadFailed.set(true);
        },
      });
  }
}
