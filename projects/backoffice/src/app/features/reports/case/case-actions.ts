import { Component, computed, input, output } from '@angular/core';
import { StaffDateTimePipe, StatusChip } from '@canal/shared';
import { ReportDue } from '../report-due';
import { OUTCOME_LABELS, PRIORITY_LABELS, STATUS_LABELS, statusTone } from '../report-labels';
import type { ReportDetail } from '../reports.types';
import type { CaseResult } from './case-result';

/**
 * Bloco "Tratativa" do detalhe (feature 008, R6 e contracts/case-screens.md): o estado do caso em `dl` e, nas
 * histórias seguintes, as ações que a pessoa pode usar. Toda ação termina num `CaseResult` para a página.
 */
@Component({
  selector: 'app-case-actions',
  imports: [ReportDue, StaffDateTimePipe, StatusChip],
  template: `
    <section aria-labelledby="case-title" data-testid="case-actions">
      <h2 id="case-title" tabindex="-1">Tratativa</h2>
      <dl>
        <dt>Status</dt>
        <dd><lib-status-chip [label]="statuses[report().status]" [tone]="tone()" /></dd>
        @if (report().outcome; as outcome) {
          <dt>Desfecho</dt>
          <dd>{{ outcomes[outcome] }}</dd>
        }
        <dt>Responsável</dt>
        <dd>{{ report().assignedTo?.name ?? 'Sem responsável' }}</dd>
        <dt>Prioridade</dt>
        <dd>{{ priority() }}</dd>
        <dt>Prazo</dt>
        <dd>
          <app-report-due
            [status]="report().status"
            [dueAt]="report().dueAt"
            [overdue]="report().overdue"
          />
        </dd>
        @if (report().replyDueAt; as replyDueAt) {
          <dt>Prazo de resposta do denunciante</dt>
          <dd>{{ replyDueAt | staffDateTime }}</dd>
        }
        @if (report().closedAt; as closedAt) {
          <dt>Encerrada em</dt>
          <dd>{{ closedAt | staffDateTime }}</dd>
        }
        @if (report().retentionUntil; as retentionUntil) {
          <dt>Expurgo previsto em</dt>
          <dd>{{ retentionUntil | staffDateTime }}</dd>
        }
      </dl>
    </section>
  `,
  styles: `
    section {
      margin-block-end: var(--canal-space-150);
      max-width: 72ch;
    }
    h2 {
      font: var(--mat-sys-title-medium);
      margin: 0 0 var(--canal-space-050);
    }
    dl {
      margin: 0;
    }
    dt {
      font-weight: 700;
    }
    dd {
      margin: 0 0 var(--canal-space-075);
    }
  `,
})
export class CaseActions {
  readonly report = input.required<ReportDetail>();
  /** Resultado de cada ação, tratado pela página (aplicar, recarregar, descartar ou voltar para a caixa). */
  readonly result = output<CaseResult>();

  protected readonly statuses = STATUS_LABELS;
  protected readonly outcomes = OUTCOME_LABELS;
  protected readonly tone = computed(() => statusTone(this.report().status));
  protected readonly priority = computed(() => {
    const p = this.report().priority;
    return p ? PRIORITY_LABELS[p] : 'Sem prioridade';
  });
}
