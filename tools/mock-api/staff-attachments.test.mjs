// Testes dos anexos da equipe simulados (feature 015, contracts/mock-api.md). Uso: npm run test:scripts
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { ACCOUNTS, DEFAULT_PASSWORD, VALID_TOTP } from './auth.mjs';
import { createMockApi } from './server.mjs';
import { MAX_ATTACHMENT_BYTES, detectType, parseMultipart } from './staff-attachments.mjs';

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
const id = (n) => `0193a7b0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const path = (n, rest = '') => `${ADMIN}/reports/${id(n)}/attachments${rest}`;
const sidOf = (res) => /sid=([^;]*)/.exec(res.headers.get('set-cookie') ?? '')?.[1] ?? null;
const PDF = '%PDF-1.4\nconteudo\n%%EOF\n';

async function sidFor(email) {
  const post = (p, body, sid) =>
    fetch(`${base}${ADMIN}${p}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(sid ? { Cookie: `sid=${sid}` } : {}) },
      body: JSON.stringify(body),
    });
  const first = await post('/auth/sign-in', { email, password: DEFAULT_PASSWORD });
  return sidOf(await post('/auth/mfa/challenge', { code: VALID_TOTP }, sidOf(first)));
}
async function list(n, sid) {
  const res = await fetch(`${base}${path(n)}`, { headers: { Cookie: `sid=${sid}` } });
  return { status: res.status, body: await res.json() };
}
async function upload(n, sid, { content = PDF, name = 'relatório.pdf', extra } = {}) {
  const form = new FormData();
  form.set('file', new Blob([content]), name);
  if (extra) for (const [k, v] of Object.entries(extra)) form.set(k, v);
  const res = await fetch(`${base}${path(n)}`, {
    method: 'POST',
    headers: { Cookie: `sid=${sid}` },
    body: form,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
}
const scenario = (body) =>
  fetch(`${base}/__mock/scenario`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

test('detecta o tipo pelo conteúdo e lê o multipart', () => {
  assert.equal(detectType(Buffer.from('%PDF-1.7')), 'application/pdf');
  assert.equal(
    detectType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    'image/png',
  );
  assert.equal(detectType(Buffer.from([0xff, 0xd8, 0xff, 0xdb])), 'image/jpeg');
  assert.equal(detectType(Buffer.from('texto simples')), 'text/plain');
  assert.equal(detectType(Buffer.from([0x00, 0x01, 0x02])), null);
  const raw = Buffer.from(
    '--b\r\nContent-Disposition: form-data; name="file"; filename="a.txt"\r\n\r\noi\r\n--b--\r\n',
  );
  assert.deepEqual(
    parseMultipart(raw, 'multipart/form-data; boundary=b').map((p) => [
      p.name,
      p.filename,
      p.content.toString(),
    ]),
    [['file', 'a.txt', 'oi']],
  );
  assert.equal(parseMultipart(raw, 'application/json'), null);
});

test('lista semeada com quem enviou, mensagem e varredura limpa; DPO lê; sem sessão 401', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const one = await list(1, g);
  assert.equal(one.status, 200);
  assert.equal(one.body.items[0].uploadedBy.type, 'STAFF');
  const two = await list(2, g);
  assert.deepEqual(
    two.body.items.map((a) => [a.mimeType, a.uploadedBy.type, a.messageId !== null, a.scanStatus]),
    [
      ['text/plain', 'REPORTER', true, 'CLEAN'],
      ['application/pdf', 'REPORTER', false, 'CLEAN'],
    ],
  );
  assert.equal((await list(4, g)).body.items.length, 0);
  assert.equal((await list(2, await sidFor(ACCOUNTS.dpo))).status, 200);
  assert.equal((await fetch(`${base}${path(2)}`)).status, 401);
});

test('escopo: Analista não atribuída 404, expurgada 410, id malformado 400', async () => {
  const other = await sidFor(ACCOUNTS.analista2);
  assert.equal((await list(2, other)).status, 404);
  const g = await sidFor(ACCOUNTS.gestora);
  const gone = await list(9, g);
  assert.equal(gone.status, 410);
  assert.equal(gone.body.code, 'REPORT_SHREDDED');
  const bad = await fetch(`${base}${ADMIN}/reports/x/attachments`, {
    headers: { Cookie: `sid=${g}` },
  });
  assert.equal(bad.status, 400);
});

test('download com octet-stream, Content-Disposition e no-store; anexo inexistente 404 sem code', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const [first] = (await list(2, g)).body.items;
  const res = await fetch(`${base}${path(2, `/${first.id}/content`)}`, {
    headers: { Cookie: `sid=${g}` },
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'application/octet-stream');
  assert.match(
    res.headers.get('content-disposition'),
    /^attachment; filename="anexo-1.txt"; filename\*=UTF-8''/,
  );
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(await res.text(), 'Evidência SIMULADA em texto.\n');
  const missing = await fetch(`${base}${path(2, `/${id(999)}/content`)}`, {
    headers: { Cookie: `sid=${g}` },
  });
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).code, undefined);
  await scenario({ staffDownload: 'missing' });
  const forced = await fetch(`${base}${path(2, `/${first.id}/content`)}`, {
    headers: { Cookie: `sid=${g}` },
  });
  assert.equal(forced.status, 404);
});

test('envio: aceito com o nome higienizado e a extensão do tipo real; DPO 403', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const created = await upload(1, g, { name: 'relatório final.txt' });
  assert.equal(created.status, 201);
  assert.equal(created.body.name, 'relatório final.pdf');
  assert.equal(created.body.mimeType, 'application/pdf');
  assert.equal(created.body.uploadedBy.type, 'STAFF');
  assert.equal(created.body.messageId, null);
  assert.equal((await list(1, g)).body.items.at(-1).id, created.body.id);
  const dpo = await upload(1, await sidFor(ACCOUNTS.dpo));
  assert.equal(dpo.status, 403);
  assert.equal(logs.join('\n').includes('relatório'), false);
});

test('envio: recusas na ordem do contrato', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const codeOf = async (n, options) => {
    const r = await upload(n, g, options);
    return [r.status, r.body?.code];
  };
  assert.deepEqual(await codeOf(1, { content: '' }), [400, 'ATTACHMENT_EMPTY']);
  assert.deepEqual(await codeOf(1, { content: Buffer.from([0, 1, 2]) }), [
    415,
    'ATTACHMENT_TYPE_NOT_ALLOWED',
  ]);
  assert.deepEqual(await codeOf(1, { extra: { messageId: 'x' } }), [
    400,
    'ATTACHMENT_UPLOAD_INVALID',
  ]);
  assert.deepEqual(await codeOf(1, { extra: { messageId: id(5) } }), [
    400,
    'ATTACHMENT_MESSAGE_INVALID',
  ]);
  assert.deepEqual(await codeOf(1, { extra: { other: 'x' } }), [400, 'ATTACHMENT_UPLOAD_INVALID']);
  const big = await upload(1, g, { content: Buffer.alloc(MAX_ATTACHMENT_BYTES + 1, 0x41) });
  assert.equal(big.status, 413);
  assert.deepEqual(big.body.details, { maxBytes: MAX_ATTACHMENT_BYTES });
  // Denúncia 6: encerrada (CONCLUDED).
  assert.deepEqual(await codeOf(6), [409, 'REPORT_CLOSED']);
  const noMultipart = await fetch(`${base}${path(1)}`, {
    method: 'POST',
    headers: { Cookie: `sid=${g}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(noMultipart.status, 400);
});

test('envio: cenários forçados', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const cases = [
    ['infected', 422, 'ATTACHMENT_INFECTED'],
    ['type', 415, 'ATTACHMENT_TYPE_NOT_ALLOWED'],
    ['too-large', 413, 'ATTACHMENT_TOO_LARGE'],
    ['limit', 409, 'ATTACHMENT_LIMIT_REACHED'],
    ['empty', 400, 'ATTACHMENT_EMPTY'],
    ['closed', 409, 'REPORT_CLOSED'],
    ['antivirus-down', 503, 'ANTIVIRUS_UNAVAILABLE'],
    ['busy', 503, 'ATTACHMENTS_BUSY'],
    ['unavailable', 503, undefined],
  ];
  for (const [name, status, code] of cases) {
    await scenario({ staffUpload: name });
    const r = await upload(1, g);
    assert.deepEqual([r.status, r.body?.code], [status, code], name);
    if (name === 'busy') assert.equal(r.headers.get('retry-after'), '30');
    if (name === 'limit') assert.deepEqual(r.body.details, { max: 50 });
  }
  await scenario({ staffUpload: 'ok', staffAttachments: 'empty' });
  assert.equal((await list(2, g)).body.items.length, 0);
  await scenario({ staffAttachments: 'error' });
  assert.equal((await list(2, g)).status, 500);
});
