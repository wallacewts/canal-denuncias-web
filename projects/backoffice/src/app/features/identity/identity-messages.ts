import { HttpErrorResponse } from '@angular/common/http';
import { errorCodes } from '@canal/shared/http';
import type { RevealRequestStatus, RevealRequestSummary } from './identity.types';

/** Limites da justificativa no contrato (IDV-02). */
export const JUSTIFICATION_MIN = 50;
export const JUSTIFICATION_MAX = 2_000;

export const REVEAL_STATUS_LABELS: Record<RevealRequestStatus, string> = {
  PENDING: 'Pendente',
  APPROVED: 'Aprovado',
  REJECTED: 'Rejeitado',
  EXPIRED: 'Expirado',
};

/** Rótulo do status; um status que o contrato ainda não tem aparece pelo próprio código. */
export const revealStatusLabel = (status: RevealRequestStatus): string =>
  REVEAL_STATUS_LABELS[status] ?? status;

/** Textos da revelação (feature 015, R7 a R11), na voz do design system. Nunca citam a identidade revelada. */
export const IDENTITY_TEXTS = {
  alreadyPending: 'Já existe um pedido pendente para esta denúncia. A tela foi atualizada.',
  withoutIdentity: 'Esta denúncia não tem identificação.',
  invalidJustification: 'A justificativa não foi aceita. Revise o texto e tente de novo.',
  expired: 'A janela de visualização terminou. A tela foi atualizada.',
  notApproved: 'Este pedido não está aprovado. A tela foi atualizada.',
  requestNotFound: 'Pedido não encontrado. A tela foi atualizada.',
  serviceUnavailable: 'O serviço de identidade está indisponível. Tente de novo em alguns minutos.',
  windowEnded: 'A janela de visualização terminou. A identidade foi retirada da tela.',
  requested: 'Pedido enviado. Aguarde a decisão do DPO.',
  shown: 'Identidade exibida.',
  alreadyDecided: 'Este pedido já foi decidido. A lista foi atualizada.',
  cannotDecide: 'Você não pode decidir este pedido.',
  decisionNotFound: 'Pedido não encontrado ou sem acesso. A lista foi atualizada.',
  decisionShredded: 'A denúncia deste pedido foi expurgada. A lista foi atualizada.',
  approved: 'Pedido aprovado.',
  rejected: 'Pedido rejeitado.',
} as const;

/**
 * Estado da aba "Identidade", derivado só da lista da API e da hora da API (R7): algum pendente (de qualquer pessoa)
 * esconde o formulário; o pedido próprio aprovado dentro da janela oferece "Mostrar identidade"; senão, formulário.
 */
export type IdentityView =
  | { readonly kind: 'pending' | 'approved'; readonly request: RevealRequestSummary }
  | { readonly kind: 'open' };

export function identityView(
  items: readonly RevealRequestSummary[],
  serverNow: number,
): IdentityView {
  const pending = items.find((r) => r.status === 'PENDING');
  if (pending) return { kind: 'pending', request: pending };
  const approved = items.find(
    (r) =>
      r.requestedByMe &&
      r.status === 'APPROVED' &&
      r.expiresAt !== null &&
      Date.parse(r.expiresAt) > serverNow,
  );
  return approved ? { kind: 'approved', request: approved } : { kind: 'open' };
}

/** Tempo restante da janela ("29 min 41 s"), arredondado para cima ao segundo. */
export function remainingText(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1_000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return minutes > 0 ? `${minutes} min ${seconds} s` : `${seconds} s`;
}

interface Gone {
  readonly kind: 'not-found' | 'shredded' | 'other';
}

/**
 * Recusa do pedido: `pending` (409 já pendente; a lista é relida), `refused` (409 sem identificação, 400; o texto fica),
 * `not-found`/`shredded` (a página descarta tudo), `other` (o errorInterceptor avisou).
 */
export type RequestFailure =
  { readonly kind: 'pending' | 'refused'; readonly message: string } | Gone;

export function classifyRequestError(error: unknown): RequestFailure {
  if (!(error instanceof HttpErrorResponse)) return { kind: 'other' };
  const codes = errorCodes(error.error);
  switch (error.status) {
    case 400:
      return { kind: 'refused', message: IDENTITY_TEXTS.invalidJustification };
    case 409:
      return codes.includes('REPORT_WITHOUT_IDENTITY')
        ? { kind: 'refused', message: IDENTITY_TEXTS.withoutIdentity }
        : { kind: 'pending', message: IDENTITY_TEXTS.alreadyPending };
    case 404:
      return { kind: 'not-found' };
    case 410:
      return { kind: 'shredded' };
    default:
      return { kind: 'other' };
  }
}

/**
 * Recusa da identidade: `stale` (janela vencida, não aprovado, pedido não encontrado; a identidade some e a lista é
 * relida), `refused` (serviço indisponível), `shredded` (a página descarta tudo), `other` (o errorInterceptor avisou).
 * O 404 aqui é do pedido (inexistente ou de outra pessoa), não da denúncia.
 */
export type RevealFailure =
  | { readonly kind: 'stale' | 'refused'; readonly message: string }
  | { readonly kind: 'shredded' | 'other' };

export function classifyRevealError(error: unknown): RevealFailure {
  if (!(error instanceof HttpErrorResponse)) return { kind: 'other' };
  const codes = errorCodes(error.error);
  if (error.status === 403 && codes.includes('REVEAL_EXPIRED'))
    return { kind: 'stale', message: IDENTITY_TEXTS.expired };
  if (error.status === 403 && codes.includes('REVEAL_NOT_APPROVED'))
    return { kind: 'stale', message: IDENTITY_TEXTS.notApproved };
  if (error.status === 404) return { kind: 'stale', message: IDENTITY_TEXTS.requestNotFound };
  if (error.status === 503) return { kind: 'refused', message: IDENTITY_TEXTS.serviceUnavailable };
  if (error.status === 410) return { kind: 'shredded' };
  return { kind: 'other' };
}

/**
 * Recusa da decisão do DPO: `reload` (já decidido, não encontrado, expurgado; a fila é relida), `forbidden` (403: o
 * pedido é da própria pessoa; os botões somem), `other` (o errorInterceptor avisou).
 */
export type DecisionFailure =
  { readonly kind: 'reload' | 'forbidden'; readonly message: string } | { readonly kind: 'other' };

export function classifyDecisionError(error: unknown): DecisionFailure {
  if (!(error instanceof HttpErrorResponse)) return { kind: 'other' };
  switch (error.status) {
    case 409:
      return { kind: 'reload', message: IDENTITY_TEXTS.alreadyDecided };
    case 403:
      return { kind: 'forbidden', message: IDENTITY_TEXTS.cannotDecide };
    case 404:
      return { kind: 'reload', message: IDENTITY_TEXTS.decisionNotFound };
    case 410:
      return { kind: 'reload', message: IDENTITY_TEXTS.decisionShredded };
    default:
      return { kind: 'other' };
  }
}
