// Servidor simulado da API, usado SÓ nos testes e2e (serviço e2e-api do docker-compose.e2e.yml) e no desenvolvimento
// (serviço mock-api do docker-compose.dev.yml). Nunca é importado pelos apps (regra de lint) e nada dele pode aparecer
// no build (scripts/check-build-output.mjs). Contratos: specs/002-report-submission-wizard/contracts/mock-api.md e
// specs/003-report-tracking/contracts/mock-api-tracking.md.
// - /fixture/*: páginas que violam cada guarda de privacidade, para testar a própria fixture.
// - qualquer outra rota: devolve método, caminho, cabeçalhos e cookies recebidos (testes do proxy /api)
//   e emite um cookie de teste (cookie-de-teste), para provar o repasse de cookies pelo proxy do backoffice.
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { handleAudit } from './audit.mjs';
import { handleAuth, newAuthState } from './auth.mjs';
import { handleCase } from './case.mjs';
import { handleReporting } from './reporting.mjs';
import { handleReports } from './reports.mjs';
import { attachmentStats, handleReporterAttachments } from './reporter-attachments.mjs';
import { handleSettings, publicCategoriesOf } from './settings.mjs';
import { handleUsers } from './users.mjs';
import { pathToFileURL } from 'node:url';

const html = (title, body, script) =>
  `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${title}</title></head>` +
  `<body><h1>${title}</h1>${body}${script ? `<script src="/fixture/${script}.js"></script>` : ''}</body></html>`;

// CSP das páginas de teste: só a própria origem. A página "external" libera connect-src para que a requisição
// externa chegue a ser feita (e o teste prove que a guarda de rede a detecta).
const CSP_SELF = "default-src 'self'";
const CSP_EXTERNAL = "default-src 'self'; connect-src *";

const pages = {
  clean: { csp: CSP_SELF, page: html('Página limpa', '<p>Sem violações.</p>') },
  external: { csp: CSP_EXTERNAL, page: html('Requisição externa', '', 'external') },
  url: { csp: CSP_SELF, page: html('Valor na URL', '', 'url') },
  // Script inline bloqueado pela CSP: gera o evento securitypolicyviolation.
  csp: {
    csp: CSP_SELF,
    page: html('Violação de CSP', '<script>document.title = "inline";</script>'),
  },
  storage: { csp: CSP_SELF, page: html('Armazenamento', '', 'storage') },
  console: { csp: CSP_SELF, page: html('Console', '', 'console') },
};

const scripts = {
  external: "fetch('http://externo.invalid/rastreio').catch(() => undefined);",
  url: "history.pushState({}, '', '/fixture/url?protocolo=DV-TESTE-SEGREDO');",
  storage: "localStorage.setItem('rastro', 'denuncia');",
  console: "console.error('falha simulada do app');",
};

function parseCookies(header = '') {
  return Object.fromEntries(
    header
      .split(';')
      .map((c) => c.trim())
      .filter(Boolean)
      .map((c) => [c.slice(0, c.indexOf('=')), c.slice(c.indexOf('=') + 1)]),
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Rotas simuladas da API (CAT-01 e REP-02 do backlog da API), até elas existirem no contrato OpenAPI.
// Todo valor aqui é um sentinela (SIMULADA, DV-SIMUL): o check:build reprova o build que contiver algum deles.
// ---------------------------------------------------------------------------------------------------------------

const CATEGORIES = [
  {
    code: 'SIMULADA_VAZAMENTO',
    name: 'Vazamento de dados',
    description:
      'Dados da empresa, de clientes ou de colaboradores expostos ou acessados indevidamente.',
  },
  {
    code: 'SIMULADA_PRATICA',
    name: 'Prática inadequada de segurança',
    description:
      'Senhas compartilhadas, acessos sem necessidade, dados guardados ou enviados sem proteção.',
  },
  {
    code: 'SIMULADA_ATIVIDADE',
    name: 'Atividade suspeita',
    description: null,
  },
];

const RECEIPT = { protocol: 'DV-SIMUL-ADO00', accessKey: 'SIMULADA-K7Q2-M9XR-4TPA-W3ZN' };

const REPORTER_TYPES = ['EMPLOYEE', 'PARTNER', 'THIRD_PARTY'];
const DATA_TYPES = ['PERSONAL', 'FINANCIAL', 'CREDENTIALS', 'OTHER'];
const OPTIONAL_TEXTS = ['location', 'affectedSystems', 'howKnown', 'evidenceNotes'];
const ALLOWED_FIELDS = new Set([
  'reporterType',
  'categoryCode',
  'description',
  'occurredOn',
  'dataTypes',
  'involved',
  'identity',
  ...OPTIONAL_TEXTS,
]);

const DEFAULT_SCENARIO = {
  categories: 'ok', // ok | empty | error (500) | unavailable (503 sem code)
  submit: 'ok', // ok | invalid | error | conflict | too-large | unavailable (503 sem code) | slow | identity-unavailable
  access: 'ok', // ok | invalid | rate-limited | rate-limited-no-header | unavailable | error | slow
  me: 'ok',
  report: 'received',
  messages: 'some', // some | empty | error (500) | unavailable (503 sem code)
  send: 'ok', // ok | closed | limit | rate-limited | invalid | error | unavailable | slow
  signIn: 'ok', // ok | rate-limited (429 na etapa da senha, mesma mensagem genérica no front)
  challenge: 'ok', // ok | invalid | locked (423)
  caseWrite: 'ok', // ok | changed (409 REPORT_CHANGED uma vez) | unavailable (503 uma vez)
  notes: 'some', // some | many (120 notas na denúncia 1)
  unmet: 'known', // known | unknown (código desconhecido no unmet)
  audit: 'default', // default | empty | error (500) — trilha de auditoria (feature 011)
  verification: 'ok', // ok | broken | anchored | error (500) | slow
  attachments: 'ok', // ok | busy | antivirus-down | unavailable | rate-limited | slow (feature 014)
  reporting: 'default', // default | empty | suppressed | error (500) — indicadores (feature 017)
  monthly: 'default', // default | suppressed | error (500)
  reportingExport: 'ok', // ok | error (500)
};

const daysFromToday = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

/** Estado de acompanhamento de uma sessão de teste (PUB-01 a PUB-03, MSG-01 e MSG-02 simulados). */
const newTracking = () => ({
  tokens: new Map(),
  sessions: 0,
  closes: 0, // chamadas ao DELETE /tracking/sessions/current
  messages: 0,
  messageReads: 0,
  report: null, // cenário forçado pelo envio (in-review depois de responder, closed depois de 409)
  extra: [], // mensagens criadas durante a sessão
});

/**
 * Cenário e contador por sessão de teste (cabeçalho x-mock-session), para os testes em paralelo (Chromium e Firefox)
 * não interferirem uns nos outros. Sem o cabeçalho, vale a sessão "default" (desenvolvimento local).
 */
const sessions = new Map();
const sessionOf = (req) => {
  const id = String(req.headers['x-mock-session'] ?? 'default');
  if (!sessions.has(id))
    sessions.set(id, {
      id,
      scenario: { ...DEFAULT_SCENARIO },
      submissions: 0,
      tracking: newTracking(),
      auth: newAuthState(),
      reportingCalls: [], // parâmetros de cada chamada aos indicadores (feature 017)
    });
  return sessions.get(id);
};

const json = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
  res.end(JSON.stringify(body));
};

/** Corpo de erro no formato ApiError da API: nunca contém valores recebidos. */
const apiError = (status, error, message) => ({
  statusCode: status,
  error,
  message,
  requestId: randomUUID(),
});

const isText = (v, max) => typeof v === 'string' && v.length <= max;
const isFilledText = (v, max) => isText(v, max) && v.length > 0;

/** Nome e função de cada envolvido: de 1 a 200 caracteres, como a API (feature 009; PNEW-09 do front). */
const INVOLVED_TEXT_MAX = 200;
const IDENTITY_FIELDS = ['name', 'jobTitle', 'contact'];
const IDENTITY_TEXT_MAX = 200;

/** Valida o corpo como REP-02. Devolve as issues (código e caminho), nunca o valor recebido. */
function validateSubmission(body) {
  const issues = [];
  const issue = (path, code) => issues.push({ path, code, message: `Campo inválido: ${path}` });
  if (typeof body !== 'object' || body === null || Array.isArray(body))
    return [{ path: '', code: 'invalid_type', message: 'Corpo inválido' }];
  for (const key of Object.keys(body)) if (!ALLOWED_FIELDS.has(key)) issue(key, 'unrecognized_key');
  if (!REPORTER_TYPES.includes(body.reporterType)) issue('reporterType', 'invalid_value');
  if (
    typeof body.categoryCode !== 'string' ||
    !CATEGORIES.some((c) => c.code === body.categoryCode)
  )
    issue('categoryCode', 'invalid_value');
  if (
    typeof body.description !== 'string' ||
    body.description.length < 100 ||
    body.description.length > 10_000
  )
    issue('description', 'invalid_length');
  for (const key of OPTIONAL_TEXTS)
    if (key in body && !isText(body[key], 2_000)) issue(key, 'invalid_length');
  if (
    'occurredOn' in body &&
    !(typeof body.occurredOn === 'string' && /^\d{4}-\d{2}(-\d{2})?$/.test(body.occurredOn))
  )
    issue('occurredOn', 'invalid_format');
  if (
    'dataTypes' in body &&
    !(Array.isArray(body.dataTypes) && body.dataTypes.every((t) => DATA_TYPES.includes(t)))
  )
    issue('dataTypes', 'invalid_value');
  if ('involved' in body) {
    const ok =
      Array.isArray(body.involved) &&
      body.involved.length <= 20 &&
      body.involved.every(
        (p) =>
          typeof p === 'object' &&
          p !== null &&
          Object.keys(p).length > 0 &&
          Object.keys(p).every((k) => k === 'name' || k === 'role') &&
          (!('name' in p) || isFilledText(p.name, INVOLVED_TEXT_MAX)) &&
          (!('role' in p) || isFilledText(p.role, INVOLVED_TEXT_MAX)),
      );
    if (!ok) issue('involved', 'invalid_value');
  }
  // Identificação opcional (feature 014 da API): nome obrigatório, cargo e contato opcionais, de 1 a 200 caracteres.
  if ('identity' in body) {
    const id = body.identity;
    const ok =
      typeof id === 'object' &&
      id !== null &&
      !Array.isArray(id) &&
      Object.keys(id).every((k) => IDENTITY_FIELDS.includes(k)) &&
      isFilledText(id.name, IDENTITY_TEXT_MAX) &&
      ['jobTitle', 'contact'].every((k) => !(k in id) || isFilledText(id[k], IDENTITY_TEXT_MAX));
    if (!ok) issue('identity', 'invalid_value');
  }
  return issues;
}

const readBody = (req) =>
  new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => (data += chunk));
    req.on('end', () => resolve(data));
  });

const today = () => new Date().toISOString().slice(0, 10);

/** Trata as rotas da API simulada e de controle. Devolve false se a rota não for dela. */
async function handleApi(req, res, url) {
  const session = sessionOf(req);
  if (url.pathname === '/__mock/reset' && req.method === 'POST') {
    session.scenario = { ...DEFAULT_SCENARIO };
    session.submissions = 0;
    session.tracking = newTracking();
    session.auth = newAuthState();
    session.reportingCalls = [];
    res.writeHead(204);
    res.end();
    return true;
  }
  if (url.pathname === '/__mock/scenario' && req.method === 'POST') {
    try {
      const body = JSON.parse(await readBody(req));
      session.scenario = { ...session.scenario, ...body };
      if ('report' in body || 'messages' in body) {
        session.tracking.report = null;
        session.tracking.extra = [];
      }
    } catch {
      return (json(res, 400, { error: 'cenário inválido' }), true);
    }
    return (json(res, 200, session.scenario), true);
  }
  if (url.pathname === '/__mock/stats' && req.method === 'GET') {
    const t = session.tracking;
    return (
      json(res, 200, {
        submissions: session.submissions,
        sessions: t.sessions,
        closes: t.closes,
        messages: t.messages,
        messageReads: t.messageReads,
        ...attachmentStats(t),
        reportingCalls: session.reportingCalls,
      }),
      true
    );
  }
  if (url.pathname === '/__mock/new-team-message' && req.method === 'POST') {
    session.tracking.extra.push(teamMessage('Mensagem nova SIMULADA da equipe.', 0));
    res.writeHead(204);
    res.end();
    return true;
  }

  if (
    await handleAuth(req, res, url, session.auth, {
      json,
      apiError,
      readBody,
      scenario: session.scenario,
    })
  )
    return true;
  if (
    await handleUsers(req, res, url, session.auth, {
      json,
      apiError,
      readBody,
      scenario: session.scenario,
    })
  )
    return true;
  if (
    await handleCase(req, res, url, session.auth, {
      json,
      apiError,
      readBody,
      scenario: session.scenario,
    })
  )
    return true;
  if (handleReports(req, res, url, session.auth, { json, apiError, scenario: session.scenario }))
    return true;
  if (
    await handleAudit(req, res, url, session.auth, { json, apiError, scenario: session.scenario })
  )
    return true;
  if (
    handleReporting(req, res, url, session.auth, {
      json,
      apiError,
      scenario: session.scenario,
      calls: session.reportingCalls,
    })
  )
    return true;
  if (
    await handleSettings(req, res, url, session.auth, {
      json,
      apiError,
      readBody,
      scenario: session.scenario,
      publicCategories: CATEGORIES,
    })
  )
    return true;
  if (url.pathname === '/api/public/v1/categories' && req.method === 'GET') {
    if (session.scenario.categories === 'unavailable') return (unavailable(res), true);
    if (session.scenario.categories === 'error')
      return (json(res, 500, apiError(500, 'Internal Server Error', 'Erro interno.')), true);
    if (session.scenario.categories === 'empty') return (json(res, 200, []), true);
    // Ativas do catálogo da sessão (feature 010): criar, reordenar e desativar na administração muda esta lista.
    return (
      json(res, 200, publicCategoriesOf(session.auth, CATEGORIES), {
        'Cache-Control': 'public, max-age=60',
      }),
      true
    );
  }

  if (url.pathname === '/api/public/v1/reports' && req.method === 'POST') {
    const raw = await readBody(req); // nunca registrado em log
    session.submissions += 1;
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return (json(res, 400, apiError(400, 'Bad Request', 'Corpo da requisição inválido.')), true);
    }
    if (session.scenario.submit === 'unavailable') return (unavailable(res), true);
    if (session.scenario.submit === 'error')
      return (json(res, 500, apiError(500, 'Internal Server Error', 'Erro interno.')), true);
    // 409 PROTOCOL_UNAVAILABLE (colisões seguidas de protocolo) e 413 (corpo acima do limite), com mensagem fixa.
    if (session.scenario.submit === 'conflict')
      return (
        json(res, 409, {
          ...apiError(409, 'Conflict', 'Não foi possível gerar o protocolo.'),
          code: 'PROTOCOL_UNAVAILABLE',
        }),
        true
      );
    if (session.scenario.submit === 'too-large')
      return (json(res, 413, apiError(413, 'Payload Too Large', 'Corpo grande demais.')), true);
    const issues =
      session.scenario.submit === 'invalid'
        ? [{ path: 'description', code: 'invalid_length', message: 'Campo inválido: description' }]
        : validateSubmission(body);
    if (issues.length) return (json(res, 400, apiError(400, 'Bad Request', issues)), true);
    // Serviço de identidade indisponível (feature 014 da API): só quando a pessoa se identificou; nada é gravado.
    if (session.scenario.submit === 'identity-unavailable' && 'identity' in body)
      return (
        json(res, 503, {
          ...apiError(503, 'Service Unavailable', 'Serviço indisponível.'),
          code: 'IDENTITY_SERVICE_UNAVAILABLE',
        }),
        true
      );
    if (session.scenario.submit === 'slow') await new Promise((r) => setTimeout(r, 2_000));
    return (
      json(res, 201, { ...RECEIPT, receivedOn: today() }, { 'Cache-Control': 'no-store' }),
      true
    );
  }
  if (await handleTracking(req, res, url, session)) return true;
  return false;
}

// ---------------------------------------------------------------------------------------------------------------
// Acompanhamento simulado. Protocolo, chave, token e textos nunca vão para log.
// ---------------------------------------------------------------------------------------------------------------

const ACCESS_KEY_PREFIX = 'SIMULADA';
const TOKEN_TTL_MS = 15 * 60_000;
const CLOSED_STATUSES = new Set(['CLOSED', 'CONCLUDED']);
/** Espera do 429 simulado (`Retry-After`, em segundos): 14 minutos, como o limite por protocolo da API (10/15 min). */
export const RETRY_AFTER_SECONDS = 840;
/** Espera do 429 simulado do envio de mensagem (`TOO_MANY_MESSAGES`, `Retry-After` em segundos): 2 minutos no portal. */
export const MESSAGE_RETRY_AFTER_SECONDS = 90;

/**
 * Normalização da API (PUB-01, D67): protocolo em maiúsculas, sem espaços e hífens, reformatado para `DV-XXXXX-XXXXX`
 * com `DV` + 10 caracteres; chave em maiúsculas, sem hífens nem espaços.
 */
const normalizeProtocol = (raw) => {
  const compact = raw.toUpperCase().replace(/[\s-]/g, '');
  return /^DV[0-9A-Z]{10}$/.test(compact)
    ? `DV-${compact.slice(2, 7)}-${compact.slice(7)}`
    : compact;
};
const canonicalKey = (raw) => raw.toUpperCase().replace(/[\s-]/g, '');

/**
 * Credencial opaca no formato do contrato (43 caracteres base64url). Começa com a sentinela `SIMULADA_` (o
 * `check:build` reprova `SIMULADA` no build, e os e2e conferem que ela nunca vai para URL ou armazenamento); o resto é
 * aleatório. Vale só na própria sessão de teste e até expirar.
 */
export const TOKEN_SENTINEL = 'SIMULADA_';
const newToken = () =>
  TOKEN_SENTINEL +
  randomBytes(32)
    .toString('base64url')
    .slice(0, 43 - TOKEN_SENTINEL.length);

/** Corpo do PUB-01 como a API (`strictObject`): devolve as issues (caminho e código), nunca o valor recebido. */
function validateAccess(body) {
  if (typeof body !== 'object' || body === null || Array.isArray(body))
    return [{ path: '', code: 'invalid_type', message: 'Corpo inválido' }];
  const issues = [];
  const text = (key, max) => {
    const v = body[key];
    if (typeof v !== 'string')
      issues.push({ path: key, code: 'invalid_type', message: 'Tipo inválido' });
    else if (v.length < 1 || v.length > max)
      issues.push({
        path: key,
        code: v.length < 1 ? 'too_small' : 'too_big',
        message: 'Tamanho inválido',
      });
    else if (v.trim() === '') issues.push({ path: key, code: 'custom', message: 'Valor inválido' });
  };
  text('protocol', 40);
  text('accessKey', 80);
  if (Object.keys(body).some((k) => k !== 'protocol' && k !== 'accessKey'))
    issues.push({ path: '', code: 'unrecognized_keys', message: 'Campo não permitido' });
  return issues;
}

/**
 * Id público da mensagem no formato da API (MSG-02): opaco e estável, 22 caracteres base64url. Começa com a sentinela
 * do simulador (`SIMULADA_`), que o check:build reprova no build.
 */
let messageSeq = 0;
const messageId = (suffix) => `SIMULADA_MSG_${suffix.padStart(9, '0')}`;
const message = (author, body, daysAgo, id = messageId(String(++messageSeq))) => ({
  id,
  author,
  body,
  sentOn: daysFromToday(-daysAgo),
});
const teamMessage = (body, daysAgo, id) => message('TEAM', body, daysAgo, id);

const REPORTS = {
  received: { status: 'RECEIVED' },
  'in-review': { status: 'IN_REVIEW' },
  awaiting: { status: 'AWAITING_REPORTER', replyDeadline: () => daysFromToday(5) },
  'awaiting-overdue': { status: 'AWAITING_REPORTER', replyDeadline: () => daysFromToday(-1) },
  'concluded-substantiated': { status: 'CONCLUDED', outcome: 'SUBSTANTIATED' },
  'concluded-partial': { status: 'CONCLUDED', outcome: 'PARTIALLY_SUBSTANTIATED' },
  'concluded-unsubstantiated': { status: 'CONCLUDED', outcome: 'UNSUBSTANTIATED' },
  closed: { status: 'CLOSED' },
};

/**
 * Histórico simulado de cada status final, como a API deriva do histórico (PUB-03): cronológico e sem status público
 * repetido em sequência (dois passos internos que dão o mesmo status público viram uma entrada só).
 */
const HISTORY = {
  RECEIVED: ['RECEIVED'],
  IN_REVIEW: ['RECEIVED', 'IN_REVIEW'],
  AWAITING_REPORTER: ['RECEIVED', 'IN_REVIEW', 'AWAITING_REPORTER'],
  CLOSED: ['RECEIVED', 'IN_REVIEW', 'CLOSED'],
  CONCLUDED: ['RECEIVED', 'IN_REVIEW', 'IN_REVIEW', 'CONCLUDED'],
};

function buildTimeline(status) {
  const steps = HISTORY[status];
  return steps
    .map((s, i) => ({ on: daysFromToday(-10 + Math.round((i * 7) / steps.length)), status: s }))
    .filter((entry, i, all) => i === 0 || all[i - 1].status !== entry.status);
}

function buildReport(session) {
  const key = session.tracking.report ?? session.scenario.report;
  const base = REPORTS[key] ?? REPORTS.received;
  const timeline = buildTimeline(base.status);
  return {
    status: base.status,
    outcome: base.outcome ?? null,
    replyDeadline: base.replyDeadline ? base.replyDeadline() : null,
    category: { code: 'SIMULADA_VAZAMENTO', name: 'Vazamento de dados (SIMULADA)' },
    receivedOn: daysFromToday(-10),
    timeline,
    canReply: !CLOSED_STATUSES.has(base.status),
  };
}

function baseMessages(session) {
  if (session.scenario.messages === 'empty') return [];
  return [
    // Ids fixos: a mesma mensagem tem o mesmo id em toda leitura (o portal compara ids para anunciar as novas).
    teamMessage('Recebemos sua denúncia SIMULADA e vamos analisar.', 9, messageId('BASE1')),
    message('REPORTER', 'Obrigado. Fico no aguardo (SIMULADA).', 8, messageId('BASE2')),
    teamMessage('Pode informar qual sistema foi afetado? (SIMULADA)', 3, messageId('BASE3')),
  ];
}

/** Objeto JSON com exatamente as chaves permitidas; nunca devolve o valor recebido. */
function strictBody(raw, allowed) {
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
  if (Object.keys(body).some((k) => !allowed.includes(k))) return null;
  return body;
}

const NO_STORE = { 'Cache-Control': 'no-store' };

/** 401 da guarda do denunciante (PUB-02): igual para todo motivo. */
const unauthorized = (res) =>
  json(
    res,
    401,
    { ...apiError(401, 'Unauthorized', 'Acesso não autorizado.'), code: 'REPORTER_UNAUTHORIZED' },
    NO_STORE,
  );

/** 401 da abertura do acesso (PUB-01): igual para protocolo inexistente, chave errada ou denúncia expurgada. */
const invalidCredentials = (res) =>
  json(
    res,
    401,
    {
      ...apiError(401, 'Unauthorized', 'Protocolo ou chave inválidos.'),
      code: 'INVALID_CREDENTIALS',
    },
    NO_STORE,
  );

/** 503 sem `code` (Redis da API indisponível): todo 5xx sai sem código. */
const unavailable = (res) =>
  json(res, 503, apiError(503, 'Service Unavailable', 'Serviço indisponível.'), NO_STORE);

/** Credencial simulada: vale só na própria sessão de teste, até expirar ou ser encerrada (PUB-04). */
function authorize(req, session) {
  const expiresAt = session.tracking.tokens.get(bearerOf(req));
  return Boolean(expiresAt && expiresAt > Date.now() && session.scenario.me !== 'unauthorized');
}

function bearerOf(req) {
  const header = String(req.headers.authorization ?? '');
  return header.startsWith('Bearer ') ? header.slice(7) : '';
}

async function handleTracking(req, res, url, session) {
  const t = session.tracking;
  const noStore = { 'Cache-Control': 'no-store' };

  if (url.pathname === '/api/public/v1/tracking/sessions' && req.method === 'POST') {
    const raw = await readBody(req); // nunca registrado em log
    t.sessions += 1;
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return (json(res, 400, apiError(400, 'Bad Request', 'Corpo da requisição inválido.')), true);
    }
    const issues = validateAccess(body);
    if (issues.length) return (json(res, 400, apiError(400, 'Bad Request', issues), noStore), true);
    const scenario = session.scenario.access;
    if (scenario === 'error')
      return (json(res, 500, apiError(500, 'Internal Server Error', 'Erro interno.')), true);
    if (scenario === 'unavailable') return (unavailable(res), true);
    if (scenario === 'rate-limited' || scenario === 'rate-limited-no-header')
      return (
        json(
          res,
          429,
          {
            ...apiError(429, 'Too Many Requests', 'Muitas tentativas.'),
            code: 'TOO_MANY_ATTEMPTS',
          },
          scenario === 'rate-limited'
            ? { ...noStore, 'Retry-After': String(RETRY_AFTER_SECONDS) }
            : noStore,
        ),
        true
      );
    if (scenario === 'slow') await new Promise((r) => setTimeout(r, 2_000));
    const valid =
      scenario !== 'invalid' &&
      normalizeProtocol(body.protocol) === RECEIPT.protocol &&
      canonicalKey(body.accessKey).startsWith(ACCESS_KEY_PREFIX);
    if (!valid) return (invalidCredentials(res), true);
    const token = newToken();
    const expiresAt = Date.now() + TOKEN_TTL_MS;
    t.tokens.set(token, expiresAt);
    return (json(res, 200, { token, expiresAt: new Date(expiresAt).toISOString() }, noStore), true);
  }

  // Encerramento do acesso no servidor (PUB-04): a credencial usada passa a receber 401.
  if (url.pathname === '/api/public/v1/tracking/sessions/current' && req.method === 'DELETE') {
    t.closes += 1;
    if (!authorize(req, session)) return (unauthorized(res), true);
    if (session.scenario.close === 'error') return (unavailable(res), true);
    t.tokens.delete(bearerOf(req));
    res.writeHead(204, noStore);
    res.end();
    return true;
  }

  if (!url.pathname.startsWith('/api/public/v1/me/')) return false;
  if (!authorize(req, session)) return (unauthorized(res), true);
  if (session.scenario.me === 'unavailable') return (unavailable(res), true);

  if (url.pathname === '/api/public/v1/me/report' && req.method === 'GET') {
    if (session.scenario.report === 'error' && !t.report)
      return (json(res, 500, apiError(500, 'Internal Server Error', 'Erro interno.')), true);
    return (json(res, 200, buildReport(session), noStore), true);
  }

  if (url.pathname === '/api/public/v1/me/messages' && req.method === 'GET') {
    t.messageReads += 1;
    if (session.scenario.messages === 'error')
      return (json(res, 500, apiError(500, 'Internal Server Error', 'Erro interno.')), true);
    if (session.scenario.messages === 'unavailable') return (unavailable(res), true);
    return (json(res, 200, { items: [...baseMessages(session), ...t.extra] }, noStore), true);
  }

  // Envio (MSG-01): 1 a 5.000 caracteres, não só espaços; 409 com REPORT_CLOSED ou MESSAGE_LIMIT_REACHED; 429
  // TOO_MANY_MESSAGES com Retry-After; 503 sem code. Nada gravado em nenhuma recusa.
  if (url.pathname === '/api/public/v1/me/messages' && req.method === 'POST') {
    const body = strictBody(await readBody(req), ['body']); // nunca registrado em log
    t.messages += 1;
    const invalid = () =>
      json(
        res,
        400,
        apiError(400, 'Bad Request', [
          { path: 'body', code: 'invalid_length', message: 'Campo inválido: body' },
        ]),
        noStore,
      );
    if (
      !body ||
      typeof body.body !== 'string' ||
      body.body.length < 1 ||
      [...body.body].length > 5_000 ||
      body.body.trim() === ''
    )
      return (invalid(), true);
    const scenario = session.scenario.send;
    if (scenario === 'error')
      return (json(res, 500, apiError(500, 'Internal Server Error', 'Erro interno.')), true);
    if (scenario === 'unavailable') return (unavailable(res), true);
    if (scenario === 'invalid') return (invalid(), true);
    if (scenario === 'rate-limited')
      return (
        json(
          res,
          429,
          {
            ...apiError(429, 'Too Many Requests', 'Muitas mensagens.'),
            code: 'TOO_MANY_MESSAGES',
          },
          { ...noStore, 'Retry-After': String(MESSAGE_RETRY_AFTER_SECONDS) },
        ),
        true
      );
    const current = buildReport(session);
    if (scenario === 'closed' || CLOSED_STATUSES.has(current.status)) {
      t.report = 'closed';
      return (
        json(
          res,
          409,
          {
            ...apiError(409, 'Conflict', 'A denúncia não aceita novas mensagens.'),
            code: 'REPORT_CLOSED',
          },
          noStore,
        ),
        true
      );
    }
    if (scenario === 'limit')
      return (
        json(
          res,
          409,
          {
            ...apiError(409, 'Conflict', 'Limite de mensagens atingido.'),
            code: 'MESSAGE_LIMIT_REACHED',
          },
          noStore,
        ),
        true
      );
    if (scenario === 'slow') await new Promise((r) => setTimeout(r, 2_000));
    const created = message('REPORTER', body.body, 0);
    t.extra.push(created);
    if (current.status === 'AWAITING_REPORTER') t.report = 'in-review';
    return (json(res, 201, created, noStore), true);
  }
  // Anexos do denunciante (ATT-02, feature 014 do front): envio, lista e download.
  return handleReporterAttachments(req, res, url, t, {
    json,
    apiError,
    unavailable,
    scenario: session.scenario.attachments,
    canReply: () => buildReport(session).canReply,
    reporterMessageIds: () =>
      [...baseMessages(session), ...t.extra]
        .filter((m) => m.author === 'REPORTER')
        .map((m) => m.id),
    teamMessageId: baseMessages(session).length ? messageId('BASE3') : null,
  });
}

async function handle(req, res) {
  const url = new URL(req.url ?? '/', 'http://e2e-api');
  if (await handleApi(req, res, url)) return;
  const fixture = url.pathname.match(/^\/fixture\/(\w+)(\.js)?$/);

  if (fixture && fixture[2] && scripts[fixture[1]]) {
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
    res.end(scripts[fixture[1]]);
    return;
  }
  if (fixture && !fixture[2] && pages[fixture[1]]) {
    const { csp, page } = pages[fixture[1]];
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': csp,
    });
    res.end(page);
    return;
  }

  res.writeHead(200, {
    'Content-Type': 'application/json',
    'Set-Cookie': 'cookie-de-teste=valor-de-teste; Path=/; SameSite=Strict',
  });
  res.end(
    JSON.stringify({
      method: req.method,
      path: url.pathname,
      headers: req.headers,
      cookies: parseCookies(req.headers.cookie),
    }),
  );
}

/** Cria o servidor sem começar a escutar (os testes escolhem a porta). */
export function createMockApi() {
  return createServer(handle);
}

// Executado diretamente (node server.mjs): escuta na porta 3000, a do proxy.conf.json e do upstream dos e2e.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  createMockApi().listen(Number(process.env.PORT ?? 3000), '0.0.0.0');
}
