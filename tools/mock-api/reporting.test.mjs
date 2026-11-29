// Indicadores simulados (feature 017, contracts/mock-reporting-api.md). Uso: npm run test:scripts
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { ACCOUNTS, DEFAULT_PASSWORD, VALID_TOTP } from './auth.mjs';
import { todayInSaoPaulo } from './reporting.mjs';
import { createMockApi } from './server.mjs';

const A = '/api/admin/v1';
const R = `${A}/reporting`;

let server;
let base;
before(async () => {
  server = createMockApi();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((r) => server.close(r)));
beforeEach(async () => {
  await fetch(`${base}/__mock/reset`, { method: 'POST' });
});

const sidOf = (res) => /sid=([^;]*)/.exec(res.headers.get('set-cookie') ?? '')?.[1] ?? null;
async function sidFor(email) {
  const post = (path, body, sid) =>
    fetch(`${base}${A}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(sid ? { Cookie: `sid=${sid}` } : {}) },
      body: JSON.stringify(body),
    });
  const first = await post('/auth/sign-in', { email, password: DEFAULT_PASSWORD });
  return sidOf(await post('/auth/mfa/challenge', { code: VALID_TOTP }, sidOf(first)));
}
const get = (path, sid) =>
  fetch(`${base}${path}`, { headers: sid ? { Cookie: `sid=${sid}` } : {} });
const scenario = (body) =>
  fetch(`${base}/__mock/scenario`, { method: 'POST', body: JSON.stringify(body) });

test('sem sessão 401; sem dashboard.read 403 ACCESS_DENIED; Gestora, DPO e Auditora entram', async () => {
  assert.equal((await get(`${R}/summary`)).status, 401);
  for (const email of [ACCOUNTS.analistaComDenuncias, ACCOUNTS.admin]) {
    const res = await get(`${R}/summary`, await sidFor(email));
    assert.equal(res.status, 403);
    assert.equal((await res.json()).code, 'ACCESS_DENIED');
  }
  for (const email of [ACCOUNTS.gestora, ACCOUNTS.dpo, ACCOUNTS.auditora]) {
    const res = await get(`${R}/summary`, await sidFor(email));
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
  }
});

test('resumo: período padrão de 30 dias em São Paulo e o período pedido', async () => {
  const sid = await sidFor(ACCOUNTS.gestora);
  const def = await (await get(`${R}/summary`, sid)).json();
  assert.equal(def.period.to, todayInSaoPaulo());
  assert.equal(def.period.timeZone, 'America/Sao_Paulo');
  const asked = await (await get(`${R}/summary?from=2026-01-01&to=2026-01-31`, sid)).json();
  assert.deepEqual([asked.period.from, asked.period.to], ['2026-01-01', '2026-01-31']);
  assert.ok(asked.byCategory.some((c) => c.count === '<3'));
  assert.ok(asked.byStatus.some((c) => c.count === 0));
  assert.ok(asked.byCategory.every((c) => c.category.name.includes('SIMULADA')));
});

test('validação do período e de months, sem ecoar o valor', async () => {
  const sid = await sidFor(ACCOUNTS.gestora);
  for (const q of [
    'from=2026-01-01',
    'from=2026-02-30&to=2026-03-01',
    'from=2026-02-01&to=2026-01-01',
    'from=2025-01-01&to=2026-01-02',
    'from=2026-01-01&to=2026-01-02&x=XQZ',
  ]) {
    const res = await get(`${R}/summary?${q}`, sid);
    assert.equal(res.status, 400, q);
    assert.ok(!(await res.text()).includes('XQZ'));
  }
  assert.equal((await get(`${R}/summary?from=2024-01-01&to=2024-12-31`, sid)).status, 200);
  for (const m of ['0', '25', 'x', '1.5'])
    assert.equal((await get(`${R}/monthly?months=${m}`, sid)).status, 400, m);
  assert.equal((await get(`${R}/export.csv?from=2026-01-01`, sid)).status, 400);
});

test('série: 12 meses por padrão, do mais antigo ao atual, e months', async () => {
  const sid = await sidFor(ACCOUNTS.dpo);
  const body = await (await get(`${R}/monthly`, sid)).json();
  assert.equal(body.items.length, 12);
  assert.equal(body.items.at(-1).month, todayInSaoPaulo().slice(0, 7));
  const months = body.items.map((i) => i.month);
  assert.deepEqual([...months].sort(), months);
  assert.equal((await (await get(`${R}/monthly?months=3`, sid)).json()).items.length, 3);
});

test('cenários: vazio, suprimido e erro', async () => {
  const sid = await sidFor(ACCOUNTS.gestora);
  await scenario({ reporting: 'empty', monthly: 'suppressed' });
  const empty = await (await get(`${R}/summary`, sid)).json();
  assert.equal(empty.total, 0);
  assert.equal(empty.timeToTriage.medianSeconds, null);
  const monthly = await (await get(`${R}/monthly`, sid)).json();
  assert.ok(monthly.items.some((i) => i.received === '<3'));
  await scenario({ reporting: 'suppressed' });
  const low = await (await get(`${R}/summary`, sid)).json();
  assert.ok(low.byStatus.every((s) => s.count === '<3'));
  await scenario({ reporting: 'error', monthly: 'error', reportingExport: 'error' });
  for (const path of ['summary', 'monthly', 'export.csv'])
    assert.equal((await get(`${R}/${path}`, sid)).status, 500, path);
});

test('CSV: BOM, cabeçalho, CRLF, nome do anexo e no-store; chamadas nas estatísticas', async () => {
  const sid = await sidFor(ACCOUNTS.auditora);
  const res = await get(`${R}/export.csv?from=2026-01-01&to=2026-01-03`, sid);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/csv; charset=utf-8');
  assert.equal(
    res.headers.get('content-disposition'),
    'attachment; filename="indicadores-2026-01-01-a-2026-01-03.csv"',
  );
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const bytes = new Uint8Array(await res.arrayBuffer());
  assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf]);
  const text = new TextDecoder().decode(bytes.slice(3));
  assert.ok(text.startsWith('date,metric,group,count\r\n2026-01-01,received,total,'));
  assert.ok(text.includes('2026-01-03,closed,total,0\r\n'));
  const stats = await (await fetch(`${base}/__mock/stats`)).json();
  assert.deepEqual(stats.reportingCalls, [
    { route: 'export', params: { from: '2026-01-01', to: '2026-01-03' } },
  ]);
});
