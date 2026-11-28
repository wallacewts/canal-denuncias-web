// Testes da gestão do caso simulada (feature 008, contracts/mock-case-api.md). Uso: npm run test:scripts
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

test('allowedTransitions por perfil: Gestora triagem, Analista só tratamento, DPO vazio', async () => {
  const gestora = await sidFor(ACCOUNTS.gestora);
  const received = await findReport(gestora, (r) => r.status === 'RECEIVED');
  assert.deepEqual(received.report.allowedTransitions, [
    { to: 'IN_TRIAGE', requires: [], unmet: [] },
  ]);
  const dpo = await sidFor(ACCOUNTS.dpo);
  assert.deepEqual((await detail(received.n, dpo)).body.allowedTransitions, []);

  const analyst = await sidFor(ACCOUNTS.analistaComDenuncias);
  const mine = await findReport(analyst, (r) => r.status === 'UNDER_INVESTIGATION');
  assert.deepEqual(mine.report.allowedTransitions.map((t) => t.to).sort(), [
    'AWAITING_REPORTER',
    'CONCLUDED',
  ]);
  const conclude = mine.report.allowedTransitions.find((t) => t.to === 'CONCLUDED');
  assert.deepEqual(conclude.requires, ['OUTCOME', 'JUSTIFICATION']);
});

test('IN_TRIAGE sem responsável: unmet ASSIGNEE e 400 ASSIGNEE_REQUIRED; cenário unmet unknown', async () => {
  const gestora = await sidFor(ACCOUNTS.gestora);
  const { n, report } = await findReport(
    gestora,
    (r) => r.status === 'IN_TRIAGE' && r.assignedTo === null,
  );
  const forward = report.allowedTransitions.find((t) => t.to === 'UNDER_INVESTIGATION');
  assert.deepEqual(forward.unmet, ['ASSIGNEE']);
  const invalid = report.allowedTransitions.find((t) => t.to === 'INVALID');
  assert.deepEqual(invalid.requires, ['JUSTIFICATION']);
  const res = await transition(n, gestora, { to: 'UNDER_INVESTIGATION', from: 'IN_TRIAGE' });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'ASSIGNEE_REQUIRED');

  await scenario({ unmet: 'unknown' });
  const again = await detail(n, gestora);
  const unmet = again.body.allowedTransitions.find((t) => t.to === 'UNDER_INVESTIGATION').unmet;
  assert.deepEqual(unmet, ['ASSIGNEE', 'SIMULADA_DESCONHECIDA']);
});

test('transição: requisitos, desfecho, from, par inválido e prazos gravados', async () => {
  const gestora = await sidFor(ACCOUNTS.gestora);
  const { n } = await findReport(gestora, (r) => r.status === 'UNDER_INVESTIGATION');
  const base = { to: 'CONCLUDED', from: 'UNDER_INVESTIGATION' };
  assert.equal(
    (await transition(n, gestora, { ...base, outcome: 'SUBSTANTIATED' })).body.code,
    'JUSTIFICATION_REQUIRED',
  );
  assert.equal(
    (await transition(n, gestora, { ...base, justification: 'XQZ SIMULADA' })).body.code,
    'OUTCOME_REQUIRED',
  );
  assert.equal(
    (
      await transition(n, gestora, {
        to: 'AWAITING_REPORTER',
        from: 'UNDER_INVESTIGATION',
        outcome: 'SUBSTANTIATED',
      })
    ).body.code,
    'OUTCOME_NOT_ALLOWED',
  );
  const blank = await transition(n, gestora, {
    ...base,
    outcome: 'SUBSTANTIATED',
    justification: '   ',
  });
  assert.equal(blank.status, 400);
  assert.ok(!blank.text.includes('   "'), 'sem eco');
  const extra = await transition(n, gestora, { ...base, extra: 1 });
  assert.equal(extra.status, 400);

  const changed = await transition(n, gestora, { to: 'AWAITING_REPORTER', from: 'IN_TRIAGE' });
  assert.equal(changed.status, 409);
  assert.equal(changed.body.code, 'REPORT_CHANGED');
  const invalid = await transition(n, gestora, { to: 'RECEIVED', from: 'UNDER_INVESTIGATION' });
  assert.equal(invalid.status, 409);
  assert.equal(invalid.body.code, 'INVALID_TRANSITION');

  const waiting = await transition(n, gestora, {
    to: 'AWAITING_REPORTER',
    from: 'UNDER_INVESTIGATION',
  });
  assert.equal(waiting.status, 200);
  assert.equal(waiting.body.status, 'AWAITING_REPORTER');
  assert.equal(waiting.body.dueAt, null);
  assert.ok(waiting.body.replyDueAt);
  const done = await transition(n, gestora, {
    to: 'CONCLUDED',
    from: 'AWAITING_REPORTER',
    outcome: 'UNSUBSTANTIATED',
    justification: 'Justificativa SIMULADA XQZ',
  });
  assert.equal(done.status, 200);
  assert.equal(done.body.outcome, 'UNSUBSTANTIATED');
  assert.ok(done.body.closedAt && done.body.retentionUntil);
  assert.equal(done.body.replyDueAt, null);
  assert.deepEqual(
    done.body.allowedTransitions.map((t) => t.to),
    ['ARCHIVED'],
  );
  const archived = await transition(n, gestora, { to: 'ARCHIVED', from: 'CONCLUDED' });
  assert.equal(archived.body.closedAt, done.body.closedAt);
  assert.equal(archived.body.outcome, 'UNSUBSTANTIATED');

  const history = await call('GET', `${REPORTS}/${id(n)}/history`, { sid: gestora });
  const last = history.body.items.filter((e) => e.type === 'STATUS_CHANGED').slice(-2);
  assert.equal(last[0].justification, 'Justificativa SIMULADA XQZ');
  assert.equal(last[0].actor.type, 'STAFF');
  assert.equal(last[1].to, 'ARCHIVED');
  assert.ok(!logs.some((l) => l.includes('XQZ')), 'justificativa fora dos logs');
});

test('habilidade e escopo: DPO 403, Analista 403 na triagem e 404 fora do escopo', async () => {
  const dpo = await sidFor(ACCOUNTS.dpo);
  assert.equal((await transition(10, dpo, { to: 'IN_TRIAGE', from: 'RECEIVED' })).status, 403);
  assert.equal(
    (await call('POST', `${REPORTS}/${id(10)}/notes`, { sid: dpo, body: { body: 'x' } })).status,
    403,
  );
  const analyst = await sidFor(ACCOUNTS.analistaComDenuncias);
  assert.equal(
    (await call('GET', `${REPORTS}/${id(2)}/assignable-users`, { sid: analyst })).status,
    403,
  );
  assert.equal((await transition(10, analyst, { to: 'IN_TRIAGE', from: 'RECEIVED' })).status, 404);
  const mine = await findReport(analyst, (r) => r.status !== 'RECEIVED');
  assert.ok(mine);
});

test('atribuição: elegíveis, troca com eventos, REPORT_CLOSED, não elegível e bloqueada', async () => {
  const gestora = await sidFor(ACCOUNTS.gestora);
  const { n } = await findReport(gestora, (r) => r.status === 'IN_TRIAGE');
  const list = await call('GET', `${REPORTS}/${id(n)}/assignable-users`, { sid: gestora });
  assert.equal(list.status, 200);
  const names = list.body.items.map((u) => u.name);
  assert.deepEqual(
    names,
    [...names].sort((a, b) => a.localeCompare(b)),
  );
  const beatriz = list.body.items.find((u) => u.name === 'Beatriz Analista SIMULADA');
  assert.ok(beatriz);
  const assigned = await call('PUT', `${REPORTS}/${id(n)}/assignee`, {
    sid: gestora,
    body: { userId: beatriz.id },
  });
  assert.equal(assigned.status, 200);
  assert.deepEqual(assigned.body.assignedTo, beatriz);
  assert.deepEqual(
    assigned.body.allowedTransitions.find((t) => t.to === 'UNDER_INVESTIGATION').unmet,
    [],
  );
  const notEligible = await call('PUT', `${REPORTS}/${id(n)}/assignee`, {
    sid: gestora,
    body: { userId: (await me(gestora)).id },
  });
  assert.equal(notEligible.body.code, 'ASSIGNEE_NOT_ELIGIBLE');

  const removed = await call('DELETE', `${REPORTS}/${id(n)}/assignee`, { sid: gestora });
  assert.equal(removed.status, 200);
  assert.equal(removed.body.assignedTo, null);
  const history = (await call('GET', `${REPORTS}/${id(n)}/history`, { sid: gestora })).body.items;
  assert.deepEqual(
    history.slice(-2).map((e) => e.type),
    ['ASSIGNED', 'UNASSIGNED'],
  );

  await call('POST', `${REPORTS}/${id(n)}/access-blocks`, {
    sid: gestora,
    body: { userId: beatriz.id, reason: 'Motivo SIMULADA' },
  });
  const blocked = await call('PUT', `${REPORTS}/${id(n)}/assignee`, {
    sid: gestora,
    body: { userId: beatriz.id },
  });
  assert.equal(blocked.body.code, 'ASSIGNEE_BLOCKED');
  const eligibleNow = await call('GET', `${REPORTS}/${id(n)}/assignable-users`, { sid: gestora });
  assert.ok(!eligibleNow.body.items.some((u) => u.id === beatriz.id));

  const closed = await findReport(gestora, (r) => r.closedAt !== null);
  const res = await call('PUT', `${REPORTS}/${id(closed.n)}/priority`, {
    sid: gestora,
    body: { priority: 'HIGH' },
  });
  assert.equal(res.body.code, 'REPORT_CLOSED');
});

test('prioridade: grava e valida', async () => {
  const gestora = await sidFor(ACCOUNTS.gestora);
  const res = await call('PUT', `${REPORTS}/${id(10)}/priority`, {
    sid: gestora,
    body: { priority: 'CRITICAL' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.priority, 'CRITICAL');
  const bad = await call('PUT', `${REPORTS}/${id(10)}/priority`, {
    sid: gestora,
    body: { priority: 'X' },
  });
  assert.equal(bad.status, 400);
});

test('conflito: bloquear a responsável desfaz a atribuição, 404 e fora da caixa; desbloqueio; autodeclaração', async () => {
  const gestora = await sidFor(ACCOUNTS.gestora);
  const analyst = await sidFor(ACCOUNTS.analistaComDenuncias);
  const analystId = (await me(analyst)).id;
  const mine = await findReport(analyst, (r) => r.closedAt === null);
  const blocked = await call('POST', `${REPORTS}/${id(mine.n)}/access-blocks`, {
    sid: gestora,
    body: { userId: analystId, reason: 'Citada no relato SIMULADA XQZ' },
  });
  assert.equal(blocked.status, 201);
  assert.equal(blocked.body.assignedTo, null);
  assert.equal((await detail(mine.n, analyst)).status, 404);
  const inbox = await call('GET', `${REPORTS}?limit=100`, { sid: analyst });
  assert.ok(!inbox.body.items.some((r) => r.id === id(mine.n)));
  const again = await call('POST', `${REPORTS}/${id(mine.n)}/access-blocks`, {
    sid: gestora,
    body: { userId: analystId, reason: 'De novo SIMULADA' },
  });
  assert.equal(again.body.code, 'ALREADY_BLOCKED');
  const target = await call('POST', `${REPORTS}/${id(mine.n)}/access-blocks`, {
    sid: gestora,
    body: { userId: id(999), reason: 'SIMULADA' },
  });
  assert.equal(target.body.code, 'BLOCK_TARGET_INVALID');

  const list = await call('GET', `${REPORTS}/${id(mine.n)}/access-blocks`, { sid: gestora });
  assert.equal(list.body.items[0].reason, 'Citada no relato SIMULADA XQZ');
  assert.equal(list.body.items[0].self, false);
  const history = (await call('GET', `${REPORTS}/${id(mine.n)}/history`, { sid: gestora })).body;
  assert.deepEqual(
    history.items.slice(-2).map((e) => e.type),
    ['UNASSIGNED', 'ACCESS_BLOCKED'],
  );
  assert.ok(!JSON.stringify(history).includes('XQZ'), 'linha do tempo sem o motivo');

  const unblocked = await call('DELETE', `${REPORTS}/${id(mine.n)}/access-blocks/${analystId}`, {
    sid: gestora,
  });
  assert.equal(unblocked.status, 200);
  const notBlocked = await call('DELETE', `${REPORTS}/${id(mine.n)}/access-blocks/${analystId}`, {
    sid: gestora,
  });
  assert.equal(notBlocked.body.code, 'NOT_BLOCKED');

  const self = await call('POST', `${REPORTS}/${id(10)}/access-blocks/me`, {
    sid: gestora,
    body: {},
  });
  assert.equal(self.status, 204);
  assert.equal((await detail(10, gestora)).status, 404);

  const gestoraId = (await me(gestora)).id;
  const selfBlock = await call('POST', `${REPORTS}/${id(11)}/access-blocks`, {
    sid: gestora,
    body: { userId: gestoraId, reason: 'Eu mesma SIMULADA' },
  });
  assert.equal(selfBlock.status, 204);
  assert.ok(!logs.some((l) => l.includes('XQZ')));
});

test('notas: escrita, leitura do DPO, cursor e validação; cenário many', async () => {
  const gestora = await sidFor(ACCOUNTS.gestora);
  const created = await call('POST', `${REPORTS}/${id(10)}/notes`, {
    sid: gestora,
    body: { body: 'Nota SIMULADA XQZ' },
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.author.name, 'Gestora SIMULADA');
  const dpo = await sidFor(ACCOUNTS.dpo);
  const page = await call('GET', `${REPORTS}/${id(10)}/notes`, { sid: dpo });
  assert.equal(page.body.items.at(-1).body, 'Nota SIMULADA XQZ');
  assert.equal(
    (await call('POST', `${REPORTS}/${id(10)}/notes`, { sid: gestora, body: { body: ' ' } }))
      .status,
    400,
  );
  assert.equal(
    (
      await call('POST', `${REPORTS}/${id(10)}/notes`, {
        sid: gestora,
        body: { body: 'x'.repeat(5001) },
      })
    ).status,
    400,
  );
  assert.equal(
    (await call('GET', `${REPORTS}/${id(10)}/notes?after=qualquer`, { sid: gestora })).status,
    400,
  );

  await scenario({ notes: 'many' });
  const seen = new Set();
  let cursor = null;
  do {
    const p = await call(
      'GET',
      `${REPORTS}/${id(1)}/notes?limit=50${cursor ? `&after=${cursor}` : ''}`,
      { sid: gestora },
    );
    assert.equal(p.status, 200);
    for (const note of p.body.items) {
      assert.ok(!seen.has(note.id));
      seen.add(note.id);
    }
    cursor = p.body.nextCursor;
  } while (cursor);
  assert.equal(seen.size, 120);
  assert.ok(!logs.some((l) => l.includes('XQZ')));
});

test('expurgada: 410 nas rotas que decifram', async () => {
  const gestora = await sidFor(ACCOUNTS.gestora);
  for (const path of ['history', 'notes', 'access-blocks']) {
    const res = await call('GET', `${REPORTS}/${id(9)}/${path}`, { sid: gestora });
    assert.equal(res.status, 410, path);
    assert.equal(res.body.code, 'REPORT_SHREDDED');
  }
});

test('cenários caseWrite: changed responde 409 uma vez; unavailable responde 503', async () => {
  const gestora = await sidFor(ACCOUNTS.gestora);
  await scenario({ caseWrite: 'changed' });
  const changed = await transition(10, gestora, { to: 'IN_TRIAGE', from: 'RECEIVED' });
  assert.equal(changed.status, 409);
  assert.equal(changed.body.code, 'REPORT_CHANGED');
  assert.equal((await detail(10, gestora)).body.status, 'IN_TRIAGE');
  await scenario({ caseWrite: 'unavailable' });
  const down = await call('PUT', `${REPORTS}/${id(10)}/priority`, {
    sid: gestora,
    body: { priority: 'LOW' },
  });
  assert.equal(down.status, 503);
  assert.equal(down.body.code, undefined);
  const ok = await call('PUT', `${REPORTS}/${id(10)}/priority`, {
    sid: gestora,
    body: { priority: 'LOW' },
  });
  assert.equal(ok.status, 200);
});
