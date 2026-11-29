// Gestão do caso simulada (CASE-01 a CASE-07 e CASE-09 da API; mensagens da equipe da feature 012 do front; anexos e
// identidade da feature 015, em staff-attachments.mjs e identity.mjs), conforme specs/008-backoffice-case-handling/contracts/
// mock-case-api.md e openapi/admin.json. Só para desenvolvimento e e2e: o build dos apps nunca importa este arquivo.
// Justificativas, notas e motivos nunca vão para log.
import { randomUUID } from 'node:crypto';
import { currentSession, now } from './auth.mjs';
import {
  CLOSED,
  activeBlock,
  applyTransition,
  canUse,
  caseState,
  findTransition,
  hasTeamMessage,
} from './case-rules.mjs';
import { extraUnmetOf, inScope, reportsOf } from './reports.mjs';
import { handleIdentity } from './identity.mjs';
import { handleStaffAttachments } from './staff-attachments.mjs';
import { listMessages, sendMessage } from './staff-messages.mjs';

/** Perfis que leem denúncias (os de `reports.read` no catálogo), os únicos da lista de bloqueáveis (D93). */
const READER_ROLES = ['COMPLIANCE_MANAGER', 'ANALYST', 'DPO'];

const PREFIX = '/api/admin/v1/reports/';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CURSOR = /^SIMULADA\.([0-9a-f-]{36})$/;
const STATUSES = [
  'RECEIVED',
  'IN_TRIAGE',
  'UNDER_INVESTIGATION',
  'AWAITING_REPORTER',
  'CONCLUDED',
  'INVALID',
  'ARCHIVED',
];
const OUTCOMES = ['SUBSTANTIATED', 'PARTIALLY_SUBSTANTIATED', 'UNSUBSTANTIATED'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

/** Texto livre como a API: 1 a `max` caracteres, não só espaços. */
const isText = (v, max) => typeof v === 'string' && v.length <= max && v.trim().length > 0;
const onlyKeys = (body, keys) =>
  typeof body === 'object' &&
  body !== null &&
  !Array.isArray(body) &&
  Object.keys(body).every((k) => keys.includes(k));

const person = (acc) => ({ id: acc.id, name: acc.name });

/** Notas do cenário `notes: many` (120 na denúncia 1), criadas uma vez por sessão. */
function seedNotes(auth, report, scenario, manager) {
  if (scenario.notes !== 'many' || report.seededNotes || !report.id.endsWith('000000000001'))
    return;
  report.seededNotes = true;
  const t = now(auth);
  for (let i = 0; i < 120; i++)
    report.notes.push({
      id: `0193a7b0-0000-7000-8001-${String(i).padStart(12, '0')}`,
      author: manager,
      createdAt: new Date(t - (120 - i) * 60_000).toISOString(),
      body: `Nota ${i + 1} SIMULADA.`,
    });
}

/**
 * Trata as rotas da gestão do caso. Devolve false se a rota não for dela.
 * `helpers`: { json, apiError, readBody, scenario }.
 */
export async function handleCase(req, res, url, auth, helpers) {
  const { json, apiError, readBody, scenario } = helpers;
  // Feature 015 do front: anexos da equipe e revelação da identidade (módulos próprios, ligados aqui).
  if (await handleStaffAttachments(req, res, url, auth, helpers)) return true;
  if (await handleIdentity(req, res, url, auth, helpers)) return true;
  if (!url.pathname.startsWith(PREFIX)) return false;
  const [reportId, resource, sub, extra] = url.pathname.slice(PREFIX.length).split('/');
  const route = `${req.method} ${resource}${sub ? `/${sub === 'me' ? 'me' : ':userId'}` : ''}`;
  const ROUTES = {
    'POST transitions': 'reports.treat',
    'PUT assignee': 'reports.triage',
    'DELETE assignee': 'reports.triage',
    'GET assignable-users': 'reports.triage',
    'PUT priority': 'reports.triage',
    'GET access-blocks': 'reports.triage',
    'POST access-blocks': 'reports.triage',
    'DELETE access-blocks/:userId': 'reports.triage',
    'POST access-blocks/me': 'reports.read',
    'POST notes': 'reports.treat',
    'GET notes': 'reports.read',
    'GET history': 'reports.read',
    // Feature 012: mensagens da equipe (MSG-03 e MSG-04) e pessoas bloqueáveis (CASE-09).
    'GET messages': 'reports.read',
    'POST messages': 'reports.treat',
    'GET blockable-users': 'reports.triage',
  };
  if (!resource || extra !== undefined || !(route in ROUTES)) return false;

  const noStore = { 'Cache-Control': 'no-store' };
  const fail = (status, error, message, extraBody = {}) => (
    json(res, status, { ...apiError(status, error, message), ...extraBody }, noStore),
    true
  );
  const badRequest = (code) =>
    fail(400, 'Bad Request', 'Requisição inválida.', code ? { code } : {});
  const conflict = (code) => fail(409, 'Conflict', 'Conflito.', { code });
  const ok = (status, body) => (json(res, status, body, noStore), true);
  const noContent = () => (res.writeHead(204, noStore), res.end(), true);

  const cur = currentSession(req, auth);
  if (!cur || cur.s.mfa !== 'verified') return fail(401, 'Unauthorized', 'Não autenticado.');
  const actor = cur.acc;
  const ability = ROUTES[route];
  if (!actor.abilities.includes(ability))
    return fail(403, 'Forbidden', 'Acesso negado.', { code: 'ACCESS_DENIED' });
  if (!UUID.test(reportId) || (sub && sub !== 'me' && !UUID.test(sub))) return badRequest();

  const isWrite = req.method !== 'GET';
  let body = {};
  if (isWrite) {
    const raw = await readBody(req); // nunca registrado em log
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch {
      return badRequest();
    }
  }

  const reports = reportsOf(auth);
  const report = reports.find((r) => r.id === reportId);
  // Mesmo 404 para inexistente, fora do escopo, bloqueado e Analista sem atribuição nas rotas de tratar.
  const reaches =
    report &&
    inScope(actor)(report) &&
    (ability !== 'reports.treat' || canUse(actor, report, 'reports.treat'));
  if (!reaches) return fail(404, 'Not Found', 'Denúncia não encontrada.');

  const extraUnmet = extraUnmetOf(scenario);
  const state = () => caseState(actor, report, extraUnmet);
  const t = now(auth);
  const at = () => new Date(t).toISOString();
  const staff = { type: 'STAFF', user: person(actor) };
  const event = (e) => report.history.push({ at: at(), actor: staff, ...e });
  const accountById = (userId) => [...auth.accounts.values()].find((a) => a.id === userId);
  const shredded = () => fail(410, 'Gone', 'Conteúdo expurgado.', { code: 'REPORT_SHREDDED' });

  // O envio de mensagem não tem `REPORT_CHANGED` no contrato: o cenário `changed` não vale para ele.
  if (isWrite && scenario.caseWrite === 'changed' && route !== 'POST messages') {
    scenario.caseWrite = 'ok';
    if (report.status === 'RECEIVED') applyTransition(report, 'IN_TRIAGE', null, t);
    return conflict('REPORT_CHANGED');
  }
  if (isWrite && scenario.caseWrite === 'unavailable') {
    scenario.caseWrite = 'ok';
    return fail(503, 'Service Unavailable', 'Serviço indisponível.');
  }

  const unassign = () => {
    if (!report.assignedTo) return;
    event({ type: 'UNASSIGNED', user: report.assignedTo });
    report.assignedTo = null;
  };

  switch (route) {
    case 'POST transitions': {
      if (
        !onlyKeys(body, ['to', 'from', 'outcome', 'justification']) ||
        !STATUSES.includes(body.to) ||
        ('from' in body && !STATUSES.includes(body.from)) ||
        ('outcome' in body && !OUTCOMES.includes(body.outcome)) ||
        ('justification' in body && !isText(body.justification, 2_000))
      )
        return badRequest();
      if (body.from && body.from !== report.status) return conflict('REPORT_CHANGED');
      const rule = findTransition(report.status, body.to);
      if (!rule) return conflict('INVALID_TRANSITION');
      if (!canUse(actor, report, rule.ability))
        return fail(403, 'Forbidden', 'Acesso negado.', { code: 'ACCESS_DENIED' });
      if (rule.requires.includes('JUSTIFICATION') && !body.justification)
        return badRequest('JUSTIFICATION_REQUIRED');
      if (rule.requires.includes('OUTCOME') && !body.outcome) return badRequest('OUTCOME_REQUIRED');
      if (!rule.requires.includes('OUTCOME') && body.outcome)
        return badRequest('OUTCOME_NOT_ALLOWED');
      if (rule.assignee && !report.assignedTo) return badRequest('ASSIGNEE_REQUIRED');
      if (rule.message && !hasTeamMessage(report)) return badRequest('REPORTER_MESSAGE_REQUIRED');
      if (body.justification && report.shredded) return shredded();
      const from = report.status;
      applyTransition(report, body.to, body.outcome ?? null, t);
      event({
        type: 'STATUS_CHANGED',
        from,
        to: body.to,
        outcome: body.outcome ?? null,
        justification: body.justification ?? null,
      });
      return ok(200, state());
    }
    case 'GET assignable-users': {
      const items = [...auth.accounts.values()]
        .filter(
          (a) => a.status === 'ACTIVE' && a.roles.includes('ANALYST') && !activeBlock(report, a.id),
        )
        .map(person)
        .sort((a, b) => a.name.localeCompare(b.name));
      return ok(200, { items });
    }
    case 'PUT assignee': {
      if (!onlyKeys(body, ['userId']) || !UUID.test(body.userId ?? '')) return badRequest();
      if (CLOSED.has(report.status)) return conflict('REPORT_CLOSED');
      const target = accountById(body.userId);
      if (!target || target.status !== 'ACTIVE' || !target.roles.includes('ANALYST'))
        return conflict('ASSIGNEE_NOT_ELIGIBLE');
      if (activeBlock(report, target.id)) return conflict('ASSIGNEE_BLOCKED');
      if (report.assignedTo?.id !== target.id) {
        unassign();
        report.assignedTo = person(target);
        event({ type: 'ASSIGNED', user: report.assignedTo });
      }
      return ok(200, state());
    }
    case 'DELETE assignee': {
      if (CLOSED.has(report.status)) return conflict('REPORT_CLOSED');
      unassign();
      return ok(200, state());
    }
    case 'PUT priority': {
      if (!onlyKeys(body, ['priority']) || !PRIORITIES.includes(body.priority)) return badRequest();
      if (CLOSED.has(report.status)) return conflict('REPORT_CLOSED');
      report.priority = body.priority;
      return ok(200, state());
    }
    case 'GET access-blocks': {
      if (report.shredded) return shredded();
      const items = report.blocks
        .filter((b) => b.releasedAt === null)
        .map((b) => ({
          user: b.user,
          createdBy: b.createdBy,
          createdAt: b.createdAt,
          self: b.self,
          reason: b.reason,
        }));
      return ok(200, { items });
    }
    case 'POST access-blocks':
    case 'POST access-blocks/me': {
      const self = route === 'POST access-blocks/me';
      const valid = self
        ? onlyKeys(body, ['reason']) && (!('reason' in body) || isText(body.reason, 2_000))
        : onlyKeys(body, ['userId', 'reason']) &&
          UUID.test(body.userId ?? '') &&
          isText(body.reason, 2_000);
      if (!valid) return badRequest();
      if (report.shredded) return shredded();
      const target = self ? actor : accountById(body.userId);
      if (!target) return conflict('BLOCK_TARGET_INVALID');
      if (activeBlock(report, target.id)) return conflict('ALREADY_BLOCKED');
      if (report.assignedTo?.id === target.id) unassign();
      report.blocks.push({
        id: randomUUID(),
        userId: target.id,
        user: person(target),
        createdBy: person(actor),
        createdAt: at(),
        self: target.id === actor.id,
        reason: body.reason ?? null,
        releasedAt: null,
      });
      event({ type: 'ACCESS_BLOCKED', user: person(target), self: target.id === actor.id });
      return target.id === actor.id ? noContent() : ok(201, state());
    }
    case 'DELETE access-blocks/:userId': {
      const block = activeBlock(report, sub);
      if (!block) return conflict('NOT_BLOCKED');
      block.releasedAt = at();
      event({ type: 'ACCESS_UNBLOCKED', user: block.user });
      return ok(200, state());
    }
    case 'POST notes': {
      if (!onlyKeys(body, ['body']) || !isText(body.body, 5_000)) return badRequest();
      if (report.shredded) return shredded();
      const note = { id: randomUUID(), author: person(actor), createdAt: at(), body: body.body };
      report.notes.push(note);
      return ok(201, note);
    }
    case 'GET notes': {
      if (report.shredded) return shredded();
      seedNotes(auth, report, scenario, person(actor));
      const q = (k) => url.searchParams.get(k);
      const limit = q('limit') === null ? 20 : Number(q('limit'));
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) return badRequest();
      let start = 0;
      if (q('after') !== null) {
        const cursorId = CURSOR.exec(q('after'))?.[1];
        const index = cursorId ? report.notes.findIndex((n) => n.id === cursorId) : -1;
        if (index < 0) return badRequest();
        start = index + 1;
      }
      const items = report.notes.slice(start, start + limit);
      const more = start + limit < report.notes.length;
      return ok(200, { items, nextCursor: more ? `SIMULADA.${items.at(-1).id}` : null });
    }
    case 'GET history': {
      if (report.shredded) return shredded();
      return ok(200, { items: report.history });
    }
    case 'GET messages': {
      if (report.shredded) return shredded();
      const [status, page] = listMessages(report, url, {
        treats: actor.abilities.includes('reports.treat') && canUse(actor, report, 'reports.treat'),
        scenario,
        staffUser: person(actor),
        t,
      });
      if (status === 500) return fail(500, 'Internal Server Error', 'Erro interno.');
      return status === 400 ? badRequest() : ok(200, page);
    }
    case 'POST messages': {
      if (!onlyKeys(body, ['body']) || !isText(body.body, 5_000)) return badRequest();
      if (report.shredded) return shredded();
      if (CLOSED.has(report.status)) return conflict('REPORT_CLOSED');
      return ok(201, sendMessage(report, body.body, person(actor), at()));
    }
    case 'GET blockable-users': {
      if (report.shredded) return shredded();
      const items = [...auth.accounts.values()]
        .filter(
          (a) =>
            a.status === 'ACTIVE' &&
            a.roles.some((r) => READER_ROLES.includes(r)) &&
            !activeBlock(report, a.id),
        )
        .map((a) => ({ ...person(a), roles: a.roles.filter((r) => READER_ROLES.includes(r)) }))
        .sort((a, b) => a.name.localeCompare(b.name));
      return ok(200, { items });
    }
  }
  return false;
}
