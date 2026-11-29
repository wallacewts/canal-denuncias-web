import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { PortalDatePipe, StatusChip, type StatusTone } from '@canal/shared';
import { outcomeLabel, statusLabel } from './tracking-labels';
import type { PublicStatus, TrackingReport } from './tracking.model';
import { DataList, PageSection } from '@canal/shared/layout';

const TONES: Record<PublicStatus, StatusTone> = {
  RECEIVED: 'neutral',
  IN_REVIEW: 'info',
  AWAITING_REPORTER: 'warning',
  CLOSED: 'neutral',
  CONCLUDED: 'success',
};

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Andamento (PTRK-01): status em texto, desfecho quando concluída, categoria, recebimento e prazo de resposta. */
@Component({
  selector: 'app-tracking-status',
  imports: [MatButtonModule, PortalDatePipe, StatusChip, DataList, PageSection],
  template: `
    <lib-section heading="Situação" headingId="tracking-status-title">
      <lib-data-list layout="inline">
        <dt>Status</dt>
        <dd><lib-status-chip data-testid="status" [label]="label()" [tone]="tone()" /></dd>
        @if (outcome(); as o) {
          <dt>Desfecho</dt>
          <dd data-testid="outcome">{{ o }}</dd>
        }
        <dt>Categoria</dt>
        <dd data-testid="category">{{ report().category.name }}</dd>
        <dt>Recebida em</dt>
        <dd data-testid="received-on">{{ report().receivedOn | portalDate }}</dd>
      </lib-data-list>
      @if (report().status === 'AWAITING_REPORTER' && report().replyDeadline; as deadline) {
        <div class="deadline">
          <p data-testid="reply-deadline">
            <strong
              >{{ overdue() ? 'Prazo vencido em' : 'Responda até' }}
              {{ deadline | portalDate }}</strong
            >
          </p>
          <p>A equipe de apuração precisa de uma resposta sua para continuar.</p>
          <button mat-flat-button type="button" (click)="replyNow.emit()">Responder agora</button>
        </div>
      }
    </lib-section>
  `,
  styles: `
    .deadline {
      margin-block-start: var(--canal-space-100);
      padding: var(--canal-space-100);
      border: 2px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
    }
  `,
})
export class TrackingStatus {
  readonly report = input.required<TrackingReport>();
  readonly replyNow = output<void>();

  protected readonly label = computed(() => statusLabel(this.report().status));
  protected readonly tone = computed(() => TONES[this.report().status] ?? 'info');
  protected readonly outcome = computed(() =>
    this.report().status === 'CONCLUDED' ? outcomeLabel(this.report().outcome) : null,
  );
  protected readonly overdue = computed(() => {
    const deadline = this.report().replyDeadline;
    return deadline !== null && deadline < today();
  });
}
