import type { HistoryActor, HistoryEvent, UnmetCondition } from './case.types';
import { STATUS_LABELS } from './report-labels';
import type { ReportStatus } from './reports.types';

/**
 * Rótulos da tratativa (feature 008, R3 e R12). Só traduzem o destino da transição (e a origem, para o verbo de
 * retomar), as condições pendentes e os eventos da linha do tempo: nenhuma regra de transição.
 */
const ACTION_LABELS: Record<ReportStatus, string> = {
  RECEIVED: 'Voltar para recebida',
  IN_TRIAGE: 'Iniciar triagem',
  UNDER_INVESTIGATION: 'Encaminhar para apuração',
  AWAITING_REPORTER: 'Aguardar o denunciante',
  CONCLUDED: 'Concluir',
  INVALID: 'Marcar como inválida',
  ARCHIVED: 'Arquivar',
};

export function transitionLabel(to: ReportStatus, from: ReportStatus): string {
  if (to === 'UNDER_INVESTIGATION' && from === 'AWAITING_REPORTER') return 'Retomar apuração';
  return ACTION_LABELS[to];
}

export const transitionDone = (to: ReportStatus): string =>
  `Status alterado para ${STATUS_LABELS[to]}.`;

/**
 * Condições pendentes (`unmet`). O `Record` sobre o tipo gerado obriga um texto para cada código do contrato
 * (`ASSIGNEE` e, desde a feature 012 da API, `REPORTER_MESSAGE`); a leitura é por `string`, porque a API pode mandar um
 * código novo antes de o cliente ser regerado (D82), que cai no texto genérico.
 */
const UNMET_LABELS: Record<UnmetCondition, string> = {
  ASSIGNEE: 'Defina o responsável antes.',
  REPORTER_MESSAGE: 'Envie uma mensagem ao denunciante antes.',
};
const UNMET_BY_CODE: Partial<Record<string, string>> = UNMET_LABELS;
export const UNMET_FALLBACK = 'Falta cumprir uma condição antes desta mudança.';
export const unmetLabel = (code: string): string => UNMET_BY_CODE[code] ?? UNMET_FALLBACK;

export function actorLabel(actor: HistoryActor): string {
  switch (actor.type) {
    case 'STAFF':
      return actor.user.name;
    case 'REPORTER':
      return 'Denunciante';
    default:
      return 'Sistema';
  }
}

/** O que aconteceu, sem autor nem data (mostrados à parte). Nunca o motivo do bloqueio (o contrato não traz). */
export function historyText(event: HistoryEvent): string {
  switch (event.type) {
    case 'STATUS_CHANGED':
      return event.from
        ? `Status: ${STATUS_LABELS[event.from]} → ${STATUS_LABELS[event.to]}`
        : `Status: ${STATUS_LABELS[event.to]}`;
    case 'ASSIGNED':
      return `${event.user.name} passou a ser responsável`;
    case 'UNASSIGNED':
      return `${event.user.name} deixou de ser responsável`;
    case 'ACCESS_BLOCKED':
      return event.self
        ? `${event.user.name} declarou conflito de interesse`
        : `${event.user.name} foi bloqueada por conflito de interesse`;
    case 'ACCESS_UNBLOCKED':
      return `Bloqueio de ${event.user.name} removido`;
    default:
      return 'Evento registrado';
  }
}
