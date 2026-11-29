// Denúncias simuladas (REP-03 e REP-04), conforme specs/007-backoffice-report-inbox/contracts/mock-reports-api.md e o
// contrato da API (openapi/admin.json). Só para desenvolvimento e e2e: o build dos apps nunca importa este arquivo, e
// as sentinelas (SIMULADA, DV-SIMUL) fazem o check:build reprovar qualquer vazamento. Nenhum relato vai para log.
import { ACCOUNTS, currentSession, now } from './auth.mjs';
import { activeBlock, allowedFor, retentionFor } from './case-rules.mjs';
import { initialMessages } from './staff-messages.mjs';

const REPORTS = '/api/admin/v1/reports';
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
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const CLOSED = new Set(['CONCLUDED', 'INVALID', 'ARCHIVED']);
const STATUS_CYCLE = [
  'RECEIVED',
  'IN_TRIAGE',
  'UNDER_INVESTIGATION',
  'AWAITING_REPORTER',
  'RECEIVED',
  'UNDER_INVESTIGATION',
  'CONCLUDED',
  'INVALID',
  'ARCHIVED',
  'IN_TRIAGE',
];
const OUTCOMES = ['SUBSTANTIATED', 'PARTIALLY_SUBSTANTIATED', 'UNSUBSTANTIATED'];
const REPORTER_TYPES = ['EMPLOYEE', 'PARTNER', 'THIRD_PARTY'];
const DATA_TYPES = ['PERSONAL', 'FINANCIAL', 'CREDENTIALS', 'OTHER'];
const COUNT = 60;
const DAY = 86_400_000;

const id = (n) => `0193a7b0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const CATEGORIES = [
  { id: id(901), code: 'SIMULADA_VAZAMENTO', name: 'Vazamento de dados' },
  { id: id(902), code: 'SIMULADA_PRATICA', name: 'Prática inadequada de segurança' },
  { id: id(903), code: 'SIMULADA_ATIVIDADE', name: 'Atividade suspeita' },
];
/** Categoria desativada depois do envio: o nome continua vindo (caso de borda da spec). */
const INACTIVE_CATEGORY = {
  id: id(904),
  code: 'SIMULADA_ANTIGA',
  name: 'Categoria desativada SIMULADA',
};
const CATEGORIES_PATH = '/api/admin/v1/report-categories';

/**
 * Categorias para os filtros da equipe (CAT-05, D92; feature 012): as das denúncias simuladas, inclusive a desativada,
 * com `reports.list`, sem paginação. Cenário `reportCategories: error` responde 500.
 */
function listCategories(req, res, auth, json, apiError, scenario) {
  const noStore = { 'Cache-Control': 'no-store' };
  const cur = currentSession(req, auth);
  if (!cur || cur.s.mfa !== 'verified')
    return (json(res, 401, apiError(401, 'Unauthorized', 'Não autenticado.'), noStore), true);
  if (!cur.acc.abilities.includes('reports.list'))
    return (
      json(
        res,
        403,
        { ...apiError(403, 'Forbidden', 'Acesso negado.'), code: 'ACCESS_DENIED' },
        noStore,
      ),
      true
    );
  if (scenario.reportCategories === 'error')
    return (json(res, 500, apiError(500, 'Internal Server Error', 'Erro interno.'), noStore), true);
  const items = [
    ...CATEGORIES.map((c) => ({ ...c, active: true })),
    { ...INACTIVE_CATEGORY, active: false },
  ];
  return (json(res, 200, items, noStore), true);
}

const OTHER_ANALYST = { id: id(950), name: 'Outra Analista SIMULADA' };

const text = (label, n) => `${label} SIMULADO da denúncia ${n}.`;

function content(n) {
  if (n === 1)
    return {
      description: `Relato máximo SIMULADO. ${'x'.repeat(10_000)}`.slice(0, 10_000),
      occurredOn: '2026-10-12',
      location: 'l'.repeat(2_000),
      affectedSystems: 'ERP SIMULADO',
      dataTypes: [...DATA_TYPES],
      involved: Array.from({ length: 20 }, (_, i) => ({
        name: `Pessoa envolvida ${i + 1} SIMULADA`,
        role: 'Função SIMULADA',
      })),
      howKnown: 'h'.repeat(2_000),
      evidenceNotes: 'e'.repeat(2_000),
    };
  if (n === 2)
    return {
      description: `Relato com <b>marcação</b> SIMULADO. ${'m'.repeat(100)}`,
      occurredOn: '2026-09',
    };
  if (n === 4)
    return { description: text('Relato com textos vazios', n), location: '', howKnown: '' };
  return {
    description: `${text('Relato', n)} ${'r'.repeat(100)}`,
    ...(n % 2 === 0 ? { location: text('Local', n) } : {}),
    ...(n % 3 === 0 ? { dataTypes: ['PERSONAL'] } : {}),
    ...(n % 4 === 0 ? { involved: [{ name: `Envolvido ${n} SIMULADO`, role: 'Gerente' }] } : {}),
  };
}

/** Denúncias da sessão de teste, criadas na primeira chamada (dependem dos ids das contas e do relógio). */
export function reportsOf(auth) {
  if (auth.reports) return auth.reports;
  const t = now(auth);
  const analyst = auth.accounts.get(ACCOUNTS.analistaComDenuncias.toLowerCase());
  const manager = auth.accounts.get(ACCOUNTS.gestora.toLowerCase());
  const person = (acc) => ({ id: acc.id, name: acc.name });
  auth.reports = Array.from({ length: COUNT }, (_, i) => {
    const n = i + 1;
    const status = STATUS_CYCLE[n % STATUS_CYCLE.length];
    const suspended = status === 'AWAITING_REPORTER';
    const closed = CLOSED.has(status);
    const dueAt =
      suspended || closed ? null : new Date(t + (n - 15) * DAY + 3_600_000).toISOString();
    const assignedTo = [2, 5, 8].includes(n)
      ? person(analyst)
      : [1, 4].includes(n)
        ? person(manager)
        : n % 3 === 0
          ? null
          : OTHER_ANALYST;
    return {
      id: id(n),
      protocol: `DV-SIMUL-${String(n).padStart(5, '0')}`,
      category: n === 7 ? INACTIVE_CATEGORY : CATEGORIES[n % CATEGORIES.length],
      reporterType: REPORTER_TYPES[n % REPORTER_TYPES.length],
      status,
      priority: n % 5 === 0 ? null : PRIORITIES[n % PRIORITIES.length],
      assignedTo,
      receivedAt: new Date(t - (COUNT - n + 1) * DAY).toISOString(),
      dueAt,
      overdue: dueAt !== null && Date.parse(dueAt) < t,
      // Identificação (feature 015): 3 sem pedidos, 6 com um pendente e 10 com um aprovado em vigor (identity.mjs).
      hasIdentity: [3, 6, 10].includes(n),
      outcome: status === 'CONCLUDED' ? OUTCOMES[n % OUTCOMES.length] : null,
      closedAt: closed ? new Date(t - DAY).toISOString() : null,
      replyDueAt: suspended ? new Date(t + 5 * DAY).toISOString() : null,
      retentionUntil: retentionFor(closed ? new Date(t - DAY).toISOString() : null),
      shredded: n === 9,
      content: content(n),
      // Gestão do caso (feature 008): bloqueios, notas e linha do tempo, mudados por case.mjs.
      blocks: [],
      notes: [],
      history: initialHistory(n, status, assignedTo, t, person(manager)),
      // Mensagens da equipe (feature 012), mudadas por case.mjs.
      messages: initialMessages(
        n,
        status,
        new Date(t - (COUNT - n + 1) * DAY).toISOString(),
        assignedTo ?? person(manager),
      ),
    };
  });
  return auth.reports;
}

/** Linha do tempo inicial coerente com o status e a atribuição da denúncia simulada (contracts/mock-case-api.md). */
function initialHistory(n, status, assignedTo, t, manager) {
  const receivedAt = new Date(t - (COUNT - n + 1) * DAY).toISOString();
  const staff = { type: 'STAFF', user: manager };
  const events = [
    {
      type: 'STATUS_CHANGED',
      at: receivedAt,
      actor: { type: 'REPORTER' },
      from: null,
      to: 'RECEIVED',
      outcome: null,
      justification: null,
    },
  ];
  const later = (h) => new Date(Date.parse(receivedAt) + h * 3_600_000).toISOString();
  if (assignedTo) events.push({ type: 'ASSIGNED', at: later(1), actor: staff, user: assignedTo });
  if (status !== 'RECEIVED')
    events.push({
      type: 'STATUS_CHANGED',
      at: later(2),
      actor: staff,
      from: 'RECEIVED',
      to: status,
      outcome: status === 'CONCLUDED' ? OUTCOMES[n % OUTCOMES.length] : null,
      justification: status === 'INVALID' ? `Justificativa SIMULADA da denúncia ${n}.` : null,
    });
  return events;
}

const summary = (r) => ({
  id: r.id,
  protocol: r.protocol,
  category: r.category,
  reporterType: r.reporterType,
  status: r.status,
  priority: r.priority,
  assignedTo: r.assignedTo,
  receivedAt: r.receivedAt,
  dueAt: r.dueAt,
  // Retenção legal (feature 016 da API): nenhuma denúncia simulada está em legal hold.
  legalHold: false,
  overdue: r.overdue,
});

const detail = (r, acc, extraUnmet) => ({
  ...summary(r),
  hasIdentity: r.hasIdentity,
  outcome: r.outcome,
  closedAt: r.closedAt,
  replyDueAt: r.replyDueAt,
  retentionUntil: r.retentionUntil,
  allowedTransitions: allowedFor(acc, r, extraUnmet),
  content: r.content,
});

/** Código desconhecido acrescentado ao `unmet` no cenário `unmet: unknown` (texto genérico na tela). */
export const extraUnmetOf = (scenario) =>
  scenario.unmet === 'unknown' ? 'SIMULADA_DESCONHECIDA' : null;

/**
 * Escopo como a API: Gestor e DPO todas; Analista só as atribuídas a ele; bloqueio por conflito ativo nega sempre
 * (feature 008).
 */
export const inScope = (acc) => (r) =>
  activeBlock(r, acc.id)
    ? false
    : acc.roles.includes('COMPLIANCE_MANAGER') || acc.roles.includes('DPO')
      ? true
      : r.assignedTo?.id === acc.id;

const byDueAt = (a, b) => {
  if (a.dueAt === b.dueAt) return a.id.localeCompare(b.id);
  if (a.dueAt === null) return 1;
  if (b.dueAt === null) return -1;
  return a.dueAt.localeCompare(b.dueAt) || a.id.localeCompare(b.id);
};

/**
 * Trata as rotas de denúncias. Devolve false se a rota não for dela.
 * `helpers`: { json, apiError, scenario }.
 */
export function handleReports(req, res, url, auth, helpers) {
  const { json, apiError, scenario } = helpers;
  const path = url.pathname;
  if (path === CATEGORIES_PATH && req.method === 'GET')
    return listCategories(req, res, auth, json, apiError, scenario);
  if ((path !== REPORTS && !path.startsWith(`${REPORTS}/`)) || req.method !== 'GET') return false;
  const noStore = { 'Cache-Control': 'no-store' };
  const fail = (status, error, message, extra = {}) => (
    json(res, status, { ...apiError(status, error, message), ...extra }, noStore),
    true
  );
  const badRequest = () => fail(400, 'Bad Request', 'Requisição inválida.');

  const cur = currentSession(req, auth);
  if (!cur || cur.s.mfa !== 'verified') return fail(401, 'Unauthorized', 'Não autenticado.');
  const actor = cur.acc;
  const reports = reportsOf(auth);

  if (path === REPORTS) {
    if (!actor.abilities.includes('reports.list'))
      return fail(403, 'Forbidden', 'Acesso negado.', { code: 'ACCESS_DENIED' });
    if (scenario.reports === 'error') return fail(500, 'Internal Server Error', 'Erro interno.');
    const q = (k) => url.searchParams.get(k);
    const limit = q('limit') === null ? 20 : Number(q('limit'));
    const assignedTo = q('assignedTo');
    if (
      (q('status') !== null && !STATUSES.includes(q('status'))) ||
      (q('priority') !== null && !PRIORITIES.includes(q('priority'))) ||
      (q('overdue') !== null && !['true', 'false'].includes(q('overdue'))) ||
      (q('categoryId') !== null && !UUID.test(q('categoryId'))) ||
      (assignedTo !== null && assignedTo !== 'me' && !UUID.test(assignedTo)) ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    )
      return badRequest();
    if (scenario.reports === 'empty')
      return (json(res, 200, { items: [], nextCursor: null }, noStore), true);
    const assignee = assignedTo === 'me' ? actor.id : assignedTo;
    const all = reports
      .filter(inScope(actor))
      .filter(
        (r) =>
          (q('status') === null || r.status === q('status')) &&
          (q('priority') === null || r.priority === q('priority')) &&
          (q('overdue') === null || String(r.overdue) === q('overdue')) &&
          (q('categoryId') === null || r.category.id === q('categoryId')) &&
          (assignee === null || r.assignedTo?.id === assignee),
      )
      .sort(byDueAt);
    let start = 0;
    if (q('after') !== null) {
      const cursorId = CURSOR.exec(q('after'))?.[1];
      const index = cursorId ? all.findIndex((r) => r.id === cursorId) : -1;
      if (index < 0) return badRequest();
      start = index + 1;
    }
    const items = all.slice(start, start + limit);
    const more = start + limit < all.length;
    return (
      json(
        res,
        200,
        {
          items: items.map(summary),
          nextCursor: more ? `SIMULADA.${items[items.length - 1].id}` : null,
        },
        noStore,
      ),
      true
    );
  }

  const reportId = path.slice(REPORTS.length + 1);
  if (reportId.includes('/')) return false;
  if (!actor.abilities.includes('reports.read'))
    return fail(403, 'Forbidden', 'Acesso negado.', { code: 'ACCESS_DENIED' });
  if (!UUID.test(reportId)) return badRequest();
  const report = reports.find((r) => r.id === reportId);
  // Inexistente e fora do escopo: a mesma resposta (a API registra ACCESS_DENIED só na trilha).
  if (!report || !inScope(actor)(report)) return fail(404, 'Not Found', 'Denúncia não encontrada.');
  if (report.shredded) return fail(410, 'Gone', 'Conteúdo expurgado.', { code: 'REPORT_SHREDDED' });
  if (scenario.reportDetail === 'error') return fail(500, 'Internal Server Error', 'Erro interno.');
  if (scenario.reportDetail === 'unavailable')
    return fail(503, 'Service Unavailable', 'Serviço indisponível.');
  return (json(res, 200, detail(report, actor, extraUnmetOf(scenario)), noStore), true);
}
