import type { ApiBody } from '@canal/shared/api/public';
import type {
  reporterMeControllerReport,
  TrackingSessionsControllerOpen$Params,
  trackingSessionsControllerOpen,
} from '@canal/shared/api/public/tracking';
import {
  hasExactKeys,
  InvalidTrackingResponseError,
  isDate,
  isFilledText,
  isOneOf,
  isRecord,
} from './tracking-validation';

/**
 * Tipos da abertura do acesso e do andamento, derivados do cliente gerado de `openapi/public.json` (PUB-01 e PUB-03 da
 * API, feature 010; T037 da feature 003): nenhum formato de resposta escrito à mão. Os validadores conferem cada
 * resposta em tempo de execução, com as chaves exatas do contrato.
 */

/** Corpo de `POST /api/public/v1/tracking/sessions`. Só no corpo, nunca na URL. */
export type AccessRequest = TrackingSessionsControllerOpen$Params['body'];

type AccessGrantBody = ApiBody<typeof trackingSessionsControllerOpen>;

/** Acesso aberto: credencial opaca de 15 minutos, sem renovação, e o instante em que expira. */
export type AccessGrant = Omit<AccessGrantBody, 'expiresAt'> & { readonly expiresAt: Date };

/** Resposta de `GET /api/public/v1/me/report`: status e desfecho em código, só datas. */
export type TrackingReport = ApiBody<typeof reporterMeControllerReport>;
export type PublicStatus = TrackingReport['status'];
export type Outcome = NonNullable<TrackingReport['outcome']>;
export type TimelineEntry = TrackingReport['timeline'][number];

/** Um item por código do contrato: o compilador reprova se o contrato ganhar ou perder um valor. */
const PUBLIC_STATUS_SET: Record<PublicStatus, true> = {
  RECEIVED: true,
  IN_REVIEW: true,
  AWAITING_REPORTER: true,
  CLOSED: true,
  CONCLUDED: true,
};
const OUTCOME_SET: Record<Outcome, true> = {
  SUBSTANTIATED: true,
  PARTIALLY_SUBSTANTIATED: true,
  UNSUBSTANTIATED: true,
};
const PUBLIC_STATUSES = Object.keys(PUBLIC_STATUS_SET) as PublicStatus[];
const OUTCOMES = Object.keys(OUTCOME_SET) as Outcome[];

/** Formato da credencial no contrato (opaca, 256 bits em base64url). O portal não lê o conteúdo. */
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export function toAccessGrant(body: unknown): AccessGrant {
  const fail = () => new InvalidTrackingResponseError('acesso');
  if (!isRecord(body) || !hasExactKeys(body, ['token', 'expiresAt'])) throw fail();
  const { token, expiresAt } = body;
  if (typeof token !== 'string' || !TOKEN.test(token) || typeof expiresAt !== 'string')
    throw fail();
  const date = new Date(expiresAt);
  if (Number.isNaN(date.getTime())) throw fail();
  return { token, expiresAt: date };
}

const REPORT_KEYS = [
  'status',
  'outcome',
  'replyDeadline',
  'category',
  'receivedOn',
  'timeline',
  'canReply',
] as const;

export function toTrackingReport(body: unknown): TrackingReport {
  const fail = () => new InvalidTrackingResponseError('andamento');
  if (!isRecord(body) || !hasExactKeys(body, REPORT_KEYS)) throw fail();
  const { status, outcome, replyDeadline, category, receivedOn, timeline, canReply } = body;
  if (!isOneOf(status, PUBLIC_STATUSES)) throw fail();
  if (!(outcome === null || isOneOf(outcome, OUTCOMES))) throw fail();
  if (!(replyDeadline === null || isDate(replyDeadline))) throw fail();
  if (
    !isRecord(category) ||
    !hasExactKeys(category, ['code', 'name']) ||
    !isFilledText(category['code']) ||
    !isFilledText(category['name'])
  )
    throw fail();
  if (!isDate(receivedOn) || typeof canReply !== 'boolean' || !Array.isArray(timeline))
    throw fail();
  const entries = timeline.map((entry: unknown): TimelineEntry => {
    if (
      !isRecord(entry) ||
      !hasExactKeys(entry, ['on', 'status']) ||
      !isDate(entry['on']) ||
      !isOneOf(entry['status'], PUBLIC_STATUSES)
    )
      throw fail();
    return { on: entry['on'], status: entry['status'] };
  });
  return {
    status,
    outcome,
    replyDeadline,
    category: { code: category['code'], name: category['name'] },
    receivedOn,
    timeline: entries,
    canReply,
  };
}
