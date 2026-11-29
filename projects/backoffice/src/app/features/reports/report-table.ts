import { NgTemplateOutlet } from '@angular/common';
import { Component, input, type TemplateRef } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StaffDateTimePipe, StatusChip } from '@canal/shared';
import { ReportDue } from './report-due';
import { PRIORITY_LABELS, REPORTER_TYPE_LABELS, STATUS_LABELS, statusTone } from './report-labels';
import type { ReportSummary } from './reports.types';

/**
 * Tabela de denúncias (padrão "Tabela de dados" do design system), usada pela caixa e pela fila de triagem (feature
 * 008, R13). Só apresenta: a ordem é a da API, o protocolo é o link do detalhe (com o estado de navegação que o
 * consumidor passa, nunca na URL) e a coluna de ação é opcional.
 */
@Component({
  selector: 'app-report-table',
  imports: [NgTemplateOutlet, ReportDue, RouterLink, StaffDateTimePipe, StatusChip],
  template: `
    <div class="table-region" role="region" [attr.aria-label]="regionLabel()" tabindex="0">
      <table>
        <caption class="canal-visually-hidden">
          {{
            caption()
          }}
        </caption>
        <thead>
          <tr>
            <th scope="col">Protocolo</th>
            <th scope="col">Categoria</th>
            <th scope="col">Tipo de denunciante</th>
            <th scope="col">Status</th>
            <th scope="col">Prioridade</th>
            <th scope="col">Responsável</th>
            <th scope="col">Recebida em</th>
            <th scope="col">Prazo</th>
            @if (action() && actionHeader()) {
              <th scope="col">{{ actionHeader() }}</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (report of items(); track report.id) {
            <tr data-testid="report-row">
              <td>
                <a
                  class="protocol"
                  [id]="'report-link-' + report.id"
                  [routerLink]="['/denuncias', report.id]"
                  [state]="linkState()(report)"
                  >{{ report.protocol }}</a
                >
              </td>
              <td>{{ report.category.name }}</td>
              <td>{{ reporterTypes[report.reporterType] }}</td>
              <td>
                <lib-status-chip [label]="statuses[report.status]" [tone]="tone(report)" />
              </td>
              <td>{{ report.priority ? priorities[report.priority] : 'Sem prioridade' }}</td>
              <td>{{ report.assignedTo?.name ?? 'Sem responsável' }}</td>
              <td class="nowrap">{{ report.receivedAt | staffDateTime }}</td>
              <td>
                <app-report-due
                  [status]="report.status"
                  [dueAt]="report.dueAt"
                  [overdue]="report.overdue"
                />
              </td>
              @if (action(); as template) {
                <td>
                  <ng-container
                    [ngTemplateOutlet]="template"
                    [ngTemplateOutletContext]="{ $implicit: report }"
                  />
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .table-region {
      position: relative;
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
    /* Nove colunas: padding horizontal space-050 para a triagem caber a 1366 px com o menu (feature 018). */
    th,
    td {
      padding: var(--canal-space-050);
      text-align: start;
      vertical-align: middle;
      border-bottom: 1px solid var(--canal-border);
    }
    tbody tr:last-child td {
      border-bottom: none;
    }
    /* Cabeçalho pode quebrar linha ("Tipo de denunciante"): a triagem cabe sem rolagem a 1366 px (feature 018). */
    th {
      font: var(--mat-sys-title-small);
      background: var(--mat-sys-surface-container);
    }
    .protocol {
      font-weight: 500;
      white-space: nowrap;
    }
    .nowrap {
      white-space: nowrap;
    }
  `,
})
export class ReportTable {
  readonly items = input.required<readonly ReportSummary[]>();
  readonly caption = input.required<string>();
  readonly regionLabel = input.required<string>();
  /** Estado da navegação levado ao detalhe (filtros e origem da volta), nunca na URL. */
  readonly linkState = input<(report: ReportSummary) => Record<string, unknown>>(() => ({}));
  /** Coluna de ação opcional: cabeçalho e modelo com a denúncia como contexto. */
  readonly actionHeader = input<string | null>(null);
  readonly action = input<TemplateRef<{ $implicit: ReportSummary }> | null>(null);

  protected readonly statuses = STATUS_LABELS;
  protected readonly priorities = PRIORITY_LABELS;
  protected readonly reporterTypes = REPORTER_TYPE_LABELS;

  protected tone(report: ReportSummary) {
    return statusTone(report.status);
  }
}
