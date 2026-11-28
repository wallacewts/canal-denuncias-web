// Rotas de equipe simuladas (USERS-02 a USERS-06), conforme specs/005-backoffice-team-users/contracts/mock-users-api.md
// e o contrato da API (openapi/admin.json). Só para desenvolvimento e e2e: o build dos apps nunca importa este arquivo,
// e as sentinelas (SIMULADA, __mock) fazem o check:build reprovar qualquer vazamento. Cada pessoa da equipe é uma conta
// do estado de autenticação (auth.mjs). Nenhum corpo de requisição vai para log.
import { randomBytes, randomUUID } from 'node:crypto';
import {
  abilitiesFor,
  account,
  currentSession,
  isCrossOriginWrite,
  now,
  readJson,
  revokeSessionsOf,
} from './auth.mjs';

const USERS = '/api/admin/v1/users';
const ROLES = ['ADMIN', 'COMPLIANCE_MANAGER', 'ANALYST', 'DPO', 'AUDITOR'];
const STATUSES = ['ACTIVE', 'BLOCKED', 'DISABLED'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CURSOR = /^SIMULADA\.([0-9a-f-]{36})$/;

const view = (acc) => ({
  id: acc.id,
  name: acc.name,
  email: acc.email,
  roles: acc.roles,
  status: acc.status,
  mfaEnabled: Boolean(acc.mfaEnabledAt),
  passwordChangeRequired: acc.passwordChangeRequired,
  lastLoginAt: acc.lastLoginAt,
  createdAt: acc.createdAt,
  updatedAt: acc.updatedAt,
});

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const onlyKeys = (body, keys) => isObject(body) && Object.keys(body).every((k) => keys.includes(k));
const validName = (v) => typeof v === 'string' && v.length >= 1 && v.length <= 120;
const validRoles = (v) =>
  Array.isArray(v) && v.length >= 1 && v.length <= 5 && v.every((r) => ROLES.includes(r));
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

/** Aplica uma vez por estado os cenários de equipe (`users: many | only-admin`). */
function applyScenario(auth, scenario) {
  const wanted = scenario.users ?? 'default';
  if (auth.usersScenario === wanted) return;
  auth.usersScenario = wanted;
  if (wanted === 'many') {
    for (let i = 1; i <= 60; i++) {
      const n = String(i).padStart(2, '0');
      const acc = account(`pessoa-${n}.SIMULADA@canal.test`, {
        name: `Pessoa ${n} SIMULADA`,
        roles: ['ANALYST'],
        abilities: abilitiesFor(['ANALYST']),
      });
      auth.accounts.set(acc.email.toLowerCase(), acc);
    }
  }
  if (wanted === 'only-admin') {
    for (const acc of auth.accounts.values())
      if (acc.roles.includes('ADMIN') && acc.email !== 'admin.SIMULADA@canal.test')
        acc.status = 'DISABLED';
  }
}

const activeAdmins = (auth) =>
  [...auth.accounts.values()].filter((a) => a.status === 'ACTIVE' && a.roles.includes('ADMIN'));

/**
 * Trata as rotas de equipe e a rota de controle das sessões por pessoa. Devolve false se a rota não for dela.
 * `helpers`: { json, apiError, readBody, scenario }.
 */
export async function handleUsers(req, res, url, auth, helpers) {
  const { json, apiError, readBody, scenario } = helpers;
  const path = url.pathname;
  const noStore = { 'Cache-Control': 'no-store' };
  applyScenario(auth, scenario);

  // Controle (só o e2e chama): quantas sessões vivas a pessoa tem.
  const control = /^\/__mock\/users\/([^/]+)\/sessions$/.exec(path);
  if (control && req.method === 'GET') {
    const email = decodeURIComponent(control[1]).toLowerCase();
    const sessions = [...auth.sessions.values()].filter((s) => s.email.toLowerCase() === email);
    return (json(res, 200, { sessions: sessions.length }), true);
  }

  if (path !== USERS && !path.startsWith(`${USERS}/`)) return false;

  const fail = (status, error, message, extra = {}) => (
    json(res, status, { ...apiError(status, error, message), ...extra }, noStore),
    true
  );
  const badRequest = () => fail(400, 'Bad Request', 'Requisição inválida.');

  if (isCrossOriginWrite(req)) {
    auth.crossOriginRejections += 1;
    return fail(403, 'Forbidden', 'Origem não permitida.');
  }
  const cur = currentSession(req, auth);
  if (!cur || cur.s.mfa !== 'verified') return fail(401, 'Unauthorized', 'Não autenticado.');
  if (!cur.acc.abilities.includes('users.manage')) return fail(403, 'Forbidden', 'Acesso negado.');
  const actor = cur.acc;
  const touch = (acc) => (acc.updatedAt = new Date(now(auth)).toISOString());

  if (path === USERS && req.method === 'GET') {
    const status = url.searchParams.get('status');
    const role = url.searchParams.get('role');
    const after = url.searchParams.get('after');
    const limitText = url.searchParams.get('limit');
    const limit = limitText === null ? 20 : Number(limitText);
    if (
      (status !== null && !STATUSES.includes(status)) ||
      (role !== null && !ROLES.includes(role)) ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    )
      return badRequest();
    const all = [...auth.accounts.values()]
      .filter(
        (a) => (status ? a.status === status : true) && (role ? a.roles.includes(role) : true),
      )
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    let start = 0;
    if (after !== null) {
      const id = CURSOR.exec(after)?.[1];
      const index = id ? all.findIndex((a) => a.id === id) : -1;
      if (index < 0) return badRequest();
      start = index + 1;
    }
    const items = all.slice(start, start + limit);
    const more = start + limit < all.length;
    return (
      json(
        res,
        200,
        { items: items.map(view), nextCursor: more ? `SIMULADA.${items.at(-1).id}` : null },
        noStore,
      ),
      true
    );
  }

  if (path === USERS && req.method === 'POST') {
    const body = await readJson(req, readBody);
    if (
      !onlyKeys(body, ['name', 'email', 'roles']) ||
      !validName(body.name) ||
      typeof body.email !== 'string' ||
      body.email.length > 254 ||
      !validRoles(body.roles)
    )
      return badRequest();
    if (auth.accounts.has(body.email.toLowerCase()))
      return fail(409, 'Conflict', 'E-mail já cadastrado.', { code: 'EMAIL_ALREADY_REGISTERED' });
    const temporaryPassword = `SIMULADA-${randomBytes(9).toString('base64url').slice(0, 11)}`;
    const createdAt = new Date(now(auth)).toISOString();
    const acc = account(body.email, {
      id: randomUUID(),
      name: body.name,
      password: temporaryPassword,
      roles: [...body.roles],
      abilities: abilitiesFor(body.roles),
      mfaEnabledAt: null,
      passwordChangeRequired: true,
      recoveryCodes: [],
      createdAt,
      updatedAt: createdAt,
    });
    auth.accounts.set(acc.email.toLowerCase(), acc);
    return (json(res, 201, { user: view(acc), temporaryPassword }, noStore), true);
  }

  const match = new RegExp(`^${USERS}/([^/]+)(/status|/roles|/mfa-reset)?$`).exec(path);
  if (!match) return fail(404, 'Not Found', 'Rota não encontrada.');
  const [, id, action = ''] = match;
  if (!UUID.test(id)) return badRequest();
  const target = [...auth.accounts.values()].find((a) => a.id === id);
  if (!target) return fail(404, 'Not Found', 'Pessoa não encontrada.');
  const self = target.id === actor.id;
  const lastAdmin =
    target.status === 'ACTIVE' && target.roles.includes('ADMIN') && activeAdmins(auth).length === 1;

  if (action === '' && req.method === 'GET') return (json(res, 200, view(target), noStore), true);

  if (action === '' && req.method === 'PATCH') {
    const body = await readJson(req, readBody);
    if (!onlyKeys(body, ['name']) || !validName(body.name)) return badRequest();
    if (body.name !== target.name) {
      target.name = body.name;
      touch(target);
    }
    return (json(res, 200, view(target), noStore), true);
  }

  if (action === '/status' && req.method === 'PUT') {
    const body = await readJson(req, readBody);
    if (!onlyKeys(body, ['status']) || !STATUSES.includes(body.status)) return badRequest();
    if (self) return fail(403, 'Forbidden', 'Ninguém altera o próprio status.');
    if (body.status === target.status) return (json(res, 200, view(target), noStore), true);
    if (lastAdmin && body.status !== 'ACTIVE')
      return fail(409, 'Conflict', 'Último administrador ativo.', { code: 'LAST_ACTIVE_ADMIN' });
    if (body.status === 'DISABLED' && target.assignedReports > 0)
      return fail(409, 'Conflict', 'A pessoa tem denúncias atribuídas.', {
        code: 'USER_HAS_ASSIGNED_REPORTS',
        details: { assignedReports: target.assignedReports },
      });
    const leavingActive = target.status === 'ACTIVE';
    target.status = body.status;
    touch(target);
    if (leavingActive) revokeSessionsOf(auth, target.email);
    return (json(res, 200, view(target), noStore), true);
  }

  if (action === '/roles' && req.method === 'PUT') {
    const body = await readJson(req, readBody);
    if (!onlyKeys(body, ['roles']) || !validRoles(body.roles)) return badRequest();
    if (self) return fail(403, 'Forbidden', 'Ninguém altera os próprios perfis.');
    if (sameSet(body.roles, target.roles)) return (json(res, 200, view(target), noStore), true);
    if (lastAdmin && !body.roles.includes('ADMIN'))
      return fail(409, 'Conflict', 'Último administrador ativo.', { code: 'LAST_ACTIVE_ADMIN' });
    if (
      target.roles.includes('ANALYST') &&
      !body.roles.includes('ANALYST') &&
      target.assignedReports > 0
    )
      return fail(409, 'Conflict', 'A pessoa tem denúncias atribuídas.', {
        code: 'USER_HAS_ASSIGNED_REPORTS',
        details: { assignedReports: target.assignedReports },
      });
    target.roles = [...body.roles];
    target.abilities = abilitiesFor(target.roles);
    touch(target);
    return (json(res, 200, view(target), noStore), true);
  }

  if (action === '/mfa-reset' && req.method === 'POST') {
    if (self) return fail(403, 'Forbidden', 'Ninguém redefine o próprio segundo fator.');
    target.mfaEnabledAt = null;
    target.recoveryCodes = [];
    touch(target);
    revokeSessionsOf(auth, target.email);
    return (res.writeHead(204), res.end(), true);
  }

  return fail(405, 'Method Not Allowed', 'Método não permitido.');
}
