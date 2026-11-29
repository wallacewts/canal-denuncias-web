// Trilha de auditoria simulada (AUDIT-06 e AUDIT-07 da API), conforme
// specs/011-backoffice-audit-trail/contracts/mock-audit-api.md e openapi/admin.json. Só para desenvolvimento e e2e:
// o build dos apps nunca importa este arquivo.
import { currentSession } from './auth.mjs';

const LOGS = '/api/admin/v1/audit-logs';
const VERIFY = `${LOGS}/verification`;
const TOTAL = 120;
const LAST_AT = Date.UTC(2026, 10, 27, 12, 0, 0);
const STEP_MS = 30 * 60_000;

const UUID =
  /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
const RESOURCE_ID = /^[A-Za-z0-9_.:-]{1,64}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const CURSOR = /^SIMULADA\.(\d{1,19})$/;
const PARAMS = new Set([
  'actorUserId',
  'action',
  'resourceType',
  'resourceId',
  'from',
  'to',
  'limit',
  'after',
]);

/** Catálogos da API (`audit-action.enum.ts`), cópia só para validar os filtros do simulador. */
const ACTIONS = new Set([
  'AUTH_SIGNED_IN',
  'AUTH_LOGIN_FAILED',
  'AUTH_SIGNED_OUT',
  'AUTH_MFA_ENROLLED',
  'AUTH_MFA_FAILED',
  'AUTH_RECOVERY_CODE_USED',
  'AUTH_PASSWORD_CHANGED',
  'AUTH_PASSWORD_CHANGE_FAILED',
  'AUTH_SESSION_REVOKED',
  'USER_CREATED',
  'USER_UPDATED',
  'USER_STATUS_CHANGED',
  'USER_ROLES_CHANGED',
  'USER_MFA_RESET',
  'ACCESS_DENIED',
  'CATEGORY_CREATED',
  'CATEGORY_UPDATED',
  'SETTING_UPDATED',
  'REPORT_CREATED',
  'REPORT_LIST_VIEWED',
  'REPORT_VIEWED',
  'REPORT_STATUS_CHANGED',
  'REPORT_PRIORITY_CHANGED',
  'REPORT_ASSIGNED',
  'REPORT_UNASSIGNED',
  'REPORT_ACCESS_BLOCKED',
  'REPORT_ACCESS_UNBLOCKED',
  'REPORT_ACCESS_BLOCKS_VIEWED',
  'INTERNAL_NOTE_CREATED',
  'INTERNAL_NOTES_VIEWED',
  'REPORTER_ACCESS_GRANTED',
  'REPORTER_ACCESS_DENIED',
  'REPORTER_REPORT_VIEWED',
  'MESSAGE_SENT',
  'MESSAGES_VIEWED',
  'ATTACHMENT_UPLOADED',
  'ATTACHMENT_REJECTED',
  'ATTACHMENT_DOWNLOADED',
  'ATTACHMENT_INTEGRITY_FAILED',
  'ATTACHMENTS_VIEWED',
  'IDENTITY_REVEAL_REQUESTED',
  'IDENTITY_REVEAL_APPROVED',
  'IDENTITY_REVEAL_REJECTED',
  'IDENTITY_REVEALED',
  'IDENTITY_SEALED',
  'IDENTITY_DECRYPTED',
  'IDENTITY_REVEAL_REQUESTS_VIEWED',
  'LEGAL_HOLD_CHANGED',
  'LEGAL_HOLD_VIEWED',
  'REPORT_SHREDDED',
  'RETENTION_RUN',
  'RETENTION_CLEANUP_RUN',
  'KEYS_REWRAPPED',
  'KEYS_REWRAP_RUN',
  'AUDIT_LOG_VIEWED',
  'AUDIT_CHAIN_VERIFIED',
  'AUDIT_LOG_PURGED',
  'REPORTING_VIEWED',
  'REPORTING_EXPORTED',
]);
const RESOURCE_TYPES = new Set([
  'user',
  'session',
  'category',
  'setting',
  'report',
  'message',
  'attachment',
  'identity',
  'internal_note',
  'kek',
  'audit_log',
  'reporting',
  'system',
]);

/** Pessoas da equipe que aparecem como ator (UUIDs fixos, para os filtros do e2e). */
export const AUDIT_ACTORS = {
  auditora: '0193a7b0-0000-7000-8000-0000000000a1',
  gestora: '0193a7b0-0000-7000-8000-0000000000a2',
  admin: '0193a7b0-0000-7000-8000-0000000000a3',
  analista: '0193a7b0-0000-7000-8000-0000000000a4',
  dpo: '0193a7b0-0000-7000-8000-0000000000a5',
};
/** Denúncia simulada que aparece como recurso (existe em reports.mjs). */
export const REPORT_RESOURCE_ID = '0193a7b0-0000-7000-8000-000000000001';
const MESSAGE_ID = '0193a7b0-0000-7000-8000-0000000000c1';
const USER_ID = '0193a7b0-0000-7000-8000-0000000000b1';

const staff = (actorUserId, rest) => ({ actorType: 'STAFF', actorUserId, ...rest });
const reporter = (rest) => ({ actorType: 'REPORTER', actorUserId: null, ...rest });
const system = (rest) => ({ actorType: 'SYSTEM', actorUserId: null, ...rest });

/** Dez formatos de registro, repetidos em ciclo (metadata nos formatos de `audit-metadata.schemas.ts`). */
const KINDS = [
  (i) =>
    staff(AUDIT_ACTORS.analista, {
      action: 'AUTH_LOGIN_FAILED',
      resourceType: 'session',
      resourceId: null,
      result: 'FAILURE',
      metadata: { reason: 'BAD_CREDENTIALS', locked: i % 20 === 0 },
    }),
  () =>
    staff(AUDIT_ACTORS.auditora, {
      action: 'AUTH_SIGNED_IN',
      resourceType: 'session',
      resourceId: null,
      result: 'SUCCESS',
      metadata: { method: 'password' },
    }),
  () =>
    staff(AUDIT_ACTORS.gestora, {
      action: 'REPORT_VIEWED',
      resourceType: 'report',
      resourceId: REPORT_RESOURCE_ID,
      result: 'SUCCESS',
      metadata: null,
    }),
  () =>
    reporter({
      action: 'REPORTER_ACCESS_GRANTED',
      resourceType: 'report',
      resourceId: REPORT_RESOURCE_ID,
      result: 'SUCCESS',
      metadata: null,
    }),
  () =>
    staff(AUDIT_ACTORS.gestora, {
      action: 'REPORT_STATUS_CHANGED',
      resourceType: 'report',
      resourceId: REPORT_RESOURCE_ID,
      result: 'SUCCESS',
      metadata: { from: 'RECEIVED', to: 'IN_TRIAGE' },
    }),
  () =>
    system({
      action: 'RETENTION_RUN',
      resourceType: 'system',
      resourceId: null,
      result: 'SUCCESS',
      metadata: null,
    }),
  () =>
    staff(AUDIT_ACTORS.admin, {
      action: 'USER_ROLES_CHANGED',
      resourceType: 'user',
      resourceId: USER_ID,
      result: 'SUCCESS',
      metadata: { before: ['ANALYST'], after: ['ANALYST', 'AUDITOR'] },
    }),
  () =>
    reporter({
      action: 'MESSAGE_SENT',
      resourceType: 'message',
      resourceId: MESSAGE_ID,
      result: 'SUCCESS',
      metadata: { reportId: REPORT_RESOURCE_ID },
    }),
  () =>
    staff(AUDIT_ACTORS.dpo, {
      action: 'REPORT_LIST_VIEWED',
      resourceType: 'report',
      resourceId: null,
      result: 'SUCCESS',
      metadata: { filters: { status: 'RECEIVED', overdue: true }, count: 12 },
    }),
  () =>
    staff(AUDIT_ACTORS.analista, {
      action: 'ACCESS_DENIED',
      resourceType: 'report',
      resourceId: REPORT_RESOURCE_ID,
      result: 'DENIED',
      metadata: { codes: ['reports.triage', 'reports.treat'], reason: 'OUT_OF_SCOPE' },
    }),
];

function record(i) {
  const base = KINDS[i % KINDS.length](i);
  const isStaff = base.actorType === 'STAFF';
  return {
    id: String(i),
    occurredAt: new Date(LAST_AT - (TOTAL - i) * STEP_MS).toISOString(),
    ...base,
    ip: isStaff ? `198.51.100.${i % 250}` : null,
    userAgent: isStaff ? 'Mozilla/5.0 (X11; Linux x86_64) SIMULADA' : null,
  };
}

/** Registros do mais recente ao mais antigo. O 7 é de denunciante com IP: a tela nunca pode mostrar (FR-004). */
const RECORDS = Array.from({ length: TOTAL }, (_, n) => record(TOTAL - n)).map((r) =>
  r.id === '7' ? { ...r, ip: '203.0.113.77', userAgent: 'SIMULADA-UA' } : r,
);

const VERIFICATIONS = {
  ok: { ok: true, checked: TOTAL, firstBrokenId: null, anchoredAt: null },
  slow: { ok: true, checked: TOTAL, firstBrokenId: null, anchoredAt: null },
  broken: { ok: false, checked: 41, firstBrokenId: '42', anchoredAt: null },
  anchored: { ok: true, checked: 80, firstBrokenId: null, anchoredAt: '41' },
};

const validDate = (v) => ISO.test(v) && !Number.isNaN(Date.parse(v));

/**
 * Trata as rotas da trilha. Devolve false se a rota não for dela.
 * `helpers`: { json, apiError, scenario }.
 */
export async function handleAudit(req, res, url, auth, helpers) {
  const { json, apiError, scenario } = helpers;
  const path = url.pathname;
  const isList = path === LOGS && req.method === 'GET';
  const isVerify = path === VERIFY && req.method === 'POST';
  if (!isList && !isVerify) return false;
  const noStore = { 'Cache-Control': 'no-store' };
  const fail = (status, error, message, extra = {}) => (
    json(res, status, { ...apiError(status, error, message), ...extra }, noStore),
    true
  );

  const cur = currentSession(req, auth);
  if (!cur || cur.s.mfa !== 'verified') return fail(401, 'Unauthorized', 'Não autenticado.');
  if (!cur.acc.abilities.includes('audit.read'))
    return fail(403, 'Forbidden', 'Acesso negado.', { code: 'ACCESS_DENIED' });

  if (isVerify) {
    const mode = scenario.verification ?? 'ok';
    if (mode === 'error') return fail(500, 'Internal Server Error', 'Erro interno.');
    if (mode === 'slow') await new Promise((r) => setTimeout(r, 1500));
    return (json(res, 200, VERIFICATIONS[mode] ?? VERIFICATIONS.ok, noStore), true);
  }

  if (scenario.audit === 'error') return fail(500, 'Internal Server Error', 'Erro interno.');
  const q = (k) => url.searchParams.get(k);
  const limit = q('limit') === null ? 50 : Number(q('limit'));
  const cursorId = q('after') === null ? null : CURSOR.exec(q('after'))?.[1];
  const invalid =
    [...url.searchParams.keys()].some((k) => !PARAMS.has(k)) ||
    (q('actorUserId') !== null && !UUID.test(q('actorUserId'))) ||
    (q('action') !== null && !ACTIONS.has(q('action'))) ||
    (q('resourceType') !== null && !RESOURCE_TYPES.has(q('resourceType'))) ||
    (q('resourceId') !== null && !RESOURCE_ID.test(q('resourceId'))) ||
    (q('from') !== null && !validDate(q('from'))) ||
    (q('to') !== null && !validDate(q('to'))) ||
    (q('from') !== null && q('to') !== null && Date.parse(q('from')) > Date.parse(q('to'))) ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    cursorId === undefined;
  // Mensagem fixa, sem ecoar o valor recebido (como a API).
  if (invalid) return fail(400, 'Bad Request', 'Requisição inválida.');
  if (scenario.audit === 'empty')
    return (json(res, 200, { items: [], nextCursor: null }, noStore), true);

  const from = q('from') === null ? null : Date.parse(q('from'));
  const to = q('to') === null ? null : Date.parse(q('to'));
  const matching = RECORDS.filter(
    (r) =>
      (q('actorUserId') === null || r.actorUserId === q('actorUserId')) &&
      (q('action') === null || r.action === q('action')) &&
      (q('resourceType') === null || r.resourceType === q('resourceType')) &&
      (q('resourceId') === null || r.resourceId === q('resourceId')) &&
      (from === null || Date.parse(r.occurredAt) >= from) &&
      (to === null || Date.parse(r.occurredAt) <= to) &&
      (cursorId === null || Number(r.id) < Number(cursorId)),
  );
  const items = matching.slice(0, limit);
  const more = matching.length > limit;
  return (
    json(
      res,
      200,
      { items, nextCursor: more ? `SIMULADA.${items[items.length - 1].id}` : null },
      noStore,
    ),
    true
  );
}
