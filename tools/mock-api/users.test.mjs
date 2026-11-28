// Testes das rotas de equipe simuladas (feature 005, contracts/mock-users-api.md). Uso: npm run test:scripts
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { ACCOUNTS, DEFAULT_PASSWORD, VALID_TOTP } from './auth.mjs';
import { createMockApi } from './server.mjs';

let server;
let base;

before(async () => {
  server = createMockApi();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((resolve) => server.close(resolve)));
beforeEach(async () => {
  await fetch(`${base}/__mock/reset`, { method: 'POST' });
});

const ADMIN = '/api/admin/v1';
const USERS = `${ADMIN}/users`;
const STAFF_USER_KEYS = [
  'createdAt',
  'email',
  'id',
  'lastLoginAt',
  'mfaEnabled',
  'name',
  'passwordChangeRequired',
  'roles',
  'status',
  'updatedAt',
];
const sidOf = (res) => /sid=([^;]*)/.exec(res.headers.get('set-cookie') ?? '')?.[1] ?? null;

async function call(method, path, { body, sid, headers = {} } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(sid ? { Cookie: `sid=${sid}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { res, status: res.status, body: text ? JSON.parse(text) : null, text };
}

const scenario = (body) => call('POST', '/__mock/scenario', { body });

async function signedIn(email, password = DEFAULT_PASSWORD) {
  const first = await call('POST', `${ADMIN}/auth/sign-in`, { body: { email, password } });
  if (first.body?.nextStep !== 'MFA_REQUIRED') return { sid: sidOf(first.res), step: first.body };
  const mfa = await call('POST', `${ADMIN}/auth/mfa/challenge`, {
    body: { code: VALID_TOTP },
    sid: sidOf(first.res),
  });
  return { sid: sidOf(mfa.res), step: mfa.body };
}

async function adminSid() {
  return (await signedIn(ACCOUNTS.admin)).sid;
}

async function findUser(sid, email) {
  let after;
  for (;;) {
    const page = await call('GET', `${USERS}?limit=100${after ? `&after=${after}` : ''}`, { sid });
    const found = page.body.items.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (found || !page.body.nextCursor) return found;
    after = page.body.nextCursor;
  }
}

const sessionsOf = async (email) =>
  (await call('GET', `/__mock/users/${encodeURIComponent(email)}/sessions`)).body.sessions;

test('permissões: sem sessão 401, sem users.manage 403, escrita de outra origem 403', async () => {
  assert.equal((await call('GET', USERS)).status, 401);
  const noAccess = (await signedIn(ACCOUNTS.semPermissoes)).sid;
  assert.equal((await call('GET', USERS, { sid: noAccess })).status, 403);
  const sid = await adminSid();
  const cross = await call('POST', USERS, {
    sid,
    body: { name: 'X', email: 'x@x.test', roles: ['ANALYST'] },
    headers: { 'Sec-Fetch-Site': 'cross-site' },
  });
  assert.equal(cross.status, 403);
});

test('lista: formato da pessoa sem segredos, ordem de criação, filtros, cursor e limites', async () => {
  const sid = await adminSid();
  const all = await call('GET', `${USERS}?limit=100`, { sid });
  assert.equal(all.status, 200);
  assert.deepEqual(Object.keys(all.body).sort(), ['items', 'nextCursor']);
  for (const user of all.body.items) assert.deepEqual(Object.keys(user).sort(), STAFF_USER_KEYS);
  assert.ok(!all.text.includes(DEFAULT_PASSWORD) && !all.text.includes('SIMULADA-REC'));
  const created = all.body.items.map((u) => u.createdAt);
  assert.deepEqual([...created].sort(), created, 'ordem de criação');

  const blocked = await call('GET', `${USERS}?status=BLOCKED`, { sid });
  assert.deepEqual(
    blocked.body.items.map((u) => u.email),
    [ACCOUNTS.bloqueada],
  );
  const analysts = await call('GET', `${USERS}?role=ANALYST&status=ACTIVE`, { sid });
  assert.ok(analysts.body.items.every((u) => u.roles.includes('ANALYST') && u.status === 'ACTIVE'));
  assert.ok(analysts.body.items.some((u) => u.email === ACCOUNTS.analistaComDenuncias));

  const seen = [];
  let after = null;
  do {
    const page = await call('GET', `${USERS}?limit=2${after ? `&after=${after}` : ''}`, { sid });
    assert.ok(page.body.items.length <= 2);
    seen.push(...page.body.items.map((u) => u.id));
    after = page.body.nextCursor;
  } while (after);
  assert.deepEqual(
    seen,
    all.body.items.map((u) => u.id),
    'sem repetir nem perder',
  );

  assert.equal((await call('GET', `${USERS}?after=qualquer`, { sid })).status, 400);
  assert.equal((await call('GET', `${USERS}?limit=0`, { sid })).status, 400);
  assert.equal((await call('GET', `${USERS}?limit=101`, { sid })).status, 400);
  assert.equal((await call('GET', `${USERS}?status=OUTRO`, { sid })).status, 400);
});

test('cenário users: many passa de uma página de 50', async () => {
  await scenario({ users: 'many' });
  const sid = await adminSid();
  const first = await call('GET', `${USERS}?limit=50`, { sid });
  assert.equal(first.body.items.length, 50);
  assert.ok(first.body.nextCursor);
  const second = await call('GET', `${USERS}?limit=50&after=${first.body.nextCursor}`, { sid });
  assert.ok(second.body.items.length > 0);
  assert.equal(second.body.nextCursor, null);
});

test('cadastro: validação, senha provisória só no 201, e-mail repetido sem diferenciar maiúsculas', async () => {
  const sid = await adminSid();
  const post = (body) => call('POST', USERS, { sid, body });
  for (const body of [
    { name: 'A', email: 'a@x.test' },
    { name: 'A', email: 'a@x.test', roles: [] },
    { name: '', email: 'a@x.test', roles: ['ANALYST'] },
    { name: 'A'.repeat(121), email: 'a@x.test', roles: ['ANALYST'] },
    { name: 'A', email: `${'a'.repeat(250)}@x.test`, roles: ['ANALYST'] },
    { name: 'A', email: 'a@x.test', roles: ['DONO'] },
    { name: 'A', email: 'a@x.test', roles: ['ANALYST'], extra: 1 },
  ]) {
    const res = await post(body);
    assert.equal(res.status, 400, JSON.stringify(body).slice(0, 60));
  }
  const ok = await post({
    name: 'Nova SIMULADA',
    email: 'Nova.SIMULADA@x.test',
    roles: ['ANALYST'],
  });
  assert.equal(ok.status, 201);
  assert.deepEqual(Object.keys(ok.body).sort(), ['temporaryPassword', 'user']);
  assert.match(ok.body.temporaryPassword, /^SIMULADA-.{11}$/);
  assert.deepEqual(Object.keys(ok.body.user).sort(), STAFF_USER_KEYS);
  assert.equal(ok.body.user.passwordChangeRequired, true);
  assert.equal(ok.body.user.mfaEnabled, false);
  assert.equal(ok.body.user.lastLoginAt, null);
  assert.equal(ok.body.user.status, 'ACTIVE');

  const again = await post({ name: 'Outra', email: 'nova.simulada@X.TEST', roles: ['DPO'] });
  assert.equal(again.status, 409);
  assert.equal(again.body.code, 'EMAIL_ALREADY_REGISTERED');
  assert.ok(!again.text.includes(ok.body.temporaryPassword));
  const list = await call('GET', `${USERS}?limit=100`, { sid });
  assert.ok(!list.text.includes(ok.body.temporaryPassword), 'senha só na resposta do cadastro');

  const login = await signedIn('nova.simulada@x.test', ok.body.temporaryPassword);
  assert.equal(login.step.nextStep, 'PASSWORD_CHANGE_REQUIRED');
});

test('nome: corrigido, 404 para id desconhecido, 400 para id ou corpo inválidos', async () => {
  const sid = await adminSid();
  const target = await findUser(sid, ACCOUNTS.semPermissoes);
  const renamed = await call('PATCH', `${USERS}/${target.id}`, {
    sid,
    body: { name: 'Novo Nome' },
  });
  assert.equal(renamed.status, 200);
  assert.equal(renamed.body.name, 'Novo Nome');
  assert.equal((await call('GET', `${USERS}/${target.id}`, { sid })).body.name, 'Novo Nome');
  const unknown = '00000000-0000-4000-8000-000000000000';
  assert.equal(
    (await call('PATCH', `${USERS}/${unknown}`, { sid, body: { name: 'X' } })).status,
    404,
  );
  assert.equal((await call('GET', `${USERS}/${unknown}`, { sid })).status, 404);
  assert.equal(
    (await call('PATCH', `${USERS}/nao-e-uuid`, { sid, body: { name: 'X' } })).status,
    400,
  );
  assert.equal(
    (await call('PATCH', `${USERS}/${target.id}`, { sid, body: { name: '' } })).status,
    400,
  );
});

test('status: si mesmo 403, bloqueio encerra as sessões, mesmo status sem efeito, desativar com denúncias 409', async () => {
  const sid = await adminSid();
  const self = await findUser(sid, ACCOUNTS.admin);
  const put = (id, status, as = sid) =>
    call('PUT', `${USERS}/${id}/status`, { sid: as, body: { status } });
  assert.equal((await put(self.id, 'BLOCKED')).status, 403);

  const victim = await findUser(sid, ACCOUNTS.semPermissoes);
  await signedIn(ACCOUNTS.semPermissoes);
  assert.equal(await sessionsOf(ACCOUNTS.semPermissoes), 1);
  const blocked = await put(victim.id, 'BLOCKED');
  assert.equal(blocked.status, 200);
  assert.equal(blocked.body.status, 'BLOCKED');
  assert.equal(await sessionsOf(ACCOUNTS.semPermissoes), 0, 'sessões encerradas na hora');
  const same = await put(victim.id, 'BLOCKED');
  assert.equal(same.status, 200);
  assert.equal(same.body.updatedAt, blocked.body.updatedAt, 'sem efeito');
  assert.equal((await put(victim.id, 'ACTIVE')).body.status, 'ACTIVE');

  const analyst = await findUser(sid, ACCOUNTS.analistaComDenuncias);
  const disable = await put(analyst.id, 'DISABLED');
  assert.equal(disable.status, 409);
  assert.equal(disable.body.code, 'USER_HAS_ASSIGNED_REPORTS');
  assert.deepEqual(disable.body.details, { assignedReports: 3 });
  assert.equal((await findUser(sid, ACCOUNTS.analistaComDenuncias)).status, 'ACTIVE');
  assert.equal((await put(analyst.id, 'BLOCKED')).status, 200, 'bloquear não olha atribuições');
  assert.equal((await put(analyst.id, 'OUTRO')).status, 400);
});

test('último Administrador ativo: 409 em status e em perfis (cenário only-admin)', async () => {
  await scenario({ users: 'only-admin' });
  // `pronta` gere a equipe sem ser Administradora (só no simulador): é quem consegue mirar a última Administradora.
  const sid = (await signedIn(ACCOUNTS.pronta)).sid;
  const admin = await findUser(sid, ACCOUNTS.admin);
  const status = await call('PUT', `${USERS}/${admin.id}/status`, {
    sid,
    body: { status: 'BLOCKED' },
  });
  assert.equal(status.status, 409);
  assert.equal(status.body.code, 'LAST_ACTIVE_ADMIN');
  const roles = await call('PUT', `${USERS}/${admin.id}/roles`, {
    sid,
    body: { roles: ['AUDITOR'] },
  });
  assert.equal(roles.status, 409);
  assert.equal(roles.body.code, 'LAST_ACTIVE_ADMIN');
  assert.deepEqual((await findUser(sid, ACCOUNTS.admin)).roles, ['ADMIN']);
});

test('perfis: si mesmo 403, tirar Analista com denúncias 409, permissões pelo catálogo, mesmo conjunto sem efeito', async () => {
  const sid = await adminSid();
  const self = await findUser(sid, ACCOUNTS.admin);
  const put = (id, roles) => call('PUT', `${USERS}/${id}/roles`, { sid, body: { roles } });
  assert.equal((await put(self.id, ['ADMIN', 'DPO'])).status, 403);

  const analyst = await findUser(sid, ACCOUNTS.analistaComDenuncias);
  const removed = await put(analyst.id, ['AUDITOR']);
  assert.equal(removed.status, 409);
  assert.equal(removed.body.code, 'USER_HAS_ASSIGNED_REPORTS');
  assert.equal(removed.body.details.assignedReports, 3);
  assert.equal(
    (await put(analyst.id, ['ANALYST', 'DPO'])).status,
    200,
    'manter Analista é permitido',
  );

  const target = await findUser(sid, ACCOUNTS.semPermissoes);
  const changed = await put(target.id, ['DPO']);
  assert.deepEqual(changed.body.roles, ['DPO']);
  const same = await put(target.id, ['DPO']);
  assert.equal(same.body.updatedAt, changed.body.updatedAt);
  const me = await call('GET', `${ADMIN}/me`, {
    sid: (await signedIn(ACCOUNTS.semPermissoes)).sid,
  });
  assert.deepEqual([...me.body.abilities].sort(), [
    'dashboard.read',
    'identity.approve',
    'reports.list',
    'reports.read',
    'retention.manage',
  ]);
  assert.equal((await put(target.id, [])).status, 400);
  assert.equal((await put(target.id, ['DONO'])).status, 400);
});

test('segundo fator: si mesmo 403; redefinir apaga o autenticador e os códigos e encerra as sessões (204)', async () => {
  const sid = await adminSid();
  const self = await findUser(sid, ACCOUNTS.admin);
  assert.equal((await call('POST', `${USERS}/${self.id}/mfa-reset`, { sid })).status, 403);

  const target = await findUser(sid, ACCOUNTS.semPermissoes);
  assert.equal(target.mfaEnabled, true);
  await signedIn(ACCOUNTS.semPermissoes);
  const reset = await call('POST', `${USERS}/${target.id}/mfa-reset`, { sid });
  assert.equal(reset.status, 204);
  assert.equal(reset.text, '');
  assert.equal((await call('GET', `${USERS}/${target.id}`, { sid })).body.mfaEnabled, false);
  assert.equal(await sessionsOf(ACCOUNTS.semPermissoes), 0);
  const login = await signedIn(ACCOUNTS.semPermissoes);
  assert.equal(login.step.nextStep, 'MFA_ENROLLMENT_REQUIRED');
  const unknown = '00000000-0000-4000-8000-000000000000';
  assert.equal((await call('POST', `${USERS}/${unknown}/mfa-reset`, { sid })).status, 404);
});
