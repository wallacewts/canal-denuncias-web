import type { ReportDetail, ReportSummary } from './reports.types';

/** Dados de teste das telas de denúncias (só para os specs). */
export function summary(n: number, overrides: Partial<ReportSummary> = {}): ReportSummary {
  return {
    id: `0193a7b0-0000-7000-8000-${String(n).padStart(12, '0')}`,
    protocol: `DV-AB12C-${String(n).padStart(5, '0')}`,
    category: {
      id: '0193a7b0-0000-7000-8000-000000000901',
      code: 'DATA_LEAK',
      name: 'Vazamento de dados',
    },
    reporterType: 'EMPLOYEE',
    status: 'RECEIVED',
    priority: 'HIGH',
    assignedTo: { id: '0193a7b0-0000-7000-8000-000000000950', name: 'Ana Analista' },
    receivedAt: '2026-11-20T12:00:00.000Z',
    dueAt: '2026-12-20T12:00:00.000Z',
    legalHold: false,
    overdue: false,
    ...overrides,
  };
}

export function detail(overrides: Partial<ReportDetail> = {}): ReportDetail {
  return {
    ...summary(1),
    hasIdentity: false,
    outcome: null,
    closedAt: null,
    replyDueAt: null,
    retentionUntil: null,
    allowedTransitions: [],
    content: { description: 'Relato de teste com <b>marcação</b> e detalhes suficientes.' },
    ...overrides,
  };
}
