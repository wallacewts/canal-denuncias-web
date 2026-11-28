import { Component, input } from '@angular/core';
import { StaffDateTimePipe, StatusChip } from '@canal/shared';
import type { ReportStatus } from './reports.types';

/**
 * Prazo da equipe (BREP-01, research R7): data e hora exatas, "Vencida" em texto quando a API indica, "Suspenso" com o
 * prazo nulo enquanto se aguarda o denunciante (D23) e "Sem prazo" com o prazo nulo em qualquer outro status. Nada é
 * calculado aqui.
 */
@Component({
  selector: 'app-report-due',
  imports: [StaffDateTimePipe, StatusChip],
  template: `
    @if (dueAt(); as due) {
      <span class="date">{{ due | staffDateTime }}</span>
      @if (overdue()) {
        <lib-status-chip label="Vencida" tone="danger" />
      }
    } @else if (status() === 'AWAITING_REPORTER') {
      <span>Suspenso (aguardando o denunciante)</span>
    } @else {
      <span aria-hidden="true">—</span>
      <span class="visually-hidden">Sem prazo</span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-025) var(--canal-space-050);
    }
    .date {
      white-space: nowrap;
    }
    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `,
  host: { 'data-testid': 'report-due' },
})
export class ReportDue {
  readonly status = input.required<ReportStatus>();
  readonly dueAt = input.required<string | null>();
  readonly overdue = input(false);
}
