// Anexos do denunciante simulados (contracts/mock-attachments-api.md da feature 014 do front). Uso: npm run test:scripts.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { EICAR, MAX_ATTACHMENT_BYTES, TEAM_ATTACHMENT_ID } from './reporter-attachments.mjs';
import { createMockApi } from './server.mjs';

const ATTACHMENTS = '/api/public/v1/me/attachments';
const PDF = Buffer.from('%PDF-1.4\nconteudo');
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]);
const EXE = Buffer.from([0x4d, 0x5a, 0x00, 0x01]);
const BASE2 = 'SIMULADA_MSG_0000BASE2';
const BASE3 = 'SIMULADA_MSG_0000BASE3';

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
const token = async () =>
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
const auth = async () => ({ Authorization: `Bearer ${await token()}` });
const upload = async (bytes, { name = 'arquivo-secreto.bin', messageId, headers, extra } = {}) => {
  const form = new FormData();
  form.append('file', new Blob([bytes]), name);
  if (messageId !== undefined) form.append('messageId', messageId);
  if (extra) form.append(extra, 'x');
  return fetch(`${base}${ATTACHMENTS}`, {
    method: 'POST',
    headers: headers ?? (await auth()),
    body: form,
  });
};
const codeOf = async (response) => (await response.json()).code;
const stats = async () => (await fetch(`${base}/__mock/stats`)).json();

test('sem credencial: 401 REPORTER_UNAUTHORIZED', async () => {
  const response = await upload(PDF, { headers: {} });
  assert.equal(response.status, 401);
  assert.equal(await codeOf(response), 'REPORTER_UNAUTHORIZED');
});

test('aceita PDF, PNG, JPEG e texto pelo conteúdo, com nome anexo-N e sem o nome enviado', async () => {
  const headers = await auth();
  const results = [];
  for (const bytes of [PDF, PNG, JPEG, Buffer.from('notas em texto')])
    results.push(await (await upload(bytes, { headers, name: 'relatorio.exe' })).json());
  assert.deepEqual(
    results.map((r) => [r.name, r.mimeType]),
    [
      ['anexo-1.pdf', 'application/pdf'],
      ['anexo-2.png', 'image/png'],
      ['anexo-3.jpg', 'image/jpeg'],
      ['anexo-4.txt', 'text/plain'],
    ],
  );
  for (const r of results) {
    assert.match(r.id, /^SIMULADA_ANX_\d{9}$/);
    assert.equal(r.id.length, 22);
    assert.equal(r.author, 'REPORTER');
    assert.equal(r.messageId, null);
    assert.ok(!JSON.stringify(r).includes('relatorio'));
  }
});

test('recusas na ordem do contrato, sem eco do que foi enviado', async () => {
  const headers = await auth();
  const cases = [
    [Buffer.alloc(MAX_ATTACHMENT_BYTES + 1, 0x41), {}, 413, 'ATTACHMENT_TOO_LARGE'],
    [PDF, { extra: 'outro' }, 400, 'ATTACHMENT_UPLOAD_INVALID'],
    [PDF, { messageId: 'curto' }, 400, 'ATTACHMENT_UPLOAD_INVALID'],
    [Buffer.alloc(0), {}, 400, 'ATTACHMENT_EMPTY'],
    [PDF, { messageId: BASE3 }, 400, 'ATTACHMENT_MESSAGE_INVALID'],
    [EXE, {}, 415, 'ATTACHMENT_TYPE_NOT_ALLOWED'],
    [Buffer.from(EICAR), {}, 422, 'ATTACHMENT_INFECTED'],
  ];
  for (const [bytes, options, status, code] of cases) {
    const response = await upload(bytes, { ...options, headers, name: 'nome-secreto.pdf' });
    assert.equal(response.status, status, code);
    const body = await response.json();
    assert.equal(body.code, code);
    assert.ok(!JSON.stringify(body).includes('nome-secreto'));
    if (status === 413) assert.deepEqual(body.details, { maxBytes: MAX_ATTACHMENT_BYTES });
  }
  assert.equal((await stats()).uploads, cases.length);
});

test('10 MiB exatos são aceitos', async () => {
  const bytes = Buffer.alloc(MAX_ATTACHMENT_BYTES, 0x41);
  bytes.write('%PDF-1.4');
  assert.equal((await upload(bytes)).status, 201);
});

test('limite de 5 anexos do denunciante: 409 com o máximo', async () => {
  const headers = await auth();
  for (let i = 0; i < 5; i++) assert.equal((await upload(PDF, { headers })).status, 201);
  const response = await upload(PDF, { headers });
  assert.equal(response.status, 409);
  const body = await response.json();
  assert.equal(body.code, 'ATTACHMENT_LIMIT_REACHED');
  assert.deepEqual(body.details, { max: 5 });
});

test('denúncia encerrada: 409 REPORT_CLOSED; lista continua', async () => {
  await scenario({ report: 'closed' });
  const headers = await auth();
  const response = await upload(PDF, { headers });
  assert.equal(response.status, 409);
  assert.equal(await codeOf(response), 'REPORT_CLOSED');
  assert.equal((await fetch(`${base}${ATTACHMENTS}`, { headers })).status, 200);
});

test('anexo ligado a mensagem do próprio denunciante', async () => {
  const headers = await auth();
  const response = await upload(PDF, { headers, messageId: BASE2 });
  assert.equal(response.status, 201);
  assert.equal((await response.json()).messageId, BASE2);
  assert.deepEqual((await stats()).uploadMessageIds, [BASE2]);
});

test('cenários: busy, antivírus, indisponível, muitas tentativas', async () => {
  const headers = await auth();
  await scenario({ attachments: 'busy' });
  let response = await upload(PDF, { headers });
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('retry-after'), '5');
  assert.equal(await codeOf(response), 'ATTACHMENTS_BUSY');
  await scenario({ attachments: 'antivirus-down' });
  response = await upload(PDF, { headers });
  assert.equal(response.status, 503);
  assert.equal(await codeOf(response), 'ANTIVIRUS_UNAVAILABLE');
  await scenario({ attachments: 'unavailable' });
  response = await upload(PDF, { headers });
  assert.equal(response.status, 503);
  assert.equal(await codeOf(response), undefined);
  await scenario({ attachments: 'rate-limited' });
  response = await upload(PDF, { headers });
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('retry-after'), '600');
  assert.equal(await codeOf(response), 'TOO_MANY_ATTACHMENTS');
});

test('lista: anexo da equipe ligado à BASE3 e os do denunciante, em ordem; download', async () => {
  const headers = await auth();
  const created = await (await upload(PDF, { headers })).json();
  const list = await (await fetch(`${base}${ATTACHMENTS}`, { headers })).json();
  assert.deepEqual(
    list.items.map((a) => [a.id, a.author, a.messageId]),
    [
      [TEAM_ATTACHMENT_ID, 'TEAM', BASE3],
      [created.id, 'REPORTER', null],
    ],
  );
  const download = await fetch(`${base}${ATTACHMENTS}/${created.id}/content`, { headers });
  assert.equal(download.status, 200);
  assert.equal(download.headers.get('content-type'), 'application/octet-stream');
  assert.equal(download.headers.get('cache-control'), 'no-store');
  assert.deepEqual(Buffer.from(await download.arrayBuffer()), PDF);
  const missing = await fetch(`${base}${ATTACHMENTS}/SIMULADA_ANX_999999999/content`, { headers });
  assert.equal(missing.status, 404);
});

test('estatísticas: nomes dos cabeçalhos do último envio, sem valores', async () => {
  await upload(PDF);
  const { uploadHeaders } = await stats();
  assert.ok(uploadHeaders.includes('authorization'));
  assert.ok(uploadHeaders.includes('content-type'));
  assert.ok(!uploadHeaders.some((h) => h.includes('SIMULADA')));
});

test('identidade indisponível: 503 com código só quando há identity', async () => {
  await scenario({ submit: 'identity-unavailable' });
  const body = {
    reporterType: 'EMPLOYEE',
    categoryCode: 'SIMULADA_VAZAMENTO',
    description: 'x'.repeat(100),
  };
  const post = (data) =>
    fetch(`${base}/api/public/v1/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  const identified = await post({ ...body, identity: { name: 'Fulana SIMULADA' } });
  assert.equal(identified.status, 503);
  assert.equal(await codeOf(identified), 'IDENTITY_SERVICE_UNAVAILABLE');
  assert.equal((await post(body)).status, 201);
});
