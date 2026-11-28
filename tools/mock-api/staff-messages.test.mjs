// Testes das mensagens da equipe, das pessoas bloqueáveis e das categorias simuladas (feature 012,
// contracts/mock-messages-api.md). Uso: npm run test:scripts
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { ACCOUNTS, DEFAULT_PASSWORD, VALID_TOTP } from './auth.mjs';
import { createMockApi } from './server.mjs';

let server;
let base;
const logs = [];
const originalLog = console.log;
const originalError = console.error;

before(async () => {
  console.log = (...a) => logs.push(a.join(' '));
  console.error = (...a) => logs.push(a.join(' '));
  server = createMockApi();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => {
  console.log = originalLog;
  console.error = originalError;
  return new Promise((resolve) => server.close(resolve));
});
beforeEach(async () => {
  await fetch(`${base}/__mock/reset`, { method: 'POST' });
});

const ADMIN = '/api/admin/v1';
const REPORTS = `${ADMIN}/reports`;
const id = (n) => `0193a7b0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const sidOf = (res) => /sid=([^;]*)/.exec(res.headers.get('set-cookie') ?? '')?.[1] ?? null;

async function call(method, path, { body, sid } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(sid ? { Cookie: `sid=${sid}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, text };
}

async function sidFor(email) {
  const first = await fetch(`${base}${ADMIN}/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: DEFAULT_PASSWORD }),
  });
  const mfa = await fetch(`${base}${ADMIN}/auth/mfa/challenge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: `sid=${sidOf(first)}` },
    body: JSON.stringify({ code: VALID_TOTP }),
  });
  return sidOf(mfa);
}

const me = async (sid) => (await call('GET', `${ADMIN}/me`, { sid })).body;
const detail = async (n, sid) => call('GET', `${REPORTS}/${id(n)}`, { sid });
const transition = (n, sid, body) => call('POST', `${REPORTS}/${id(n)}/transitions`, { sid, body });
const scenario = (body) =>
  fetch(`${base}/__mock/scenario`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

// Status das denúncias simuladas: n % 10 em STATUS_CYCLE (reports.mjs); 10 é RECEIVED e 11 IN_TRIAGE. Os outros
// casos são achados pelo detalhe.
async function findReport(sid, predicate) {
  for (let n = 1; n <= 60; n++) {
    const d = await detail(n, sid);
    if (d.status === 200 && predicate(d.body)) return { n, report: d.body };
  }
  throw new Error('nenhuma denúncia simulada atende ao critério');
}

const messages = (n, sid, query = '') =>
  call('GET', `${REPORTS}/${id(n)}/messages${query}`, { sid });
const send = (n, sid, body) => call('POST', `${REPORTS}/${id(n)}/messages`, { sid, body });
const waitTransition = (r) => r.allowedTransitions.find((t) => t.to === 'AWAITING_REPORTER');

test('conversa: ordem, autor, lida só por quem trata (o DPO não marca)', async () => {
  const dpo = await sidFor(ACCOUNTS.dpo);
  const byDpo = await messages(2, dpo);
  assert.equal(byDpo.status, 200);
  assert.deepEqual(
    byDpo.body.items.map((m) => m.author.type),
    ['REPORTER', 'STAFF'],
  );
  assert.equal(byDpo.body.items[0].read, false);
  assert.equal(byDpo.body.nextCursor, null);
  assert.ok(byDpo.body.items.every((m) => !('seq' in m)));
  const analyst = await sidFor(ACCOUNTS.analistaComDenuncias);
  assert.equal((await messages(2, analyst)).body.items[0].read, true);
  assert.equal((await messages(10, dpo)).body.items.length, 0);
});

test('escopo: Analista não atribuída 404; DPO não envia (403); expurgada 410; cursor e limite', async () => {
  const other = await sidFor(ACCOUNTS.analista2);
  assert.equal((await messages(2, other)).status, 404);
  const dpo = await sidFor(ACCOUNTS.dpo);
  const refused = await send(2, dpo, { body: 'Texto SIMULADA' });
  assert.equal(refused.status, 403);
  assert.equal(refused.body.code, 'ACCESS_DENIED');
  const g = await sidFor(ACCOUNTS.gestora);
  assert.equal((await messages(9, g)).status, 410);
  assert.equal((await send(9, g, { body: 'Texto SIMULADA' })).status, 410);
  assert.equal((await messages(2, g, '?limit=0')).status, 400);
  assert.equal((await messages(2, g, '?after=xyz')).status, 400);
  const first = await messages(2, g, '?limit=1');
  assert.ok(first.body.nextCursor.startsWith('SIMULADA.'));
  const second = await messages(2, g, `?limit=1&after=${first.body.nextCursor}`);
  assert.equal(second.body.items[0].author.type, 'STAFF');
  assert.equal(second.body.nextCursor, null);
});

test('envio: 201, validação sem eco, encerrada 409 e caseWrite unavailable 503', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const created = await send(5, g, { body: 'Pergunta SIMULADA XQZ' });
  assert.equal(created.status, 201);
  assert.equal(created.body.author.type, 'STAFF');
  assert.equal(created.body.author.user.name, (await me(g)).name);
  assert.equal(created.body.read, false);
  assert.ok(!Number.isNaN(Date.parse(created.body.createdAt)));
  const blank = await send(5, g, { body: '   ' });
  assert.equal(blank.status, 400);
  assert.ok(!blank.text.includes('   "'), 'sem eco');
  assert.equal((await send(5, g, { body: 'x'.repeat(5_001) })).status, 400);
  assert.equal((await send(5, g, { body: 'ok', extra: 1 })).status, 400);
  const closed = await send(6, g, { body: 'Texto SIMULADA' });
  assert.equal(closed.status, 409);
  assert.equal(closed.body.code, 'REPORT_CLOSED');
  await scenario({ caseWrite: 'unavailable' });
  const down = await send(5, g, { body: 'Texto SIMULADA' });
  assert.equal(down.status, 503);
  assert.equal(down.body.code, undefined);
  await scenario({ caseWrite: 'changed' });
  assert.equal((await send(5, g, { body: 'Texto SIMULADA' })).status, 201);
  assert.ok(!logs.some((l) => l.includes('XQZ')), 'nenhum texto em log');
});

test('aguardar o denunciante exige mensagem da equipe depois da entrada em apuração', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  assert.deepEqual(waitTransition((await detail(5, g)).body).unmet, ['REPORTER_MESSAGE']);
  assert.deepEqual(waitTransition((await detail(2, g)).body).unmet, []);
  const refused = await transition(5, g, { to: 'AWAITING_REPORTER', from: 'UNDER_INVESTIGATION' });
  assert.equal(refused.status, 400);
  assert.equal(refused.body.code, 'REPORTER_MESSAGE_REQUIRED');
  await send(5, g, { body: 'Pergunta SIMULADA' });
  assert.deepEqual(waitTransition((await detail(5, g)).body).unmet, []);
  const waiting = await transition(5, g, { to: 'AWAITING_REPORTER', from: 'UNDER_INVESTIGATION' });
  assert.equal(waiting.status, 200);
  const back = await transition(5, g, { to: 'UNDER_INVESTIGATION', from: 'AWAITING_REPORTER' });
  assert.deepEqual(waitTransition(back.body).unmet, ['REPORTER_MESSAGE']);
});

test('cenários staffMessages: many (130 na denúncia 2) e error (500)', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  await scenario({ staffMessages: 'many' });
  const page = await messages(2, g, '?limit=100');
  assert.equal(page.body.items.length, 100);
  const rest = await messages(2, g, `?limit=100&after=${page.body.nextCursor}`);
  assert.equal(rest.body.items.length, 32);
  assert.equal(rest.body.nextCursor, null);
  await scenario({ staffMessages: 'error' });
  assert.equal((await messages(2, g)).status, 500);
});

test('bloqueáveis: Analistas, Gestora e DPO ativos com os perfis, sem bloqueados; só a Gestora', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const list = await call('GET', `${REPORTS}/${id(21)}/blockable-users`, { sid: g });
  assert.equal(list.status, 200);
  const names = list.body.items.map((u) => u.name);
  assert.deepEqual(
    names,
    [...names].sort((a, b) => a.localeCompare(b)),
  );
  const roles = new Set(list.body.items.flatMap((u) => u.roles));
  assert.deepEqual([...roles].sort(), ['ANALYST', 'COMPLIANCE_MANAGER', 'DPO']);
  const self = (await me(g)).id;
  assert.ok(list.body.items.some((u) => u.id === self));
  const dpo = list.body.items.find((u) => u.roles.includes('DPO'));
  await call('POST', `${REPORTS}/${id(21)}/access-blocks`, {
    sid: g,
    body: { userId: dpo.id, reason: 'Motivo SIMULADA' },
  });
  const after = await call('GET', `${REPORTS}/${id(21)}/blockable-users`, { sid: g });
  assert.ok(!after.body.items.some((u) => u.id === dpo.id));
  const analyst = await sidFor(ACCOUNTS.analistaComDenuncias);
  assert.equal(
    (await call('GET', `${REPORTS}/${id(2)}/blockable-users`, { sid: analyst })).status,
    403,
  );
  assert.equal((await call('GET', `${REPORTS}/${id(9)}/blockable-users`, { sid: g })).status, 410);
});

test('categorias para o filtro: ativas e a desativada, reports.list, cenário de erro', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const list = await call('GET', `${ADMIN}/report-categories`, { sid: g });
  assert.equal(list.status, 200);
  assert.equal(list.body.length, 4);
  assert.equal(list.body.filter((c) => !c.active).length, 1);
  const inbox = await call('GET', `${REPORTS}?categoryId=${list.body[0].id}&limit=100`, { sid: g });
  assert.ok(inbox.body.items.length > 0);
  assert.ok(inbox.body.items.every((r) => r.category.id === list.body[0].id));
  const admin = await sidFor(ACCOUNTS.admin);
  assert.equal((await call('GET', `${ADMIN}/report-categories`, { sid: admin })).status, 403);
  assert.equal((await call('GET', `${ADMIN}/report-categories`)).status, 401);
  await scenario({ reportCategories: 'error' });
  assert.equal((await call('GET', `${ADMIN}/report-categories`, { sid: g })).status, 500);
});
