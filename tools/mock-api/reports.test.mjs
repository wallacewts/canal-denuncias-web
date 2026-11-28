// Testes das rotas de denúncias simuladas (feature 007, contracts/mock-reports-api.md). Uso: npm run test:scripts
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
const REPORTS = `${ADMIN}/reports`;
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

async function all(sid, query = '') {
  const items = [];
  let cursor = null;
  for (;;) {
    const page = await call(
      'GET',
      `${REPORTS}?limit=7${query}${cursor ? `&after=${encodeURIComponent(cursor)}` : ''}`,
      { sid },
    );
    assert.equal(page.status, 200, page.text);
    items.push(...page.body.items);
    cursor = page.body.nextCursor;
    if (!cursor) return items;
  }
}

test('sem sessão: 401; sem reports.list: 403 ACCESS_DENIED', async () => {
  assert.equal((await call('GET', REPORTS)).status, 401);
  for (const email of [ACCOUNTS.admin, ACCOUNTS.semPermissoes]) {
    const sid = await sidFor(email);
    const list = await call('GET', REPORTS, { sid });
    assert.equal(list.status, 403);
    assert.equal(list.body.code, 'ACCESS_DENIED');
  }
});

test('escopo: Gestora e DPO veem todas; Analista só as três atribuídas', async () => {
  const gestora = await all(await sidFor(ACCOUNTS.gestora));
  const dpo = await all(await sidFor(ACCOUNTS.dpo));
  assert.ok(gestora.length >= 50);
  assert.equal(dpo.length, gestora.length);
  const analista = await all(await sidFor(ACCOUNTS.analistaComDenuncias));
  assert.equal(analista.length, 3);
  assert.ok(analista.every((r) => r.assignedTo?.name === 'Analista Ocupada SIMULADA'));
});

test('ordem por prazo, nulos no fim, cursor sem repetir nem perder', async () => {
  const items = await all(await sidFor(ACCOUNTS.gestora));
  assert.equal(new Set(items.map((r) => r.id)).size, items.length);
  const firstNull = items.findIndex((r) => r.dueAt === null);
  assert.ok(firstNull > 0);
  assert.ok(items.slice(firstNull).every((r) => r.dueAt === null));
  const dated = items.slice(0, firstNull).map((r) => r.dueAt);
  assert.deepEqual(dated, [...dated].sort());
  assert.ok(items[0].overdue, 'vencidas primeiro');
  assert.ok(items.some((r) => r.status === 'AWAITING_REPORTER' && r.dueAt === null));
  assert.ok(items.some((r) => r.priority === null) && items.some((r) => r.assignedTo === null));
});

test('filtros combinados; atribuídas a mim; vencidas', async () => {
  const sid = await sidFor(ACCOUNTS.gestora);
  const received = await all(sid, '&status=RECEIVED&priority=HIGH');
  assert.ok(received.length > 0);
  assert.ok(received.every((r) => r.status === 'RECEIVED' && r.priority === 'HIGH'));
  const mine = await all(sid, '&assignedTo=me');
  assert.equal(mine.length, 2);
  const overdue = await all(sid, '&overdue=true');
  assert.ok(overdue.length > 0 && overdue.every((r) => r.overdue));
  const notOverdue = await all(sid, '&overdue=false');
  assert.ok(notOverdue.every((r) => !r.overdue));
});

test('filtro ou cursor inválido: 400 sem repetir o valor', async () => {
  const sid = await sidFor(ACCOUNTS.gestora);
  for (const query of [
    'status=QUALQUERCOISA',
    'priority=URGENTE',
    'overdue=talvez',
    'assignedTo=alguem',
    'categoryId=xpto',
    'limit=0',
    'after=CURSORFALSO',
  ]) {
    const res = await call('GET', `${REPORTS}?${query}`, { sid });
    assert.equal(res.status, 400, query);
    const value = query.split('=')[1];
    // Valores curtos (como 0) aparecem por acaso no requestId; os longos nunca podem voltar.
    if (value.length > 3) assert.ok(!res.text.includes(value), query);
  }
});

test('detalhe: conteúdo no escopo; 404 igual para inexistente e fora do escopo; 400 para id malformado', async () => {
  const gestora = await sidFor(ACCOUNTS.gestora);
  const [first] = (await call('GET', `${REPORTS}?limit=1`, { sid: gestora })).body.items;
  const detail = await call('GET', `${REPORTS}/${first.id}`, { sid: gestora });
  assert.equal(detail.status, 200);
  assert.equal(typeof detail.body.content.description, 'string');
  assert.equal(typeof detail.body.hasIdentity, 'boolean');

  const analista = await sidFor(ACCOUNTS.analistaComDenuncias);
  const mine = new Set((await all(analista)).map((r) => r.id));
  const others = (await all(gestora)).find((r) => !mine.has(r.id));
  const outside = await call('GET', `${REPORTS}/${others.id}`, { sid: analista });
  const missing = await call('GET', `${REPORTS}/0193a7b0-0000-7000-8000-00000000ffff`, {
    sid: analista,
  });
  assert.equal(outside.status, 404);
  assert.equal(missing.status, 404);
  const strip = (body) => ({ ...body, requestId: null });
  assert.deepEqual(strip(outside.body), strip(missing.body));
  assert.equal((await call('GET', `${REPORTS}/nao-e-uuid`, { sid: gestora })).status, 400);
});

test('detalhe expurgado: 410 REPORT_SHREDDED sem conteúdo', async () => {
  const sid = await sidFor(ACCOUNTS.gestora);
  const shredded = (await all(sid)).find((r) => r.protocol === 'DV-SIMUL-00009');
  const res = await call('GET', `${REPORTS}/${shredded.id}`, { sid });
  assert.equal(res.status, 410);
  assert.equal(res.body.code, 'REPORT_SHREDDED');
  assert.ok(!('content' in res.body));
});

test('dados de borda: identificação, relato máximo, marcação, categoria desativada e textos vazios', async () => {
  const sid = await sidFor(ACCOUNTS.gestora);
  const items = await all(sid);
  const byProtocol = (n) => items.find((r) => r.protocol === `DV-SIMUL-0000${n}`);
  const open = async (n) => (await call('GET', `${REPORTS}/${byProtocol(n).id}`, { sid })).body;
  assert.equal((await open(3)).hasIdentity, true);
  const max = await open(1);
  assert.equal(max.content.description.length, 10_000);
  assert.equal(max.content.involved.length, 20);
  assert.match((await open(2)).content.description, /<b>/);
  assert.match(byProtocol(7).category.name, /desativada/);
  assert.equal((await open(4)).content.location, '');
});

test('cenários: reports empty e error; reportDetail error e unavailable', async () => {
  const sid = await sidFor(ACCOUNTS.gestora);
  const [first] = (await call('GET', `${REPORTS}?limit=1`, { sid })).body.items;
  await call('POST', '/__mock/scenario', { body: { reports: 'empty' } });
  assert.deepEqual((await call('GET', REPORTS, { sid })).body, { items: [], nextCursor: null });
  await call('POST', '/__mock/scenario', { body: { reports: 'error' } });
  assert.equal((await call('GET', REPORTS, { sid })).status, 500);
  await call('POST', '/__mock/scenario', { body: { reportDetail: 'error' } });
  assert.equal((await call('GET', `${REPORTS}/${first.id}`, { sid })).status, 500);
  await call('POST', '/__mock/scenario', { body: { reportDetail: 'unavailable' } });
  assert.equal((await call('GET', `${REPORTS}/${first.id}`, { sid })).status, 503);
});
