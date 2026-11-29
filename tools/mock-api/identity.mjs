// Revelação da identidade simulada (IDV-02 a IDV-06 da API), conforme specs/015-backoffice-attachments-identity/
// contracts/mock-api.md e openapi/admin.json. Só para desenvolvimento e e2e: o build dos apps nunca importa este arquivo.
// Justificativas e identidades nunca vão para log.
import { randomUUID } from 'node:crypto';
import { ACCOUNTS, currentSession, now } from './auth.mjs';
import { activeBlock } from './case-rules.mjs';
import { inScope, reportsOf } from './reports.mjs';

const ADMIN = '/api/admin/v1';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CURSOR = /^SIMULADA\.([0-9a-f-]{36})$/;
const STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED'];
const MINUTE = 60_000;
const reqId = (i) => `0193a7b0-0000-7000-8004-${String(i).padStart(12, '0')}`;

/** Identidade simulada de cada denúncia com identificação (o cofre real fica no serviço isolado, D24). */
export const IDENTITY = {
  name: 'Pessoa Identificada SIMULADA',
  jobTitle: 'Cargo SIMULADO',
  contact: 'contato.SIMULADA@exemplo.test',
};

const person = (acc) => ({ id: acc.id, name: acc.name });

/** Janela da aprovação: `revealWindowSeconds` do cenário ou o parâmetro `identityReveal.windowMinutes` (30). */
function windowMs(auth, scenario) {
  const seconds = Number(scenario.revealWindowSeconds);
  if (Number.isFinite(seconds) && seconds > 0) return seconds * 1_000;
  return (auth.catalog?.settings['identityReveal.windowMinutes']?.value ?? 30) * MINUTE;
}

/**
 * Pedidos da sessão, semeados uma vez: denúncia 6 com um pendente da "Analista Ocupada" (para o DPO decidir); 10 com um
 * aprovado da Gestora em vigor e um rejeitado antigo. Cenário `revealQueue: many` acrescenta 45 decididos na 6.
 */
function revealsOf(auth, scenario) {
  if (auth.reveals) return auth.reveals;
  const t = now(auth);
  const acc = (email) => auth.accounts.get(email.toLowerCase());
  const analyst = person(acc(ACCOUNTS.analistaComDenuncias));
  const manager = person(acc(ACCOUNTS.gestora));
  const dpo = person(acc(ACCOUNTS.dpo));
  const rid = (n) => `0193a7b0-0000-7000-8000-${String(n).padStart(12, '0')}`;
  const iso = (ms) => new Date(ms).toISOString();
  auth.reveals = [
    {
      id: reqId(1),
      reportId: rid(10),
      requestedBy: manager,
      justification:
        'Justificativa antiga SIMULADA: confirmar o vínculo do denunciante com o setor citado.',
      status: 'REJECTED',
      createdAt: iso(t - 3 * 1_440 * MINUTE),
      decidedBy: dpo,
      decidedAt: iso(t - 2 * 1_440 * MINUTE),
      expiresAt: null,
    },
    {
      id: reqId(2),
      reportId: rid(6),
      requestedBy: analyst,
      justification:
        'Justificativa SIMULADA: o relato cita um sistema que só três pessoas acessam e precisamos ouvir quem denunciou.',
      status: 'PENDING',
      createdAt: iso(t - 120 * MINUTE),
      decidedBy: null,
      decidedAt: null,
      expiresAt: null,
    },
    {
      id: reqId(3),
      reportId: rid(10),
      requestedBy: manager,
      justification:
        'Justificativa SIMULADA aprovada: é preciso confirmar a identidade para proteger o denunciante de retaliação.',
      status: 'APPROVED',
      createdAt: iso(t - 60 * MINUTE),
      decidedBy: dpo,
      decidedAt: iso(t - MINUTE),
      expiresAt: iso(t + windowMs(auth, scenario)),
    },
  ];
  if (scenario.revealQueue === 'many')
    for (let i = 0; i < 45; i++)
      auth.reveals.push({
        id: reqId(100 + i),
        reportId: rid(6),
        requestedBy: analyst,
        justification: `Justificativa ${i + 1} SIMULADA com o tamanho mínimo exigido pela API para o pedido.`,
        status: 'REJECTED',
        createdAt: iso(t - (45 - i) * 1_440 * MINUTE - 240 * MINUTE),
        decidedBy: dpo,
        decidedAt: iso(t - (45 - i) * 1_440 * MINUTE),
        expiresAt: null,
      });
  auth.reveals.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return auth.reveals;
}

/** Status efetivo: aprovado com a janela vencida é `EXPIRED` (contrato, §2). */
const effective = (r, t) =>
  r.status === 'APPROVED' && r.expiresAt && Date.parse(r.expiresAt) <= t ? 'EXPIRED' : r.status;

const summary = (r, t, actor) => ({
  id: r.id,
  status: effective(r, t),
  requestedByMe: r.requestedBy.id === actor.id,
  createdAt: r.createdAt,
  decidedAt: r.decidedAt,
  expiresAt: r.expiresAt,
});

const forDecision = (r, t, actor, report) => ({
  id: r.id,
  status: effective(r, t),
  report: {
    id: report.id,
    protocol: report.protocol,
    category: { code: report.category.code, name: report.category.name },
  },
  requestedBy: r.requestedBy,
  createdAt: r.createdAt,
  justification: report.shredded ? null : r.justification,
  decidedBy: r.decidedBy,
  decidedAt: r.decidedAt,
  expiresAt: r.expiresAt,
  canDecide: effective(r, t) === 'PENDING' && r.requestedBy.id !== actor.id,
});

const onlyKeys = (body, keys) =>
  typeof body === 'object' &&
  body !== null &&
  !Array.isArray(body) &&
  Object.keys(body).every((k) => keys.includes(k));

/**
 * Rotas da revelação da identidade. Devolve false se a rota não for dela.
 * `helpers`: { json, apiError, readBody, scenario }.
 */
export async function handleIdentity(req, res, url, auth, helpers) {
  const { json, apiError, readBody, scenario } = helpers;
  const path = url.pathname;
  let route = null;
  let reportId = null;
  let requestId = null;
  const byReport = /^\/api\/admin\/v1\/reports\/([^/]+)\/identity-reveal-requests$/.exec(path);
  const decision =
    /^\/api\/admin\/v1\/identity-reveal-requests\/([^/]+)\/(approval|rejection|identity)$/.exec(
      path,
    );
  if (byReport && (req.method === 'GET' || req.method === 'POST')) {
    route = `${req.method} report`;
    reportId = byReport[1];
  } else if (path === `${ADMIN}/identity-reveal-requests` && req.method === 'GET')
    route = 'GET queue';
  else if (decision) {
    requestId = decision[1];
    route = `${req.method} ${decision[2]}`;
    if (!['POST approval', 'POST rejection', 'GET identity'].includes(route)) return false;
  } else return false;

  const t = now(auth);
  // O front conta a janela pela hora da API (R9): o Date acompanha o relógio simulado.
  const headers = { 'Cache-Control': 'no-store', Date: new Date(t).toUTCString() };
  const fail = (status, error, message, extra = {}) => (
    json(res, status, { ...apiError(status, error, message), ...extra }, headers),
    true
  );
  const ok = (status, body) => (json(res, status, body, headers), true);
  const denied = () => fail(403, 'Forbidden', 'Acesso negado.', { code: 'ACCESS_DENIED' });
  const badRequest = () => fail(400, 'Bad Request', 'Requisição inválida.');
  const notFound = (message = 'Não encontrado.') => fail(404, 'Not Found', message);
  const shredded = () => fail(410, 'Gone', 'Conteúdo expurgado.', { code: 'REPORT_SHREDDED' });

  const cur = currentSession(req, auth);
  if (!cur || cur.s.mfa !== 'verified') return fail(401, 'Unauthorized', 'Não autenticado.');
  const actor = cur.acc;
  const ability = ['GET queue', 'POST approval', 'POST rejection'].includes(route)
    ? 'identity.approve'
    : 'identity.request';
  if (!actor.abilities.includes(ability)) return denied();

  const reports = reportsOf(auth);
  const reveals = revealsOf(auth, scenario);

  if (route === 'POST report' || route === 'GET report') {
    if (!UUID.test(reportId)) return badRequest();
    const report = reports.find((r) => r.id === reportId);
    if (!report || !inScope(actor)(report)) return notFound('Denúncia não encontrada.');
    if (report.shredded) return shredded();
    const ofReport = reveals.filter((r) => r.reportId === reportId);
    if (route === 'GET report') {
      const items = [...ofReport]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 100)
        .map((r) => summary(r, t, actor));
      return ok(200, { items });
    }
    let body;
    try {
      body = JSON.parse((await readBody(req)) || 'null'); // nunca registrado em log
    } catch {
      return badRequest();
    }
    const text = body?.justification;
    if (
      !onlyKeys(body, ['justification']) ||
      typeof text !== 'string' ||
      text.length < 50 ||
      text.length > 2_000 ||
      text.trim().length === 0
    )
      return badRequest();
    if (!report.hasIdentity)
      return fail(409, 'Conflict', 'Conflito.', { code: 'REPORT_WITHOUT_IDENTITY' });
    if (ofReport.some((r) => effective(r, t) === 'PENDING'))
      return fail(409, 'Conflict', 'Conflito.', { code: 'REVEAL_REQUEST_PENDING' });
    const created = {
      id: randomUUID(),
      reportId,
      requestedBy: person(actor),
      justification: text,
      status: 'PENDING',
      createdAt: new Date(t).toISOString(),
      decidedBy: null,
      decidedAt: null,
      expiresAt: null,
    };
    reveals.push(created);
    return ok(201, summary(created, t, actor));
  }

  if (route === 'GET queue') {
    if (scenario.revealQueue === 'error')
      return fail(500, 'Internal Server Error', 'Erro interno.');
    const q = (k) => url.searchParams.get(k);
    const status = q('status');
    const limit = q('limit') === null ? 20 : Number(q('limit'));
    if (status !== null && !STATUSES.includes(status)) return badRequest();
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) return badRequest();
    const visible = reveals.filter((r) => {
      const report = reports.find((x) => x.id === r.reportId);
      return (
        report && !activeBlock(report, actor.id) && (status === null || effective(r, t) === status)
      );
    });
    let start = 0;
    if (q('after') !== null) {
      const cursorId = CURSOR.exec(q('after'))?.[1];
      const index = cursorId ? visible.findIndex((r) => r.id === cursorId) : -1;
      if (index < 0) return badRequest();
      start = index + 1;
    }
    const page = visible.slice(start, start + limit);
    const more = start + limit < visible.length;
    return ok(200, {
      items: page.map((r) =>
        forDecision(
          r,
          t,
          actor,
          reports.find((x) => x.id === r.reportId),
        ),
      ),
      nextCursor: more ? `SIMULADA.${page.at(-1).id}` : null,
    });
  }

  if (!UUID.test(requestId)) return badRequest();
  const found = reveals.find((r) => r.id === requestId);
  const report = found && reports.find((x) => x.id === found.reportId);

  if (route === 'GET identity') {
    if (!found || found.requestedBy.id !== actor.id || !inScope(actor)(report))
      return notFound('Pedido não encontrado.');
    if (report.shredded) return shredded();
    const status = effective(found, t);
    if (status === 'EXPIRED') {
      found.status = 'EXPIRED';
      return fail(403, 'Forbidden', 'Janela encerrada.', { code: 'REVEAL_EXPIRED' });
    }
    if (status !== 'APPROVED')
      return fail(403, 'Forbidden', 'Pedido não aprovado.', { code: 'REVEAL_NOT_APPROVED' });
    if (scenario.identityService === 'unavailable')
      return fail(503, 'Service Unavailable', 'Serviço indisponível.', {
        code: 'IDENTITY_SERVICE_UNAVAILABLE',
      });
    return ok(200, { ...IDENTITY, expiresAt: found.expiresAt });
  }

  // Aprovação e rejeição (DPO): quatro olhos e um único pendente decidido.
  if (!found || activeBlock(report, actor.id)) return notFound('Pedido não encontrado.');
  if (found.requestedBy.id === actor.id) return denied();
  if (report.shredded) return shredded();
  if (effective(found, t) !== 'PENDING')
    return fail(409, 'Conflict', 'Conflito.', { code: 'REVEAL_ALREADY_DECIDED' });
  found.status = route === 'POST approval' ? 'APPROVED' : 'REJECTED';
  found.decidedBy = person(actor);
  found.decidedAt = new Date(t).toISOString();
  found.expiresAt =
    route === 'POST approval' ? new Date(t + windowMs(auth, scenario)).toISOString() : null;
  return ok(200, summary(found, t, actor));
}
