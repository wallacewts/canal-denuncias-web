// Contrato dos anexos do denunciante simulados × openapi/public.json (feature 014 do front; ATT-02 da API, feature 013).
// Respostas e códigos de erro precisam caber no contrato. Uso: npm run test:scripts. Validador em schema.mjs.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { loadContract } from './schema.mjs';
import { EICAR } from './reporter-attachments.mjs';
import { createMockApi } from './server.mjs';

const { validate, operation, responseSchema } = loadContract('public.json');
const ATTACHMENTS = '/api/public/v1/me/attachments';
const CONTENT = '/api/public/v1/me/attachments/{attachmentId}/content';
const codesOf = (path, method, status) =>
  operation(path, method).responses[status].description.match(/[A-Z][A-Z0-9_]{2,}/g) ?? [];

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

const auth = async () => {
  const response = await fetch(`${base}/api/public/v1/tracking/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ protocol: 'DV-SIMUL-ADO00', accessKey: 'SIMULADA-K7Q2-M9XR-4TPA-W3ZN' }),
  });
  return { Authorization: `Bearer ${(await response.json()).token}` };
};
const upload = (headers, bytes) => {
  const form = new FormData();
  form.append('file', new Blob([bytes]), 'a.bin');
  return fetch(`${base}${ATTACHMENTS}`, { method: 'POST', headers, body: form });
};

test('as rotas e os status existem no contrato (controle do próprio teste)', () => {
  assert.deepEqual(Object.keys(operation(ATTACHMENTS, 'post').responses).sort(), [
    '201',
    '400',
    '401',
    '409',
    '413',
    '415',
    '422',
    '429',
    '503',
  ]);
  assert.deepEqual(operation(ATTACHMENTS, 'post').security, [{ reporter: [] }]);
  assert.ok(operation(ATTACHMENTS, 'post').requestBody.content['multipart/form-data']);
  assert.ok(operation(CONTENT, 'get').responses['200'].content['application/octet-stream']);
});

test('201 e lista no formato do contrato', async () => {
  const headers = await auth();
  const created = await upload(headers, Buffer.from('%PDF-1.4'));
  assert.equal(created.status, 201);
  assert.deepEqual(validate(await created.json(), responseSchema(ATTACHMENTS, 'post', '201')), []);
  const list = await fetch(`${base}${ATTACHMENTS}`, { headers });
  assert.deepEqual(validate(await list.json(), responseSchema(ATTACHMENTS, 'get', '200')), []);
});

test('códigos das recusas estão entre os do contrato', async () => {
  const headers = await auth();
  const check = async (response, status) => {
    assert.equal(response.status, status);
    const body = await response.json();
    assert.deepEqual(validate(body, responseSchema(ATTACHMENTS, 'post', String(status))), []);
    if (body.code)
      assert.ok(codesOf(ATTACHMENTS, 'post', String(status)).includes(body.code), body.code);
  };
  await check(await upload(headers, Buffer.alloc(0)), 400);
  await check(await upload(headers, Buffer.from([0x4d, 0x5a, 0x00])), 415);
  await check(await upload(headers, Buffer.from(EICAR)), 422);
  await check(await upload(headers, Buffer.alloc(10 * 1024 * 1024 + 1, 0x41)), 413);
  await check(await upload({}, Buffer.from('%PDF')), 401);
  for (const [scenario, status] of [
    ['busy', 503],
    ['antivirus-down', 503],
    ['rate-limited', 429],
  ]) {
    await fetch(`${base}/__mock/scenario`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ attachments: scenario }),
    });
    await check(await upload(headers, Buffer.from('%PDF')), status);
  }
  await fetch(`${base}/__mock/scenario`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ attachments: 'ok' }),
  });
  for (let i = 0; i < 5; i++) await upload(headers, Buffer.from('%PDF'));
  await check(await upload(headers, Buffer.from('%PDF')), 409);
});
