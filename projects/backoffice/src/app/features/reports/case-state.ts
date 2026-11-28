import type { ReportCaseState } from './case.types';
import type { ReportDetail } from './reports.types';

/**
 * Aplica o estado do caso devolvido por uma escrita sobre o detalhe aberto (feature 008, R2): copia os campos do caso
 * e mantém o relato, o protocolo, a categoria e a identidade, sem nova leitura (cada leitura do detalhe é auditada).
 * Estado de outra denúncia (resposta atrasada de outra tela) é ignorado.
 */
export function applyCaseState(detail: ReportDetail, state: ReportCaseState): ReportDetail {
  if (state.id !== detail.id) return detail;
  return {
    ...detail,
    status: state.status,
    outcome: state.outcome,
    priority: state.priority,
    assignedTo: state.assignedTo,
    dueAt: state.dueAt,
    replyDueAt: state.replyDueAt,
    overdue: state.overdue,
    closedAt: state.closedAt,
    retentionUntil: state.retentionUntil,
    allowedTransitions: state.allowedTransitions,
  };
}
