import { HttpErrorResponse } from '@angular/common/http';
import { errorCodes } from '@canal/shared/http';

/** Mensagens da tratativa (feature 008, R5), na voz do design system: o que aconteceu e o que fazer. */
export const CASE_MESSAGES = {
  justificationRequired: 'Escreva a justificativa para esta mudança.',
  outcomeRequired: 'Escolha o desfecho para concluir.',
  outcomeNotAllowed: 'Esta mudança não aceita desfecho. Atualize a página e tente de novo.',
  assigneeRequired: 'Defina o responsável antes de encaminhar para apuração.',
  reporterMessageRequired: 'Envie uma mensagem ao denunciante antes de aguardar a resposta dele.',
  invalid: 'Alguns dados não foram aceitos. Revise os campos destacados e tente de novo.',
  changed: 'Essa denúncia mudou enquanto você trabalhava. A tela foi atualizada.',
  closed: 'A denúncia foi encerrada. A tela foi atualizada.',
  notEligible: 'Essa pessoa não pode mais ser responsável. Escolha outra.',
  assigneeBlocked: 'Essa pessoa tem conflito de interesse nesta denúncia. Escolha outra.',
  alreadyBlocked: 'Essa pessoa já está bloqueada nesta denúncia. A lista foi atualizada.',
  notBlocked: 'Esse bloqueio já tinha sido removido. A lista foi atualizada.',
  blockTarget: 'Não foi possível bloquear essa pessoa. Atualize a página e tente de novo.',
} as const;

const REQUIREMENTS: Partial<Record<string, string>> = {
  JUSTIFICATION_REQUIRED: CASE_MESSAGES.justificationRequired,
  OUTCOME_REQUIRED: CASE_MESSAGES.outcomeRequired,
  OUTCOME_NOT_ALLOWED: CASE_MESSAGES.outcomeNotAllowed,
  ASSIGNEE_REQUIRED: CASE_MESSAGES.assigneeRequired,
  REPORTER_MESSAGE_REQUIRED: CASE_MESSAGES.reporterMessageRequired,
};

const REFUSALS: Partial<Record<string, string>> = {
  ASSIGNEE_NOT_ELIGIBLE: CASE_MESSAGES.notEligible,
  ASSIGNEE_BLOCKED: CASE_MESSAGES.assigneeBlocked,
  ALREADY_BLOCKED: CASE_MESSAGES.alreadyBlocked,
  NOT_BLOCKED: CASE_MESSAGES.notBlocked,
  BLOCK_TARGET_INVALID: CASE_MESSAGES.blockTarget,
};

/**
 * Resultado de uma recusa da API numa escrita do caso:
 * - `invalid` (400): o diálogo continua aberto com a mensagem;
 * - `changed` (409 de mudança concorrente, transição não permitida ou encerrada): recarregar o detalhe;
 * - `refused` (409 da atribuição ou do bloqueio): mensagem própria, recarregar a lista;
 * - `not-found` (404) e `shredded` (410): a pessoa perdeu o acesso ou a denúncia foi expurgada;
 * - `other`: o errorInterceptor já mostrou a mensagem padrão (403, 503, 5xx, rede).
 */
export type CaseFailure =
  | { readonly kind: 'invalid' | 'changed'; readonly message: string }
  | { readonly kind: 'refused'; readonly code: string; readonly message: string }
  | { readonly kind: 'not-found' | 'shredded' | 'other' };

export function classifyCaseError(error: unknown): CaseFailure {
  if (!(error instanceof HttpErrorResponse)) return { kind: 'other' };
  const codes = errorCodes(error.error);
  if (error.status === 400) {
    const known = codes.map((c) => REQUIREMENTS[c]).find(Boolean);
    return { kind: 'invalid', message: known ?? CASE_MESSAGES.invalid };
  }
  if (error.status === 404) return { kind: 'not-found' };
  if (error.status === 410) return { kind: 'shredded' };
  if (error.status === 409) {
    const refused = codes.find((c) => REFUSALS[c]);
    if (refused) return { kind: 'refused', code: refused, message: REFUSALS[refused]! };
    return {
      kind: 'changed',
      message: codes.includes('REPORT_CLOSED') ? CASE_MESSAGES.closed : CASE_MESSAGES.changed,
    };
  }
  return { kind: 'other' };
}

/** Textos do envio de mensagem da equipe (feature 012, R6), na voz do design system. */
export const MESSAGE_TEXTS = {
  invalid: 'A mensagem não foi aceita. Revise o texto e tente de novo.',
  closed:
    'A denúncia foi encerrada e a mensagem não foi enviada. O texto que você escreveu continua no campo.',
} as const;

/**
 * Recusa do envio de mensagem (o rascunho nunca se perde):
 * - `invalid` (400) e `closed` (409; o contrato só tem `REPORT_CLOSED`): mensagem no formulário;
 * - `not-found` (404) e `shredded` (410): a página descarta tudo;
 * - `other`: o errorInterceptor já mostrou a mensagem padrão (403, 503, 5xx, rede).
 */
export type MessageFailure =
  | { readonly kind: 'invalid' | 'closed'; readonly message: string }
  | { readonly kind: 'not-found' | 'shredded' | 'other' };

export function classifyMessageError(error: unknown): MessageFailure {
  if (!(error instanceof HttpErrorResponse)) return { kind: 'other' };
  switch (error.status) {
    case 400:
      return { kind: 'invalid', message: MESSAGE_TEXTS.invalid };
    case 409:
      return { kind: 'closed', message: MESSAGE_TEXTS.closed };
    case 404:
      return { kind: 'not-found' };
    case 410:
      return { kind: 'shredded' };
    default:
      return { kind: 'other' };
  }
}
