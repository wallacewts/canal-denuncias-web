import { Component, input, output } from '@angular/core';
import { StaffDateTimePipe, StatusChip } from '@canal/shared';
import { AuditRecordDetails } from './audit-record-details';
import {
  ACTOR_TYPE_LABELS,
  RESULT_LABELS,
  RESULT_TONES,
  actionLabel,
  resourceTypeLabel,
} from './audit-labels';
import type { AuditRecord } from './audit.types';

/**
 * Tabela da trilha de auditoria (padrão "Tabela de dados" do design system; research R5). Só apresenta, na ordem da
 * API; a linha de detalhes abre logo abaixo do registro. IP e navegador nunca aparecem na tabela.
 */
@Component({
  selector: 'app-audit-table',
  imports: [AuditRecordDetails, StaffDateTimePipe, StatusChip],
  template: `
    <div class="table-region" role="region" aria-label="Tabela da trilha de auditoria" tabindex="0">
      <table>
        <caption class="visually-hidden">
          Registros da trilha
        </caption>
        <thead>
          <tr>
            <th scope="col">Registro</th>
            <th scope="col">Data e hora</th>
            <th scope="col">Ator</th>
            <th scope="col">Ação</th>
            <th scope="col">Recurso</th>
            <th scope="col">Resultado</th>
            <th scope="col">Detalhes</th>
          </tr>
        </thead>
        <tbody>
          @for (record of items(); track record.id) {
            <tr data-testid="audit-row" [id]="'audit-row-' + record.id">
              <td class="nowrap strong">{{ record.id }}</td>
              <td class="nowrap">{{ record.occurredAt | staffDateTime }}</td>
              <td>
                {{ actors[record.actorType] }}
                @if (record.actorType === 'STAFF' && record.actorUserId) {
                  <span class="id">{{ record.actorUserId }}</span>
                }
              </td>
              <td>{{ action(record.action) }}</td>
              <td>
                {{ resource(record.resourceType) }}
                @if (record.resourceId) {
                  <span class="id">{{ record.resourceId }}</span>
                }
              </td>
              <td>
                <lib-status-chip [label]="results[record.result]" [tone]="tones[record.result]" />
              </td>
              <td>
                <button
                  type="button"
                  class="toggle"
                  [attr.aria-expanded]="expanded().has(record.id)"
                  [attr.aria-controls]="'audit-details-' + record.id"
                  [attr.aria-label]="'Detalhes do registro ' + record.id"
                  (click)="toggleDetails.emit(record.id)"
                >
                  Detalhes
                </button>
              </td>
            </tr>
            @if (expanded().has(record.id)) {
              <tr class="details-row" [id]="'audit-details-' + record.id">
                <td colspan="7">
                  <app-audit-record-details [record]="record" />
                </td>
              </tr>
            }
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .table-region {
      overflow-x: auto;
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
    }
    .table-region:focus-visible {
      outline: 2px solid var(--mat-sys-primary);
      outline-offset: 2px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font: var(--mat-sys-body-medium);
    }
    th,
    td {
      padding: var(--canal-space-050) var(--canal-space-075);
      text-align: start;
      vertical-align: middle;
      border-bottom: 1px solid var(--canal-border);
    }
    tbody tr:last-child td {
      border-bottom: none;
    }
    th {
      font: var(--mat-sys-title-small);
      white-space: nowrap;
      background: var(--mat-sys-surface-container);
    }
    .details-row td {
      background: var(--mat-sys-surface-container-low);
      padding: var(--canal-space-100);
    }
    .strong {
      font-weight: 500;
    }
    .nowrap {
      white-space: nowrap;
    }
    .id {
      display: block;
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
      overflow-wrap: anywhere;
    }
    .toggle {
      font: var(--mat-sys-label-large);
      color: var(--mat-sys-primary);
      background: none;
      border: none;
      padding: var(--canal-space-025) 0;
      cursor: pointer;
      text-decoration: underline;
    }
    .toggle:focus-visible {
      outline: 2px solid var(--mat-sys-primary);
      outline-offset: 2px;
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
})
export class AuditTable {
  readonly items = input.required<readonly AuditRecord[]>();
  readonly expanded = input<ReadonlySet<string>>(new Set());
  readonly toggleDetails = output<string>();

  protected readonly actors = ACTOR_TYPE_LABELS;
  protected readonly results = RESULT_LABELS;
  protected readonly tones = RESULT_TONES;
  protected readonly action = actionLabel;
  protected readonly resource = resourceTypeLabel;
}
