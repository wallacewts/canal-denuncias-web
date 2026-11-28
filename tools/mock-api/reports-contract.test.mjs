// Contrato das denúncias simuladas × openapi/admin.json (feature 007, research R10): as respostas da caixa e do
// detalhe precisam caber nos schemas do contrato da API. Uso: npm run test:scripts
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { ACCOUNTS, DEFAULT_PASSWORD, VALID_TOTP } from './auth.mjs';
import { loadContract } from './schema.mjs';
import { createMockApi } from './server.mjs';

const { validate, responseSchema } = loadContract('admin.json');
const LIST = '/api/admin/v1/reports';
const DETAIL = '/api/admin/v1/reports/{id}';

/** Protocolos simulados são sentinelas (`DV-SIMUL`), fora do alfabeto do padrão da API: só o padrão deles é dispensado. */
const listSkip = (items) => new Set(items.map((_, i) => `$.items[${i}].protocol`));
const DETAIL_SKIP = new Set(['$.protocol']);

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
    fetch(`${base}/api/admin/v1${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(sid ? { Cookie: `sid=${sid}` } : {}) },
      body: JSON.stringify(body),
    });
  const first = await post('/auth/sign-in', { email, password: DEFAULT_PASSWORD });
  return sidOf(await post('/auth/mfa/challenge', { code: VALID_TOTP }, sidOf(first)));
}
const get = async (path, sid) => {
  const res = await fetch(`${base}${path}`, { headers: { Cookie: `sid=${sid}` } });
  return { status: res.status, body: await res.json() };
};

test('o validador recusa protocolo fora do padrão quando não dispensado (controle do teste)', () => {
  assert.notDeepEqual(
    validate(
      { items: [{ protocol: 'DV-SIMUL-00001' }], nextCursor: null },
      responseSchema(LIST, 'get', '200'),
    ),
    [],
  );
});

test('todas as páginas da caixa cabem no schema 200', async () => {
  const sid = await sidFor(ACCOUNTS.gestora);
  let cursor = null;
  do {
    const page = await get(`${LIST}?limit=25${cursor ? `&after=${cursor}` : ''}`, sid);
    assert.equal(page.status, 200);
    assert.deepEqual(
      validate(page.body, responseSchema(LIST, 'get', '200'), '$', listSkip(page.body.items)),
      [],
    );
    cursor = page.body.nextCursor;
  } while (cursor);
});

test('todos os detalhes cabem no schema 200 ou no 410', async () => {
  const sid = await sidFor(ACCOUNTS.gestora);
  const { body } = await get(`${LIST}?limit=100`, sid);
  for (const item of body.items) {
    const detail = await get(`/api/admin/v1/reports/${item.id}`, sid);
    if (detail.status === 410) {
      assert.deepEqual(validate(detail.body, responseSchema(DETAIL, 'get', '410')), []);
      continue;
    }
    assert.equal(detail.status, 200);
    assert.deepEqual(
      validate(detail.body, responseSchema(DETAIL, 'get', '200'), '$', DETAIL_SKIP),
      [],
    );
  }
});

test('erros da caixa e do detalhe (400, 403, 404) cabem no ApiError', async () => {
  const gestora = await sidFor(ACCOUNTS.gestora);
  const bad = await get(`${LIST}?status=X`, gestora);
  assert.deepEqual(validate(bad.body, responseSchema(LIST, 'get', '400')), []);
  const denied = await get(LIST, await sidFor(ACCOUNTS.admin));
  assert.deepEqual(validate(denied.body, responseSchema(LIST, 'get', '403')), []);
  const missing = await get('/api/admin/v1/reports/0193a7b0-0000-7000-8000-00000000ffff', gestora);
  assert.equal(missing.status, 404);
  assert.deepEqual(validate(missing.body, responseSchema(DETAIL, 'get', '404')), []);
});
