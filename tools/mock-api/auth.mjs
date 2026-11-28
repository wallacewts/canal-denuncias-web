// Rotas de autenticação do backoffice simuladas (AUTH-01 a AUTH-05, USERS-07), conforme
// specs/004-backoffice-sign-in/contracts/auth-api.md. Só para desenvolvimento e e2e: o build dos apps nunca importa
// este arquivo, e as sentinelas (SIMULADA, __mock) fazem o check:build reprovar qualquer vazamento.
import { createHash, randomBytes, randomUUID } from 'node:crypto';

const IDLE_MS = 15 * 60_000;
const ABSOLUTE_MS = 8 * 60 * 60_000;
const MAX_CURRENT_PASSWORD_ERRORS = 5;
const COOKIE = 'sid';
const ADMIN = '/api/admin/v1';
/** Espera padrão do 429 da entrada (`Retry-After`, em segundos), como o limite por conta da API (10 a cada 15 min). */
const RATE_LIMIT_RETRY_AFTER = 840;
/** IP de documentação (RFC 5737) mostrado nas sessões próprias simuladas. */
const SESSION_IP = '203.0.113.10';

/** Código TOTP aceito pelo simulador (o aplicativo autenticador da pessoa de teste "mostra" este número). */
export const VALID_TOTP = '123456';
export const DEFAULT_PASSWORD = 'senha-correta-SIMULADA';
export const PROVISIONAL_PASSWORD = 'provisoria-SIMULADA';
const COMMON_PASSWORDS = new Set(['senhasenha123', '123456789012', 'canaldedenuncias']);

/** PNG de 1 pixel: o simulador não gera QR code de verdade, só o formato que a API promete (data URI PNG). */
const QR_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const MOCK_SECRET = 'SIMULADA__mockK7Q2M9XR4TPAW3ZN';

const ALL_ABILITIES = [
  'dashboard.read',
  'reports.list',
  'reports.read',
  'reports.triage',
  'users.manage',
  'settings.sla',
  'audit.read',
];

/** Ordem de criação das contas de cenário: datas fixas e crescentes, anteriores a qualquer cadastro feito no teste. */
let seedSeq = 0;
const seedDate = () => new Date(Date.UTC(2026, 0, 1) + seedSeq++ * 60_000).toISOString();

export const account = (email, overrides) => {
  const createdAt = seedDate();
  return {
    id: randomUUID(),
    email,
    name: 'Pessoa SIMULADA',
    password: DEFAULT_PASSWORD,
    status: 'ACTIVE',
    roles: ['COMPLIANCE_MANAGER'],
    abilities: ALL_ABILITIES,
    mfaEnabledAt: '2026-01-10T12:00:00.000Z',
    passwordChangeRequired: false,
    recoveryCodes: ['SIMULADA-REC-0001', 'SIMULADA-REC-0002'],
    assignedReports: 0,
    lastLoginAt: null,
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
};

/** Contas de cenário (contracts/auth-api.md). E-mail e nome levam a sentinela SIMULADA. */
export const ACCOUNTS = {
  pronta: 'pronta.SIMULADA@canal.test',
  primeiroAcesso: 'primeiro-acesso.SIMULADA@canal.test',
  bloqueada: 'bloqueada.SIMULADA@canal.test',
  desativada: 'desativada.SIMULADA@canal.test',
  semPermissoes: 'sem-permissoes.SIMULADA@canal.test',
  trocaComAutenticador: 'troca-com-autenticador.SIMULADA@canal.test',
  admin: 'admin.SIMULADA@canal.test',
  admin2: 'admin-2.SIMULADA@canal.test',
  analistaComDenuncias: 'analista-com-denuncias.SIMULADA@canal.test',
  gestora: 'gestora.SIMULADA@canal.test',
  dpo: 'dpo.SIMULADA@canal.test',
  analista2: 'analista-2.SIMULADA@canal.test',
  // Trilha de auditoria (feature 011): Auditora, a única com `audit.read`.
  auditora: 'auditora.SIMULADA@canal.test',
};

/** Permissões dos perfis, cópia do catálogo da API (`src/modules/access-control/abilities.ts`, D55). */
const ROLE_ABILITIES = {
  'users.manage': ['ADMIN'],
  'categories.manage': ['ADMIN'],
  'settings.sla': ['ADMIN'],
  'retention.manage': ['DPO'],
  'reports.list': ['COMPLIANCE_MANAGER', 'ANALYST', 'DPO'],
  'reports.read': ['COMPLIANCE_MANAGER', 'ANALYST', 'DPO'],
  'reports.triage': ['COMPLIANCE_MANAGER'],
  'reports.treat': ['COMPLIANCE_MANAGER', 'ANALYST'],
  'identity.request': ['COMPLIANCE_MANAGER', 'ANALYST'],
  'identity.approve': ['DPO'],
  'audit.read': ['AUDITOR'],
  'dashboard.read': ['COMPLIANCE_MANAGER', 'DPO', 'AUDITOR'],
};
export const abilitiesFor = (roles) =>
  Object.entries(ROLE_ABILITIES)
    .filter(([, owners]) => owners.some((role) => roles.includes(role)))
    .map(([ability]) => ability);

const newAccounts = () =>
  new Map(
    [
      account(ACCOUNTS.pronta, { name: 'Pessoa Pronta SIMULADA' }),
      account(ACCOUNTS.primeiroAcesso, {
        name: 'Pessoa Nova SIMULADA',
        password: PROVISIONAL_PASSWORD,
        roles: ['ANALYST'],
        abilities: ['dashboard.read', 'reports.list', 'reports.read'],
        mfaEnabledAt: null,
        passwordChangeRequired: true,
        recoveryCodes: [],
      }),
      // Já tem autenticador e precisa trocar a senha (ex.: senha redefinida pela administração).
      account(ACCOUNTS.trocaComAutenticador, {
        name: 'Pessoa Troca SIMULADA',
        password: PROVISIONAL_PASSWORD,
        passwordChangeRequired: true,
      }),
      account(ACCOUNTS.bloqueada, { status: 'BLOCKED' }),
      account(ACCOUNTS.desativada, { status: 'DISABLED' }),
      account(ACCOUNTS.semPermissoes, {
        name: 'Pessoa Sem Acesso SIMULADA',
        roles: ['AUDITOR'],
        abilities: [],
      }),
      account(ACCOUNTS.admin, {
        name: 'Administradora SIMULADA',
        roles: ['ADMIN'],
        abilities: abilitiesFor(['ADMIN']),
      }),
      account(ACCOUNTS.admin2, {
        name: 'Segunda Administradora SIMULADA',
        roles: ['ADMIN'],
        abilities: abilitiesFor(['ADMIN']),
      }),
      account(ACCOUNTS.analistaComDenuncias, {
        name: 'Analista Ocupada SIMULADA',
        roles: ['ANALYST'],
        abilities: abilitiesFor(['ANALYST']),
        assignedReports: 3,
      }),
      // Denúncias (feature 007): Gestora com duas atribuídas e DPO só de leitura.
      account(ACCOUNTS.gestora, {
        name: 'Gestora SIMULADA',
        roles: ['COMPLIANCE_MANAGER'],
        abilities: abilitiesFor(['COMPLIANCE_MANAGER']),
      }),
      account(ACCOUNTS.dpo, {
        name: 'Encarregada SIMULADA',
        roles: ['DPO'],
        abilities: abilitiesFor(['DPO']),
      }),
      // Tratativa (feature 008): segunda Analista, elegível como responsável e sem denúncias atribuídas.
      account(ACCOUNTS.analista2, {
        name: 'Beatriz Analista SIMULADA',
        roles: ['ANALYST'],
        abilities: abilitiesFor(['ANALYST']),
      }),
      account(ACCOUNTS.auditora, {
        name: 'Auditora SIMULADA',
        roles: ['AUDITOR'],
        abilities: abilitiesFor(['AUDITOR']),
      }),
    ].map((a) => [a.email.toLowerCase(), a]),
  );

/** Encerra todas as sessões de uma pessoa (bloqueio, desativação, redefinição do segundo fator). */
export function revokeSessionsOf(auth, email) {
  for (const [sid, s] of auth.sessions)
    if (s.email.toLowerCase() === email.toLowerCase()) auth.sessions.delete(sid);
}

/** Estado de autenticação de uma sessão de teste do simulador. */
export const newAuthState = () => ({
  accounts: newAccounts(),
  sessions: new Map(), // sid → { email, mfa, createdAt, lastActiveAt, currentPasswordErrors, enrolling }
  clockOffsetMs: 0,
  crossOriginRejections: 0,
});

export const now = (auth) => Date.now() + auth.clockOffsetMs;

function cookieOf(req) {
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === COOKIE) return rest.join('=');
  }
  return null;
}

/** Cookie de desenvolvimento do pacote (secure: false → nome `sid`): HttpOnly, SameSite=Strict, sem Secure (R8). */
const setCookie = (sid) => `${COOKIE}=${sid}; Path=/; HttpOnly; SameSite=Strict`;
const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;

const expiry = (auth, s) => ({
  idleExpiresAt: new Date(
    Math.min(s.lastActiveAt + IDLE_MS, s.createdAt + ABSOLUTE_MS),
  ).toISOString(),
  absoluteExpiresAt: new Date(s.createdAt + ABSOLUTE_MS).toISOString(),
});

const alive = (auth, s) =>
  now(auth) < s.lastActiveAt + IDLE_MS && now(auth) < s.createdAt + ABSOLUTE_MS;

/**
 * Próxima etapa (AUTH-01 a AUTH-05). Sem autenticador: troca da senha provisória, depois cadastro. Com autenticador:
 * segundo fator primeiro, depois a troca de senha exigida (decisão do backend, feature 006).
 */
function stepOf(acc, s) {
  if (!acc.mfaEnabledAt) {
    return acc.passwordChangeRequired ? 'PASSWORD_CHANGE_REQUIRED' : 'MFA_ENROLLMENT_REQUIRED';
  }
  if (s.mfa !== 'verified') return 'MFA_REQUIRED';
  return acc.passwordChangeRequired ? 'PASSWORD_CHANGE_REQUIRED' : 'DONE';
}

/** Código do autenticador (ou de recuperação) errado: 422 com código, sessão pendente mantida. */
const mfaCodeInvalid = (path) => fieldError('MFA_CODE_INVALID', path, 'Código inválido.');

/** Sessão válida da requisição, ou null (cookie ausente, desconhecido ou expirado). */
export function currentSession(req, auth) {
  const sid = cookieOf(req);
  const s = sid ? auth.sessions.get(sid) : null;
  if (!s) return null;
  if (!alive(auth, s)) {
    auth.sessions.delete(sid);
    return null;
  }
  return { sid, s, acc: auth.accounts.get(s.email.toLowerCase()) };
}

function openSession(auth, email, base = {}) {
  const sid = randomBytes(24).toString('base64url');
  const t = now(auth);
  const s = {
    email,
    mfa: 'pending',
    createdAt: t,
    lastActiveAt: t,
    currentPasswordErrors: 0,
    enrolling: false,
    ...base,
  };
  auth.sessions.set(sid, s);
  return { sid, s };
}

/** Troca o id da sessão (login, MFA, troca de senha), como a API (AUTH-02). */
function rotate(auth, sid, s) {
  auth.sessions.delete(sid);
  const next = randomBytes(24).toString('base64url');
  auth.sessions.set(next, s);
  return next;
}

/**
 * Proteção nativa do Nest 12 contra escrita de outra origem (`evaluateCrossOriginRequest`, AUTH-07): métodos seguros
 * passam; com `Sec-Fetch-Site`, só `same-origin` e `none`; sem ele, `Origin` precisa bater com o host.
 */
export function isCrossOriginWrite(req) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return false;
  const site = req.headers['sec-fetch-site'];
  if (site) return !(site === 'same-origin' || site === 'none');
  const origin = req.headers.origin;
  if (!origin) return false;
  try {
    const o = new URL(origin);
    const host = String(req.headers.host ?? '').toLowerCase();
    const defaultPort = o.protocol === 'https:' ? '443' : '80';
    const authority = o.port ? `${o.hostname}:${o.port}` : o.hostname;
    return !(
      host === authority.toLowerCase() || host === `${o.hostname}:${defaultPort}`.toLowerCase()
    );
  } catch {
    return true;
  }
}

export const readJson = async (req, readBody) => {
  try {
    const raw = await readBody(req);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return null;
  }
};

/** Só as chaves esperadas, todas texto: qualquer coisa a mais vira 400, sem repetir o corpo. */
const strict = (body, keys) =>
  body &&
  typeof body === 'object' &&
  Object.keys(body).every((k) => keys.includes(k)) &&
  Object.values(body).every((v) => typeof v === 'string');

/** Erro de domínio no formato da API (D56): `code` no topo do corpo e `message` em texto. `path` não vai na resposta. */
const fieldError = (code, _path, message) => ({
  statusCode: 422,
  error: 'Unprocessable Entity',
  message,
  code,
  requestId: randomUUID(),
});
const coded = (status, error, message, code) => ({ ...apiErrorBody(status, error, message), code });
const apiErrorBody = (statusCode, error, message) => ({
  statusCode,
  error,
  message,
  requestId: randomUUID(),
});

const currentUser = (auth, acc, s) => ({
  id: acc.id,
  name: acc.name,
  email: acc.email,
  roles: acc.roles,
  mfaEnabledAt: acc.mfaEnabledAt,
  passwordChangeRequired: acc.passwordChangeRequired,
  abilities: acc.abilities,
  ...expiry(auth, s),
});

/**
 * Trata as rotas de autenticação e de controle do relógio. Devolve false se a rota não for dela.
 * `helpers`: { json, apiError, readBody, scenario, mockPath }.
 */
export async function handleAuth(req, res, url, auth, helpers) {
  const { json, apiError, readBody, scenario } = helpers;
  const path = url.pathname;
  const noStore = { 'Cache-Control': 'no-store' };

  // Controle (só o e2e chama, direto na rede do e2e).
  if (path === '/__mock/clock' && req.method === 'POST') {
    const body = await readJson(req, readBody);
    auth.clockOffsetMs += Number(body?.advanceMs ?? 0);
    return (json(res, 200, { clockOffsetMs: auth.clockOffsetMs }), true);
  }
  if (path === '/__mock/auth/revoke' && req.method === 'POST') {
    auth.sessions.clear();
    return (res.writeHead(204), res.end(), true);
  }
  if (path === '/__mock/auth/stats' && req.method === 'GET') {
    return (
      json(res, 200, {
        sessions: auth.sessions.size,
        crossOriginRejections: auth.crossOriginRejections,
      }),
      true
    );
  }

  const authRoutes = new Set([
    `${ADMIN}/auth/sign-in`,
    `${ADMIN}/auth/mfa/challenge`,
    `${ADMIN}/auth/mfa/enrollment`,
    `${ADMIN}/auth/mfa/enrollment/confirmation`,
    `${ADMIN}/auth/sign-out`,
    `${ADMIN}/me`,
    `${ADMIN}/me/password`,
  ]);
  if (!authRoutes.has(path)) {
    // Segundo fator feito, troca de senha exigida: as demais rotas administrativas respondem 403 com código.
    const pendingChange = path.startsWith(`${ADMIN}/`) ? currentSession(req, auth) : null;
    if (pendingChange?.s.mfa === 'verified' && pendingChange.acc.passwordChangeRequired) {
      return (
        json(
          res,
          403,
          {
            ...apiError(403, 'Forbidden', 'Troca de senha obrigatória.'),
            code: 'PASSWORD_CHANGE_REQUIRED',
          },
          noStore,
        ),
        true
      );
    }
    if (path === `${ADMIN}/me/sessions` || path.startsWith(`${ADMIN}/me/sessions/`))
      return handleOwnSessions(req, res, path, auth, helpers);
    return false;
  }
  // O front corrige a diferença de relógio pelo cabeçalho Date (R3): ele acompanha o relógio simulado, como na API real
  // o Date acompanha os horários de expiração.
  res.setHeader('Date', new Date(now(auth)).toUTCString());

  if (isCrossOriginWrite(req)) {
    auth.crossOriginRejections += 1;
    return (json(res, 403, apiError(403, 'Forbidden', 'Origem não permitida.')), true);
  }

  const unauthorized = () =>
    json(res, 401, apiError(401, 'Unauthorized', 'Não autenticado.'), noStore);
  // Rota de etapa chamada fora da etapa (sessão válida): 403 com código, sessão mantida (feature 006 do backend).
  const stepNotAllowed = () =>
    json(
      res,
      403,
      { ...apiError(403, 'Forbidden', 'Etapa não permitida.'), code: 'STEP_NOT_ALLOWED' },
      noStore,
    );

  if (path === `${ADMIN}/auth/sign-in` && req.method === 'POST') {
    if (scenario.signIn === 'rate-limited') {
      return (
        json(
          res,
          429,
          coded(429, 'Too Many Requests', 'Muitas tentativas.', 'TOO_MANY_ATTEMPTS'),
          rateLimitHeaders(scenario),
        ),
        true
      );
    }
    const body = await readJson(req, readBody);
    if (!strict(body, ['email', 'password'])) return (unauthorized(), true);
    const acc = auth.accounts.get(String(body.email).toLowerCase());
    // Mesma resposta para e-mail inexistente, senha errada, conta bloqueada ou desativada (AUTH-01).
    if (!acc || acc.password !== body.password || acc.status !== 'ACTIVE')
      return (unauthorized(), true);
    const old = cookieOf(req);
    if (old) auth.sessions.delete(old);
    const { sid, s } = openSession(auth, acc.email, {
      userAgent: req.headers['user-agent'] ? String(req.headers['user-agent']).slice(0, 255) : null,
    });
    return (
      json(
        res,
        200,
        { nextStep: stepOf(acc, s), ...expiry(auth, s) },
        { ...noStore, 'Set-Cookie': setCookie(sid) },
      ),
      true
    );
  }

  const cur = currentSession(req, auth);

  if (path === `${ADMIN}/auth/sign-out` && req.method === 'POST') {
    // Igual à API: sem sessão, 204 sem cookie (sair é idempotente).
    if (!cur) return (res.writeHead(204), res.end(), true);
    auth.sessions.delete(cur.sid);
    res.writeHead(204, { 'Set-Cookie': clearCookie() });
    res.end();
    return true;
  }

  if (!cur) return (unauthorized(), true);
  const { sid, s, acc } = cur;

  if (path === `${ADMIN}/auth/mfa/challenge` && req.method === 'POST') {
    if (stepOf(acc, s) !== 'MFA_REQUIRED') return (stepNotAllowed(), true);
    if (scenario.challenge === 'rate-limited') {
      return (
        json(res, 429, coded(429, 'Too Many Requests', 'Muitas tentativas.', 'TOO_MANY_ATTEMPTS'), {
          ...noStore,
          ...rateLimitHeaders(scenario),
        }),
        true
      );
    }
    if (scenario.challenge === 'locked') {
      return (
        json(res, 423, coded(423, 'Locked', 'Bloqueado temporariamente.', 'MFA_LOCKED'), noStore),
        true
      );
    }
    const body = await readJson(req, readBody);
    const ok =
      (strict(body, ['code']) && body.code === VALID_TOTP && scenario.challenge !== 'invalid') ||
      (strict(body, ['recoveryCode']) && acc.recoveryCodes.includes(body.recoveryCode));
    if (!ok) {
      const path = body && 'recoveryCode' in body ? 'recoveryCode' : 'code';
      return (json(res, 422, mfaCodeInvalid(path), noStore), true);
    }
    if (body.recoveryCode)
      acc.recoveryCodes = acc.recoveryCodes.filter((c) => c !== body.recoveryCode);
    s.mfa = 'verified';
    acc.lastLoginAt = new Date(now(auth)).toISOString();
    s.lastActiveAt = now(auth);
    const next = rotate(auth, sid, s);
    return (
      json(
        res,
        200,
        { nextStep: stepOf(acc, s), ...expiry(auth, s) },
        { ...noStore, 'Set-Cookie': setCookie(next) },
      ),
      true
    );
  }

  if (path === `${ADMIN}/auth/mfa/enrollment` && req.method === 'POST') {
    if (stepOf(acc, s) !== 'MFA_ENROLLMENT_REQUIRED') return (stepNotAllowed(), true);
    s.enrolling = true;
    return (
      json(
        res,
        200,
        {
          otpauthUri: `otpauth://totp/Canal%20de%20Den%C3%BAncias:${encodeURIComponent(acc.email)}?secret=${MOCK_SECRET}&issuer=Canal%20de%20Den%C3%BAncias`,
          qrCodeDataUri: QR_PNG,
          secret: MOCK_SECRET,
        },
        noStore,
      ),
      true
    );
  }

  if (path === `${ADMIN}/auth/mfa/enrollment/confirmation` && req.method === 'POST') {
    if (!s.enrolling || stepOf(acc, s) !== 'MFA_ENROLLMENT_REQUIRED')
      return (stepNotAllowed(), true);
    const body = await readJson(req, readBody);
    if (!strict(body, ['code']) || body.code !== VALID_TOTP)
      return (json(res, 422, mfaCodeInvalid('code'), noStore), true);
    acc.mfaEnabledAt = new Date(now(auth)).toISOString();
    acc.recoveryCodes = Array.from(
      { length: 10 },
      (_, i) => `SIMULADA-${String(i + 1).padStart(4, '0')}-REC`,
    );
    s.mfa = 'verified';
    acc.lastLoginAt = new Date(now(auth)).toISOString();
    s.enrolling = false;
    s.lastActiveAt = now(auth);
    const next = rotate(auth, sid, s);
    return (
      json(
        res,
        200,
        { recoveryCodes: acc.recoveryCodes, nextStep: stepOf(acc, s), ...expiry(auth, s) },
        { ...noStore, 'Set-Cookie': setCookie(next) },
      ),
      true
    );
  }

  if (path === `${ADMIN}/me/password` && req.method === 'PUT') {
    const step = stepOf(acc, s);
    if (step !== 'DONE' && step !== 'PASSWORD_CHANGE_REQUIRED') return (stepNotAllowed(), true);
    const body = await readJson(req, readBody);
    if (!strict(body, ['currentPassword', 'newPassword'])) {
      return (json(res, 400, apiError(400, 'Bad Request', 'Corpo inválido.'), noStore), true);
    }
    if (body.currentPassword !== acc.password) {
      s.currentPasswordErrors += 1;
      if (s.currentPasswordErrors >= MAX_CURRENT_PASSWORD_ERRORS) {
        auth.sessions.delete(sid);
        return (
          json(
            res,
            429,
            coded(
              429,
              'Too Many Requests',
              'Sessão encerrada.',
              'CURRENT_PASSWORD_ATTEMPTS_EXCEEDED',
            ),
            { ...noStore, 'Set-Cookie': clearCookie() },
          ),
          true
        );
      }
      return (
        json(
          res,
          422,
          fieldError('CURRENT_PASSWORD_INVALID', 'currentPassword', 'Senha atual inválida.'),
          noStore,
        ),
        true
      );
    }
    if (body.newPassword.length < 12) {
      return (
        json(res, 422, fieldError('PASSWORD_TOO_SHORT', 'newPassword', 'Senha curta.'), noStore),
        true
      );
    }
    if (body.newPassword === acc.password) {
      return (
        json(
          res,
          422,
          fieldError('PASSWORD_SAME_AS_CURRENT', 'newPassword', 'Senha igual à atual.'),
          noStore,
        ),
        true
      );
    }
    if (COMMON_PASSWORDS.has(body.newPassword.toLowerCase())) {
      return (
        json(res, 422, fieldError('PASSWORD_COMMON', 'newPassword', 'Senha comum.'), noStore),
        true
      );
    }
    acc.password = body.newPassword;
    acc.passwordChangeRequired = false;
    for (const [other, os] of auth.sessions)
      if (other !== sid && os.email === acc.email) auth.sessions.delete(other);
    s.lastActiveAt = now(auth);
    const next = rotate(auth, sid, s);
    return (
      json(
        res,
        200,
        { nextStep: stepOf(acc, s), ...expiry(auth, s) },
        { ...noStore, 'Set-Cookie': setCookie(next) },
      ),
      true
    );
  }

  if (path === `${ADMIN}/me` && req.method === 'GET') {
    // Exige segundo fator (AUTH-03): sem ele, 401. Com troca de senha pendente, responde com passwordChangeRequired.
    if (s.mfa !== 'verified') return (unauthorized(), true);
    s.lastActiveAt = now(auth);
    return (json(res, 200, currentUser(auth, acc, s), noStore), true);
  }

  return false;
}

/** `Retry-After` do 429 da entrada (feature 010): padrão de 840 s, `rateLimitRetryAfter` numérico ou `'none'`. */
function rateLimitHeaders(scenario) {
  const value = scenario.rateLimitRetryAfter ?? RATE_LIMIT_RETRY_AFTER;
  return value === 'none' ? {} : { 'Retry-After': String(value) };
}

/** Id público da sessão (32 hex), derivado do sid como a API deriva do id interno: nunca o valor do cookie. */
const publicIdOf = (sid) =>
  createHash('sha256').update(`SIMULADA:${sid}`).digest('hex').slice(0, 32);

/**
 * Sessões da própria pessoa (AUTH-02 da API, feature 010): `GET /me/sessions` e `DELETE /me/sessions/:id`. O
 * encerramento por id não apaga o cookie (como a API); a sessão encerrada passa a responder 401.
 */
function handleOwnSessions(req, res, path, auth, helpers) {
  const { json, apiError, scenario } = helpers;
  const noStore = { 'Cache-Control': 'no-store' };
  if (isCrossOriginWrite(req)) {
    auth.crossOriginRejections += 1;
    return (json(res, 403, apiError(403, 'Forbidden', 'Origem não permitida.')), true);
  }
  const cur = currentSession(req, auth);
  if (!cur || cur.s.mfa !== 'verified')
    return (json(res, 401, apiError(401, 'Unauthorized', 'Não autenticado.'), noStore), true);
  const mine = [...auth.sessions].filter(
    ([, s]) =>
      s.email.toLowerCase() === cur.acc.email.toLowerCase() &&
      s.mfa === 'verified' &&
      alive(auth, s),
  );
  if (path === `${ADMIN}/me/sessions` && req.method === 'GET') {
    if (scenario.sessions === 'error')
      return (json(res, 500, apiError(500, 'Internal Server Error', 'Erro interno.')), true);
    cur.s.lastActiveAt = now(auth);
    const list = mine
      .sort(([, a], [, b]) => b.createdAt - a.createdAt)
      .map(([sid, s]) => ({
        id: publicIdOf(sid),
        createdAt: new Date(s.createdAt).toISOString(),
        lastActiveAt: new Date(s.lastActiveAt).toISOString(),
        ip: SESSION_IP,
        userAgent: s.userAgent ?? null,
        current: sid === cur.sid,
      }));
    return (json(res, 200, list, noStore), true);
  }
  const id = path.slice(`${ADMIN}/me/sessions/`.length);
  if (req.method === 'DELETE' && path.startsWith(`${ADMIN}/me/sessions/`) && !id.includes('/')) {
    if (!/^[0-9a-f]{32}$/.test(id))
      return (json(res, 400, apiError(400, 'Bad Request', 'Id inválido.'), noStore), true);
    const target = mine.find(([sid]) => publicIdOf(sid) === id);
    if (!target)
      return (json(res, 404, apiError(404, 'Not Found', 'Sessão não encontrada.'), noStore), true);
    auth.sessions.delete(target[0]);
    res.writeHead(204, noStore);
    res.end();
    return true;
  }
  return false;
}
