// Contrato das rotas da feature 015 no simulador × openapi/admin.json (anexos da equipe e revelação da identidade;
// contracts/mock-api.md). Uso: npm run test:scripts
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { ACCOUNTS, DEFAULT_PASSWORD, VALID_TOTP } from './auth.mjs';
import { loadContract } from './schema.mjs';
import { createMockApi } from './server.mjs';

const { validate, responseSchema } = loadContract('admin.json');
const P = {
  attachments: '/api/admin/v1/reports/{id}/attachments',
  content: '/api/admin/v1/reports/{id}/attachments/{attachmentId}/content',
  requests: '/api/admin/v1/reports/{id}/identity-reveal-requests',
  queue: '/api/admin/v1/identity-reveal-requests',
  approval: '/api/admin/v1/identity-reveal-requests/{id}/approval',
  rejection: '/api/admin/v1/identity-reveal-requests/{id}/rejection',
  identity: '/api/admin/v1/identity-reveal-requests/{id}/identity',
};
const id = (n) => `0193a7b0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const JUSTIFICATION = 'Justificativa de contrato com mais de cinquenta caracteres para o pedido.';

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
async function call(method, path, sid, { body, form } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(sid ? { Cookie: `sid=${sid}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
const fits = (res, template, method) =>
  assert.deepEqual(
    validate(res.body, responseSchema(template, method, String(res.status))),
    [],
    `${method} ${template} ${res.status}`,
  );
const pdf = (content = '%PDF-1.4\n%%EOF\n') => {
  const form = new FormData();
  form.set('file', new Blob([content]), 'contrato.pdf');
  return form;
};
const scenario = (body) =>
  fetch(`${base}/__mock/scenario`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

test('anexos: respostas e erros cabem nos schemas', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const dpo = await sidFor(ACCOUNTS.dpo);
  const other = await sidFor(ACCOUNTS.analista2);
  const at = (n) => P.attachments.replace('{id}', id(n));
  for (const n of [1, 2, 3, 4]) fits(await call('GET', at(n), g), P.attachments, 'get');
  fits(await call('GET', at(2), other), P.attachments, 'get');
  fits(await call('GET', at(9), g), P.attachments, 'get');
  fits(await call('GET', '/api/admin/v1/reports/x/attachments', g), P.attachments, 'get');
  const created = await call('POST', at(1), g, { form: pdf() });
  assert.equal(created.status, 201);
  fits(created, P.attachments, 'post');
  fits(await call('POST', at(1), dpo, { form: pdf() }), P.attachments, 'post');
  fits(await call('POST', at(6), g, { form: pdf() }), P.attachments, 'post');
  fits(await call('POST', at(1), g, { form: pdf('') }), P.attachments, 'post');
  for (const forced of [
    'infected',
    'type',
    'too-large',
    'limit',
    'antivirus-down',
    'busy',
    'unavailable',
  ]) {
    await scenario({ staffUpload: forced });
    fits(await call('POST', at(1), g, { form: pdf() }), P.attachments, 'post');
  }
  const content = (n, attachmentId) => at(n) + `/${attachmentId}/content`;
  fits(await call('GET', content(2, id(999)), g), P.content, 'get');
  fits(await call('GET', content(2, 'x'), g), P.content, 'get');
  fits(await call('GET', content(9, id(999)), g), P.content, 'get');
});

test('identidade: respostas e erros cabem nos schemas', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const dpo = await sidFor(ACCOUNTS.dpo);
  const rq = (n) => P.requests.replace('{id}', id(n));
  fits(await call('GET', rq(10), g), P.requests, 'get');
  fits(await call('GET', rq(3), dpo), P.requests, 'get');
  fits(await call('GET', rq(9), g), P.requests, 'get');
  fits(await call('POST', rq(3), g, { body: { justification: 'curta' } }), P.requests, 'post');
  fits(
    await call('POST', rq(4), g, { body: { justification: JUSTIFICATION } }),
    P.requests,
    'post',
  );
  const created = await call('POST', rq(3), g, { body: { justification: JUSTIFICATION } });
  assert.equal(created.status, 201);
  fits(created, P.requests, 'post');
  fits(
    await call('POST', rq(3), g, { body: { justification: JUSTIFICATION } }),
    P.requests,
    'post',
  );

  fits(await call('GET', P.queue, dpo), P.queue, 'get');
  fits(await call('GET', `${P.queue}?status=PENDING&limit=1`, dpo), P.queue, 'get');
  fits(await call('GET', `${P.queue}?status=X`, dpo), P.queue, 'get');
  fits(await call('GET', P.queue, g), P.queue, 'get');

  const decide = (kind, requestId) => P[kind].replace('{id}', requestId);
  fits(await call('POST', decide('approval', created.body.id), g), P.approval, 'post');
  fits(await call('POST', decide('approval', created.body.id), dpo), P.approval, 'post');
  fits(await call('POST', decide('rejection', created.body.id), dpo), P.rejection, 'post');
  fits(await call('POST', decide('rejection', id(777)), dpo), P.rejection, 'post');
  fits(await call('POST', decide('approval', 'x'), dpo), P.approval, 'post');

  const [approved, rejected] = (await call('GET', rq(10), g)).body.items;
  fits(await call('GET', decide('identity', approved.id), g), P.identity, 'get');
  fits(await call('GET', decide('identity', rejected.id), g), P.identity, 'get');
  fits(await call('GET', decide('identity', id(777)), g), P.identity, 'get');
  await scenario({ identityService: 'unavailable' });
  fits(await call('GET', decide('identity', approved.id), g), P.identity, 'get');
});
