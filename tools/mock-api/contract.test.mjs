// Contrato do simulador × openapi/public.json (T049 da feature 002). As respostas do envio e das categorias simuladas
// precisam caber nos schemas do contrato da API, e o simulador precisa aceitar e recusar os mesmos corpos que o schema.
// Uso: node --test tools/mock-api/ (npm run test:scripts). Validador em schema.mjs.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { loadContract } from './schema.mjs';
import { createMockApi } from './server.mjs';

const { validate, operation, responseSchema } = loadContract('public.json');
const REPORTS = '/api/public/v1/reports';
const CATEGORIES = '/api/public/v1/categories';
const requestSchema = operation(REPORTS, 'post').requestBody.content['application/json'].schema;
const apiErrorSchema = { $ref: '#/components/schemas/ApiError' };

/**
 * Protocolo e chave do simulador são sentinelas (`DV-SIMUL`, `SIMULADA`) que o check:build procura no build: de
 * propósito, fogem do alfabeto Crockford do padrão da API (I, L, O e U). Só o padrão deles deixa de ser conferido.
 */
const SENTINELS = new Set(['$.protocol', '$.accessKey']);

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

const submit = (body) =>
  fetch(`${base}${REPORTS}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const VALID = {
  reporterType: 'EMPLOYEE',
  categoryCode: 'SIMULADA_VAZAMENTO',
  description: 'x'.repeat(100),
};

const FULL = {
  ...VALID,
  description: 'x'.repeat(10_000),
  occurredOn: '2026-10',
  location: 'y'.repeat(2_000),
  affectedSystems: 'ERP',
  dataTypes: ['PERSONAL', 'FINANCIAL', 'CREDENTIALS', 'OTHER'],
  involved: Array.from({ length: 20 }, () => ({ name: 'n'.repeat(200), role: 'r'.repeat(200) })),
  howKnown: 'vi',
  evidenceNotes: 'log',
};

test('o validador do teste recusa o que foge do schema (controle do próprio teste)', () => {
  assert.deepEqual(validate(VALID, requestSchema), []);
  assert.notDeepEqual(validate({ ...VALID, extra: 1 }, requestSchema), []);
  assert.notDeepEqual(
    validate({ ...VALID, involved: [{ name: 'n'.repeat(201) }] }, requestSchema),
    [],
  );
  assert.notDeepEqual(
    validate(
      { protocol: 'DV-SIMUL-ADO00', accessKey: 'K', receivedOn: '2026-11-28' },
      responseSchema(REPORTS, 'post', '201'),
    ),
    [],
  );
});

test('categorias simuladas cabem no schema da resposta 200', async () => {
  const body = await (await fetch(`${base}${CATEGORIES}`)).json();
  assert.ok(body.length > 0);
  assert.deepEqual(validate(body, responseSchema(CATEGORIES, 'get', '200')), []);
});

test('comprovante simulado cabe no schema da resposta 201 (padrão só fora das sentinelas)', async () => {
  for (const request of [VALID, FULL]) {
    const res = await submit(request);
    assert.equal(res.status, 201);
    assert.deepEqual(
      validate(await res.json(), responseSchema(REPORTS, 'post', '201'), '$', SENTINELS),
      [],
    );
  }
});

test('erros simulados do envio (400 e 409) cabem no ApiError do contrato', async () => {
  const invalid = await submit({ ...VALID, description: 'curta' });
  assert.equal(invalid.status, 400);
  assert.deepEqual(validate(await invalid.json(), responseSchema(REPORTS, 'post', '400')), []);
  await scenario({ submit: 'conflict' });
  const conflict = await submit(VALID);
  assert.equal(conflict.status, 409);
  const body = await conflict.json();
  assert.equal(body.code, 'PROTOCOL_UNAVAILABLE');
  assert.ok(operation(REPORTS, 'post').responses['409'].description.includes(body.code));
  assert.deepEqual(validate(body, responseSchema(REPORTS, 'post', '409')), []);
  await scenario({ submit: 'too-large' });
  const tooLarge = await submit(VALID);
  assert.equal(tooLarge.status, 413);
  assert.deepEqual(validate(await tooLarge.json(), apiErrorSchema), []);
});

// Corpos de envio: o simulador aceita exatamente os que o schema do contrato aceita (limites de REP-02 e PNEW-09).
const bodies = [
  ['mínimo', VALID],
  ['todos os campos nos limites', FULL],
  ['envolvido só com nome', { ...VALID, involved: [{ name: 'A' }] }],
  ['descrição com 99 caracteres', { ...VALID, description: 'x'.repeat(99) }],
  ['descrição com 10.001 caracteres', { ...VALID, description: 'x'.repeat(10_001) }],
  ['texto opcional com 2.001 caracteres', { ...VALID, howKnown: 'y'.repeat(2_001) }],
  ['21 envolvidos', { ...VALID, involved: Array.from({ length: 21 }, () => ({ name: 'A' })) }],
  ['nome de envolvido com 201 caracteres', { ...VALID, involved: [{ name: 'y'.repeat(201) }] }],
  ['função de envolvido com 201 caracteres', { ...VALID, involved: [{ role: 'y'.repeat(201) }] }],
  ['nome de envolvido vazio', { ...VALID, involved: [{ name: '' }] }],
  ['campo de envolvido desconhecido', { ...VALID, involved: [{ email: 'a@b.c' }] }],
  ['tipo de denunciante desconhecido', { ...VALID, reporterType: 'BOSS' }],
  ['tipo de dado desconhecido', { ...VALID, dataTypes: ['HEALTH'] }],
  ['identificação só com nome', { ...VALID, identity: { name: 'Fulano' } }],
  [
    'identificação completa',
    { ...VALID, identity: { name: 'Fulano', jobTitle: 'Analista', contact: 'f@exemplo.com.br' } },
  ],
  ['identificação sem nome', { ...VALID, identity: { contact: 'f@exemplo.com.br' } }],
  ['nome de identificação vazio', { ...VALID, identity: { name: '' } }],
  ['nome de identificação com 201 caracteres', { ...VALID, identity: { name: 'y'.repeat(201) } }],
  ['campo de identificação desconhecido', { ...VALID, identity: { name: 'A', cpf: '1' } }],
];

for (const [name, body] of bodies) {
  test(`envio "${name}": simulador e schema concordam`, async () => {
    const schemaAccepts = validate(body, requestSchema).length === 0;
    const res = await submit(body);
    assert.equal(res.status, schemaAccepts ? 201 : 400);
  });
}
