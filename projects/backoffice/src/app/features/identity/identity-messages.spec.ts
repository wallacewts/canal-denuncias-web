import { HttpErrorResponse } from '@angular/common/http';
import {
  IDENTITY_TEXTS,
  REVEAL_STATUS_LABELS,
  classifyDecisionError,
  classifyRequestError,
  classifyRevealError,
  identityView,
  remainingText,
} from './identity-messages';
import { NOW, at, revealSummary } from './identity.testing';

const error = (status: number, body: unknown = null) =>
  new HttpErrorResponse({ status, error: body });

/** Identidade (feature 015, R7 a R11): estado da aba, contagem e recusas. */
describe('identity-messages', () => {
  it('estado da aba: pendente (de qualquer pessoa), aprovado em vigor (só o próprio) ou livre', () => {
    expect(identityView([], NOW)).toEqual({ kind: 'open' });
    const pendingOther = revealSummary({ requestedByMe: false });
    expect(identityView([pendingOther], NOW)).toEqual({ kind: 'pending', request: pendingOther });
    const approved = revealSummary({ status: 'APPROVED', decidedAt: at(-1), expiresAt: at(29) });
    expect(identityView([approved], NOW)).toEqual({ kind: 'approved', request: approved });
    expect(identityView([{ ...approved, requestedByMe: false }], NOW)).toEqual({ kind: 'open' });
    expect(identityView([{ ...approved, expiresAt: at(-1) }], NOW)).toEqual({ kind: 'open' });
    expect(identityView([revealSummary({ status: 'REJECTED' })], NOW)).toEqual({ kind: 'open' });
    expect(identityView([revealSummary({ status: 'EXPIRED' })], NOW)).toEqual({ kind: 'open' });
  });

  it('rótulos de status e tempo restante', () => {
    expect(REVEAL_STATUS_LABELS).toEqual({
      PENDING: 'Pendente',
      APPROVED: 'Aprovado',
      REJECTED: 'Rejeitado',
      EXPIRED: 'Expirado',
    });
    expect(remainingText(29 * 60_000 + 41_000)).toBe('29 min 41 s');
    expect(remainingText(41_000)).toBe('41 s');
    expect(remainingText(60_000)).toBe('1 min 0 s');
    expect(remainingText(400)).toBe('1 s');
    expect(remainingText(-5)).toBe('0 s');
  });

  it('recusas do pedido', () => {
    expect(classifyRequestError(error(409, { code: 'REVEAL_REQUEST_PENDING' }))).toEqual({
      kind: 'pending',
      message: IDENTITY_TEXTS.alreadyPending,
    });
    expect(classifyRequestError(error(409, { code: 'REPORT_WITHOUT_IDENTITY' }))).toEqual({
      kind: 'refused',
      message: IDENTITY_TEXTS.withoutIdentity,
    });
    expect(classifyRequestError(error(400))).toEqual({
      kind: 'refused',
      message: IDENTITY_TEXTS.invalidJustification,
    });
    expect(classifyRequestError(error(404))).toEqual({ kind: 'not-found' });
    expect(classifyRequestError(error(410))).toEqual({ kind: 'shredded' });
    expect(classifyRequestError(error(503))).toEqual({ kind: 'other' });
  });

  it('recusas da identidade', () => {
    expect(classifyRevealError(error(403, { code: 'REVEAL_EXPIRED' }))).toEqual({
      kind: 'stale',
      message: IDENTITY_TEXTS.expired,
    });
    expect(classifyRevealError(error(403, { code: 'REVEAL_NOT_APPROVED' }))).toEqual({
      kind: 'stale',
      message: IDENTITY_TEXTS.notApproved,
    });
    expect(classifyRevealError(error(404))).toEqual({
      kind: 'stale',
      message: IDENTITY_TEXTS.requestNotFound,
    });
    expect(classifyRevealError(error(503, { code: 'IDENTITY_SERVICE_UNAVAILABLE' }))).toEqual({
      kind: 'refused',
      message: IDENTITY_TEXTS.serviceUnavailable,
    });
    expect(classifyRevealError(error(410))).toEqual({ kind: 'shredded' });
    expect(classifyRevealError(error(403))).toEqual({ kind: 'other' });
  });

  it('recusas da decisão', () => {
    expect(classifyDecisionError(error(409, { code: 'REVEAL_ALREADY_DECIDED' }))).toEqual({
      kind: 'reload',
      message: IDENTITY_TEXTS.alreadyDecided,
    });
    expect(classifyDecisionError(error(403, { code: 'ACCESS_DENIED' }))).toEqual({
      kind: 'forbidden',
      message: IDENTITY_TEXTS.cannotDecide,
    });
    expect(classifyDecisionError(error(404))).toEqual({
      kind: 'reload',
      message: IDENTITY_TEXTS.decisionNotFound,
    });
    expect(classifyDecisionError(error(410))).toEqual({
      kind: 'reload',
      message: IDENTITY_TEXTS.decisionShredded,
    });
    expect(classifyDecisionError(error(503))).toEqual({ kind: 'other' });
  });
});
