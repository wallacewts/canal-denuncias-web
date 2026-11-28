// Contrato do acompanhamento simulado × openapi/public.json (T038 da feature 003; PUB-01 a PUB-04 da API, feature 010).
// Abertura do acesso, andamento e encerramento precisam caber nos schemas do contrato, com os mesmos status e códigos
// de erro; o simulador aceita e recusa os mesmos corpos que o schema. As mensagens (MSG-01 e MSG-02, feature 012) ficam
// em messages-contract.test.mjs. Uso: npm run test:scripts. Validador em schema.mjs.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { loadContract } from './schema.mjs';
import { createMockApi, RETRY_AFTER_SECONDS, TOKEN_SENTINEL } from './server.mjs';

const { contract, validate, operation, responseSchema } = loadContract('public.json');
const SESSIONS = '/api/public/v1/tracking/sessions';
const CURRENT = '/api/public/v1/tracking/sessions/current';
const REPORT = '/api/public/v1/me/report';
const requestSchema = operation(SESSIONS, 'post').requestBody.content['application/json'].schema;

const PROTOCOL = 'DV-SIMUL-ADO00';
const KEY = 'SIMULADA-K7Q2-M9XR-4TPA-W3ZN';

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

const scenario = (body) =>
  fetch(`${base}/__mock/scenario`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
const open = (body = { protocol: PROTOCOL, accessKey: KEY }) =>
  fetch(`${base}${SESSIONS}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
const bearer = (token) => ({ Authorization: `Bearer ${token}` });
const tokenOf = async () => (await (await open()).json()).token;

/** Os códigos de erro de cada resposta ficam na descrição dela no contrato ("códigos: X"). */
const codesOf = (path, method, status) =>
  operation(path, method).responses[status].description.match(/[A-Z][A-Z0-9_]{2,}/g) ?? [];

test('as rotas do acompanhamento e o esquema Bearer existem no contrato (controle do próprio teste)', () => {
  assert.deepEqual(Object.keys(operation(SESSIONS, 'post').responses).sort(), [
    '200',
    '400',
    '401',
    '429',
    '503',
  ]);
  assert.deepEqual(operation(REPORT, 'get').security, [{ reporter: [] }]);
  assert.deepEqual(operation(CURRENT, 'delete').security, [{ reporter: [] }]);
  assert.equal(contract.components.securitySchemes.reporter.scheme, 'bearer');
  assert.notDeepEqual(
    validate(
      { token: 'SIMULADA.sessao.1', expiresAt: '2026-11-28T12:15:00.000Z' },
      responseSchema(SESSIONS, 'post', '200'),
    ),
    [],
  );
});

test('200 da abertura: credencial opaca no padrão do contrato (com a sentinela) e expiração ISO em UTC', async () => {
  const res = await open();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const body = await res.json();
  assert.deepEqual(validate(body, responseSchema(SESSIONS, 'post', '200')), []);
  assert.ok(body.token.startsWith(TOKEN_SENTINEL));
});

test('erros da abertura (400, 401, 429, 503) cabem no ApiError, com os códigos do contrato', async () => {
  const invalid = await open({ protocol: '', accessKey: KEY, extra: 'XQZ' });
  assert.equal(invalid.status, 400);
  const invalidBody = await invalid.json();
  assert.deepEqual(validate(invalidBody, responseSchema(SESSIONS, 'post', '400')), []);
  assert.ok(Array.isArray(invalidBody.message));
  assert.ok(!JSON.stringify(invalidBody).includes('XQZ'));

  const denied = await open({ protocol: PROTOCOL, accessKey: 'XQZ' });
  assert.equal(denied.status, 401);
  const deniedBody = await denied.json();
  assert.deepEqual(validate(deniedBody, responseSchema(SESSIONS, 'post', '401')), []);
  assert.deepEqual(codesOf(SESSIONS, 'post', '401'), [deniedBody.code]);

  await scenario({ access: 'rate-limited' });
  const limited = await open();
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), String(RETRY_AFTER_SECONDS));
  const limitedBody = await limited.json();
  assert.deepEqual(validate(limitedBody, responseSchema(SESSIONS, 'post', '429')), []);
  assert.deepEqual(codesOf(SESSIONS, 'post', '429'), [limitedBody.code]);

  await scenario({ access: 'unavailable' });
  const down = await open();
  assert.equal(down.status, 503);
  const downBody = await down.json();
  assert.deepEqual(validate(downBody, responseSchema(SESSIONS, 'post', '503')), []);
  assert.equal('code' in downBody, false);
});

test('andamento simulado de cada cenário cabe no schema 200 do contrato', async () => {
  const token = await tokenOf();
  for (const report of [
    'received',
    'in-review',
    'awaiting',
    'awaiting-overdue',
    'concluded-substantiated',
    'concluded-partial',
    'concluded-unsubstantiated',
    'closed',
  ]) {
    await scenario({ report });
    const res = await fetch(`${base}${REPORT}`, { headers: bearer(token) });
    assert.equal(res.status, 200, report);
    assert.deepEqual(validate(await res.json(), responseSchema(REPORT, 'get', '200')), [], report);
  }
});

test('401 e 503 da guarda do denunciante cabem no contrato (REPORTER_UNAUTHORIZED; 503 sem code)', async () => {
  const unauthorized = await fetch(`${base}${REPORT}`, { headers: bearer('x'.repeat(43)) });
  assert.equal(unauthorized.status, 401);
  const body = await unauthorized.json();
  assert.deepEqual(validate(body, responseSchema(REPORT, 'get', '401')), []);
  assert.ok(codesOf(REPORT, 'get', '401').includes(body.code));

  const token = await tokenOf();
  await scenario({ me: 'unavailable' });
  const down = await fetch(`${base}${REPORT}`, { headers: bearer(token) });
  assert.equal(down.status, 503);
  const downBody = await down.json();
  assert.deepEqual(validate(downBody, responseSchema(REPORT, 'get', '503')), []);
  assert.equal('code' in downBody, false);
});

test('encerramento: 204 sem corpo e, depois, 401 do contrato para a mesma credencial', async () => {
  const token = await tokenOf();
  const closed = await fetch(`${base}${CURRENT}`, { method: 'DELETE', headers: bearer(token) });
  assert.equal(closed.status, 204);
  assert.equal(await closed.text(), '');
  const again = await fetch(`${base}${CURRENT}`, { method: 'DELETE', headers: bearer(token) });
  assert.equal(again.status, 401);
  assert.deepEqual(validate(await again.json(), responseSchema(CURRENT, 'delete', '401')), []);
  const report = await fetch(`${base}${REPORT}`, { headers: bearer(token) });
  assert.equal(report.status, 401);
});

// Corpos da abertura: o simulador recusa com 400 exatamente o que o schema recusa. "Só espaços" é recusado pela API e
// pelo simulador, mas o schema não consegue expressar a regra, por isso fica fora da lista.
const bodies = [
  ['protocolo e chave simulados', { protocol: PROTOCOL, accessKey: KEY }],
  ['protocolo com 40 caracteres', { protocol: 'D'.repeat(40), accessKey: KEY }],
  ['chave com 80 caracteres', { protocol: PROTOCOL, accessKey: 'K'.repeat(80) }],
  ['protocolo vazio', { protocol: '', accessKey: KEY }],
  ['protocolo com 41 caracteres', { protocol: 'D'.repeat(41), accessKey: KEY }],
  ['chave com 81 caracteres', { protocol: PROTOCOL, accessKey: 'K'.repeat(81) }],
  ['chave ausente', { protocol: PROTOCOL }],
  ['protocolo numérico', { protocol: 123, accessKey: KEY }],
  ['campo a mais', { protocol: PROTOCOL, accessKey: KEY, reportId: 'x' }],
];

for (const [name, body] of bodies) {
  test(`abertura "${name}": simulador e schema concordam`, async () => {
    const schemaAccepts = validate(body, requestSchema).length === 0;
    const res = await open(body);
    if (schemaAccepts) assert.notEqual(res.status, 400);
    else assert.equal(res.status, 400);
  });
}
