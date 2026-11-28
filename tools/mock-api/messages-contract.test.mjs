// Contrato das mensagens simuladas × openapi/public.json (T045 da feature 003; MSG-01 e MSG-02 da API, feature 012).
// Leitura e envio precisam caber nos schemas do contrato (id opaco de 22 caracteres, autor em código, só a data), com os
// mesmos status e códigos de erro (409 REPORT_CLOSED e MESSAGE_LIMIT_REACHED, 429 TOO_MANY_MESSAGES com Retry-After,
// 401 REPORTER_UNAUTHORIZED, 503 sem code); o simulador aceita e recusa os mesmos corpos que o schema. Uso:
// npm run test:scripts. Validador em schema.mjs.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { loadContract } from './schema.mjs';
import { createMockApi, MESSAGE_RETRY_AFTER_SECONDS } from './server.mjs';

const { validate, operation, responseSchema } = loadContract('public.json');
const MESSAGES = '/api/public/v1/me/messages';
const requestSchema = operation(MESSAGES, 'post').requestBody.content['application/json'].schema;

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
const tokenOf = async () =>
  (
    await (
      await fetch(`${base}/api/public/v1/tracking/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          protocol: 'DV-SIMUL-ADO00',
          accessKey: 'SIMULADA-K7Q2-M9XR-4TPA-W3ZN',
        }),
      })
    ).json()
  ).token;
const list = (token) =>
  fetch(`${base}${MESSAGES}`, { headers: { Authorization: `Bearer ${token}` } });
const send = (token, body) =>
  fetch(`${base}${MESSAGES}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });

/** Os códigos de erro de cada resposta ficam na descrição dela no contrato ("códigos: X, Y"). */
const codesOf = (method, status) =>
  operation(MESSAGES, method).responses[status].description.match(/[A-Z][A-Z0-9_]{2,}/g) ?? [];

test('as rotas das mensagens existem no contrato com o Bearer do denunciante (controle do próprio teste)', () => {
  assert.deepEqual(Object.keys(operation(MESSAGES, 'get').responses).sort(), ['200', '401', '503']);
  assert.deepEqual(Object.keys(operation(MESSAGES, 'post').responses).sort(), [
    '201',
    '400',
    '401',
    '409',
    '429',
    '503',
  ]);
  assert.deepEqual(operation(MESSAGES, 'get').security, [{ reporter: [] }]);
  assert.deepEqual(operation(MESSAGES, 'post').security, [{ reporter: [] }]);
  assert.deepEqual(codesOf('post', '409'), ['REPORT_CLOSED', 'MESSAGE_LIMIT_REACHED']);
  assert.deepEqual(codesOf('post', '429'), ['TOO_MANY_MESSAGES']);
  // O id interno (UUID) e o id antigo do simulador ficam fora do contrato.
  const item = { author: 'TEAM', body: 'x', sentOn: '2026-11-20' };
  const schema = responseSchema(MESSAGES, 'post', '201');
  assert.notDeepEqual(
    validate({ ...item, id: '0193a7b0-0000-7000-8000-000000000001' }, schema),
    [],
  );
  assert.notDeepEqual(validate({ ...item, id: 'SIMULADA-MSG-BASE-1' }, schema), []);
  assert.notDeepEqual(
    validate({ ...item, id: 'SIMULADA_MSG_000000001', sentOn: '2026-11-20T09:15:00Z' }, schema),
    [],
  );
});

test('leitura: conversa simulada de cada cenário cabe no schema 200, com ids estáveis', async () => {
  const token = await tokenOf();
  for (const messages of ['some', 'empty']) {
    await scenario({ messages });
    const res = await list(token);
    assert.equal(res.status, 200, messages);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.deepEqual(
      validate(await res.json(), responseSchema(MESSAGES, 'get', '200')),
      [],
      messages,
    );
  }
  await scenario({ messages: 'some' });
  await fetch(`${base}/__mock/new-team-message`, { method: 'POST' });
  const first = await (await list(token)).json();
  assert.deepEqual(validate(first, responseSchema(MESSAGES, 'get', '200')), []);
  const second = await (await list(token)).json();
  assert.deepEqual(
    second.items.map((m) => m.id),
    first.items.map((m) => m.id),
  );
});

test('envio: 201 no schema do contrato (autor REPORTER, só a data) e a mensagem entra na leitura', async () => {
  const token = await tokenOf();
  const res = await send(token, { body: 'Mensagem do denunciante' });
  assert.equal(res.status, 201);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const created = await res.json();
  assert.deepEqual(validate(created, responseSchema(MESSAGES, 'post', '201')), []);
  assert.equal(created.author, 'REPORTER');
  const items = (await (await list(token)).json()).items;
  assert.deepEqual(items.at(-1), created);
});

test('erros do envio (400, 409, 429, 503) cabem no ApiError, com os códigos do contrato e sem eco', async () => {
  const token = await tokenOf();
  const invalid = await send(token, { body: '   ', extra: 'XQZ' });
  assert.equal(invalid.status, 400);
  const invalidBody = await invalid.json();
  assert.deepEqual(validate(invalidBody, responseSchema(MESSAGES, 'post', '400')), []);
  assert.ok(!JSON.stringify(invalidBody).includes('XQZ'));

  await scenario({ send: 'limit' });
  const limit = await send(token, { body: 'oi' });
  assert.equal(limit.status, 409);
  const limitBody = await limit.json();
  assert.deepEqual(validate(limitBody, responseSchema(MESSAGES, 'post', '409')), []);
  assert.equal(limitBody.code, 'MESSAGE_LIMIT_REACHED');

  await scenario({ send: 'rate-limited' });
  const limited = await send(token, { body: 'oi' });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), String(MESSAGE_RETRY_AFTER_SECONDS));
  const limitedBody = await limited.json();
  assert.deepEqual(validate(limitedBody, responseSchema(MESSAGES, 'post', '429')), []);
  assert.deepEqual(codesOf('post', '429'), [limitedBody.code]);

  await scenario({ send: 'unavailable' });
  const down = await send(token, { body: 'oi' });
  assert.equal(down.status, 503);
  const downBody = await down.json();
  assert.deepEqual(validate(downBody, responseSchema(MESSAGES, 'post', '503')), []);
  assert.equal('code' in downBody, false);

  await scenario({ send: 'closed' });
  const closed = await send(token, { body: 'oi' });
  assert.equal(closed.status, 409);
  const closedBody = await closed.json();
  assert.deepEqual(validate(closedBody, responseSchema(MESSAGES, 'post', '409')), []);
  assert.equal(closedBody.code, 'REPORT_CLOSED');
  assert.ok(codesOf('post', '409').includes(closedBody.code));

  const stats = await (await fetch(`${base}/__mock/stats`)).json();
  assert.equal(stats.messages, 5);
  assert.equal((await (await list(token)).json()).items.length, 3); // nada gravado nas recusas
});

test('401 e 503 da leitura cabem no contrato (REPORTER_UNAUTHORIZED; 503 sem code)', async () => {
  const unauthorized = await list('x'.repeat(43));
  assert.equal(unauthorized.status, 401);
  const body = await unauthorized.json();
  assert.deepEqual(validate(body, responseSchema(MESSAGES, 'get', '401')), []);
  assert.deepEqual(codesOf('get', '401'), [body.code]);
  assert.equal((await send('x'.repeat(43), { body: 'oi' })).status, 401);

  const token = await tokenOf();
  await scenario({ messages: 'unavailable' });
  const down = await list(token);
  assert.equal(down.status, 503);
  const downBody = await down.json();
  assert.deepEqual(validate(downBody, responseSchema(MESSAGES, 'get', '503')), []);
  assert.equal('code' in downBody, false);
});

// Corpos do envio: o simulador recusa com 400 exatamente o que o schema recusa. "Só espaços" é recusado pela API e pelo
// simulador, mas o schema não consegue expressar a regra (fica no teste acima). O limite de 5.000 é em pontos de código
// na API; o schema (e o simulador) também aceitam 5.000 emojis, que o portal conta como 10.000 unidades UTF-16.
const bodies = [
  ['1 caractere', { body: 'x' }],
  ['5.000 caracteres', { body: 'x'.repeat(5_000) }],
  ['vazio', { body: '' }],
  ['5.001 caracteres', { body: 'x'.repeat(5_001) }],
  ['ausente', {}],
  ['numérico', { body: 1 }],
  ['campo a mais', { body: 'oi', reportId: 'x' }],
];

for (const [name, body] of bodies) {
  test(`envio "${name}": simulador e schema concordam`, async () => {
    const token = await tokenOf();
    const schemaAccepts = validate(body, requestSchema).length === 0;
    const res = await send(token, body);
    if (schemaAccepts) assert.notEqual(res.status, 400, name);
    else assert.equal(res.status, 400, name);
  });
}
