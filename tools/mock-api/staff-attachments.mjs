// Anexos da equipe simulados (ATT-03 a ATT-05 da API), conforme specs/015-backoffice-attachments-identity/contracts/
// mock-api.md e openapi/admin.json. Só para desenvolvimento e e2e: o build dos apps nunca importa este arquivo. Nenhum
// nome nem conteúdo de arquivo vai para log.
import { randomUUID } from 'node:crypto';
import { currentSession, now } from './auth.mjs';
import { CLOSED, canUse } from './case-rules.mjs';
import { inScope, reportsOf } from './reports.mjs';

const PREFIX = '/api/admin/v1/reports/';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** `MAX_ATTACHMENT_BYTES` padrão da API (10 MiB). */
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
/** Teto de anexos da equipe por denúncia (contrato, ATT-03). */
export const STAFF_MAX_FILES = 50;
const EXTENSIONS = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'text/plain': 'txt',
};

const attId = (n, i) =>
  `0193a7b0-0000-7000-8003-${String(n).padStart(6, '0')}${String(i).padStart(6, '0')}`;
const msgId = (n, i) =>
  `0193a7b0-0000-7000-8002-${String(n).padStart(6, '0')}${String(i).padStart(6, '0')}`;

const PDF = Buffer.from('%PDF-1.4\n% arquivo SIMULADA\n%%EOF\n');
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('SIMULADA'),
]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('SIMULADA')]);

/** Tipo pelo conteúdo, como a API (nome, extensão e tipo da parte são ignorados). */
export function detectType(content) {
  if (content.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (content.subarray(0, 8).equals(PNG.subarray(0, 8))) return 'image/png';
  if (content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff) return 'image/jpeg';
  if (content.includes(0)) return null;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(content);
    return 'text/plain';
  } catch {
    return null;
  }
}

/** Nome original higienizado com a extensão do tipo real (regra do contrato para a equipe). */
function staffName(original, mimeType) {
  const base = String(original ?? '')
    .split(/[\\/]/)
    .pop()
    .replace(/[\u0000-\u001f\u007f"<>|*?:]/g, '')
    .replace(/\.[^.]*$/, '')
    .trim()
    .slice(0, 150);
  return `${base || 'anexo'}.${EXTENSIONS[mimeType]}`;
}

/** Anexos semeados (uma vez por denúncia e sessão): 1 — PNG da Gestora; 2 — texto com mensagem e PDF; 3 — JPEG. */
function attachmentsOf(report, manager, t) {
  if (report.attachments) return report.attachments;
  const n = Number(report.id.slice(-12));
  const at = (h) => new Date(t - h * 3_600_000).toISOString();
  const reporter = { type: 'REPORTER' };
  const seeds = {
    1: [
      {
        name: 'planilha-de-acessos-SIMULADA.png',
        mimeType: 'image/png',
        content: PNG,
        uploadedBy: { type: 'STAFF', user: manager },
        messageId: null,
        createdAt: at(30),
      },
    ],
    2: [
      {
        name: 'anexo-1.txt',
        mimeType: 'text/plain',
        content: Buffer.from('Evidência SIMULADA em texto.\n'),
        uploadedBy: reporter,
        messageId: msgId(2, 1),
        createdAt: at(50),
      },
      {
        name: 'anexo-2.pdf',
        mimeType: 'application/pdf',
        content: PDF,
        uploadedBy: reporter,
        messageId: null,
        createdAt: at(49),
      },
    ],
    3: [
      {
        name: 'anexo-1.jpg',
        mimeType: 'image/jpeg',
        content: JPEG,
        uploadedBy: reporter,
        messageId: null,
        createdAt: at(40),
      },
    ],
  };
  report.attachments = (seeds[n] ?? []).map((a, i) => ({ id: attId(n, i + 1), ...a }));
  return report.attachments;
}

/** Formato do contrato (`StaffAttachment`): o conteúdo nunca sai na lista. */
const view = (a) => ({
  id: a.id,
  name: a.name,
  mimeType: a.mimeType,
  sizeBytes: a.content.length,
  uploadedBy: a.uploadedBy,
  messageId: a.messageId,
  scanStatus: 'CLEAN',
  createdAt: a.createdAt,
});

const readRaw = (req) =>
  new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
  });

/** Partes de um corpo multipart (`{ name, filename, content }`), ou `null` se o corpo não for multipart válido. */
export function parseMultipart(raw, contentType) {
  const boundary = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType ?? '');
  if (!/^multipart\/form-data/i.test(contentType ?? '') || !boundary) return null;
  const delimiter = Buffer.from(`--${boundary[1] ?? boundary[2]}`);
  const parts = [];
  let index = raw.indexOf(delimiter);
  if (index < 0) return null;
  while (index >= 0) {
    const start = index + delimiter.length;
    if (raw.subarray(start, start + 2).toString() === '--') break;
    const next = raw.indexOf(delimiter, start);
    if (next < 0) return null;
    const part = raw.subarray(start + 2, next - 2); // sem o \r\n depois do delimitador e antes do próximo
    const headerEnd = part.indexOf('\r\n\r\n');
    if (headerEnd < 0) return null;
    const headers = part.subarray(0, headerEnd).toString('utf8');
    const name = /name="([^"]*)"/i.exec(headers)?.[1];
    const filename = /filename="([^"]*)"/i.exec(headers)?.[1];
    if (name === undefined) return null;
    parts.push({ name, filename, content: part.subarray(headerEnd + 4) });
    index = next;
  }
  return parts;
}

const contentDisposition = (name) => {
  const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
};

/**
 * Rotas de anexos da equipe. Devolve false se a rota não for dela.
 * `helpers`: { json, apiError, scenario }.
 */
export async function handleStaffAttachments(req, res, url, auth, helpers) {
  const { json, apiError, scenario } = helpers;
  if (!url.pathname.startsWith(PREFIX)) return false;
  const [reportId, resource, attachmentId, content, extra] = url.pathname
    .slice(PREFIX.length)
    .split('/');
  if (resource !== 'attachments' || extra !== undefined) return false;
  const route =
    attachmentId === undefined
      ? `${req.method} list`
      : content === 'content' && req.method === 'GET'
        ? 'GET content'
        : null;
  if (!route || !['GET list', 'POST list', 'GET content'].includes(route)) return false;

  const noStore = { 'Cache-Control': 'no-store' };
  const fail = (status, error, message, extraBody = {}, headers = {}) => (
    json(
      res,
      status,
      { ...apiError(status, error, message), ...extraBody },
      { ...noStore, ...headers },
    ),
    true
  );
  const cur = currentSession(req, auth);
  if (!cur || cur.s.mfa !== 'verified') return fail(401, 'Unauthorized', 'Não autenticado.');
  const actor = cur.acc;
  const ability = route === 'POST list' ? 'reports.treat' : 'reports.read';
  if (!actor.abilities.includes(ability))
    return fail(403, 'Forbidden', 'Acesso negado.', { code: 'ACCESS_DENIED' });
  if (!UUID.test(reportId)) return fail(400, 'Bad Request', 'Requisição inválida.');
  const report = reportsOf(auth).find((r) => r.id === reportId);
  const reaches =
    report &&
    inScope(actor)(report) &&
    (ability !== 'reports.treat' || canUse(actor, report, 'reports.treat'));
  if (!reaches)
    return fail(404, 'Not Found', 'Denúncia não encontrada.', { code: 'ACCESS_DENIED' });
  if (report.shredded) return fail(410, 'Gone', 'Conteúdo expurgado.', { code: 'REPORT_SHREDDED' });

  const t = now(auth);
  const manager = [...auth.accounts.values()].find((a) => a.email.startsWith('gestora.'));
  const items = attachmentsOf(report, { id: manager.id, name: manager.name }, t);

  if (route === 'GET list') {
    if (scenario.staffAttachments === 'error')
      return fail(500, 'Internal Server Error', 'Erro interno.');
    const list = scenario.staffAttachments === 'empty' ? [] : items.map(view);
    return (json(res, 200, { items: list }, noStore), true);
  }

  if (route === 'GET content') {
    if (!UUID.test(attachmentId)) return fail(400, 'Bad Request', 'Requisição inválida.');
    const found = items.find((a) => a.id === attachmentId);
    if (!found || scenario.staffDownload === 'missing')
      return fail(404, 'Not Found', 'Anexo não encontrado.');
    res.writeHead(200, {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': contentDisposition(found.name),
      'Content-Length': String(found.content.length),
      'X-Content-Type-Options': 'nosniff',
      ...noStore,
    });
    res.end(found.content);
    return true;
  }

  // Envio (POST): recusas na ordem do contrato. O cenário força a recusa no ponto dela.
  const forced = scenario.staffUpload;
  const code = (status, error, c, extraBody = {}, headers = {}) =>
    fail(status, error, 'Arquivo recusado.', { code: c, ...extraBody }, headers);
  if (forced === 'busy')
    return code(503, 'Service Unavailable', 'ATTACHMENTS_BUSY', {}, { 'Retry-After': '30' });
  const raw = await readRaw(req); // nunca registrado em log
  if (forced === 'too-large' || raw.length > MAX_ATTACHMENT_BYTES + 64 * 1024)
    return code(413, 'Payload Too Large', 'ATTACHMENT_TOO_LARGE', {
      details: { maxBytes: MAX_ATTACHMENT_BYTES },
    });
  const parts = parseMultipart(raw, req.headers['content-type']);
  const files = parts?.filter((p) => p.name === 'file') ?? [];
  const messageParts = parts?.filter((p) => p.name === 'messageId') ?? [];
  const messageRef = messageParts[0]?.content.toString('utf8');
  if (
    !parts ||
    files.length !== 1 ||
    files[0].filename === undefined ||
    messageParts.length > 1 ||
    parts.some((p) => p.name !== 'file' && p.name !== 'messageId') ||
    (messageRef !== undefined && !UUID.test(messageRef))
  )
    return code(400, 'Bad Request', 'ATTACHMENT_UPLOAD_INVALID');
  const file = files[0];
  if (file.content.length > MAX_ATTACHMENT_BYTES)
    return code(413, 'Payload Too Large', 'ATTACHMENT_TOO_LARGE', {
      details: { maxBytes: MAX_ATTACHMENT_BYTES },
    });
  if (forced === 'empty' || file.content.length === 0)
    return code(400, 'Bad Request', 'ATTACHMENT_EMPTY');
  if (forced === 'closed' || CLOSED.has(report.status))
    return code(409, 'Conflict', 'REPORT_CLOSED');
  const staffCount = items.filter((a) => a.uploadedBy.type === 'STAFF').length;
  if (forced === 'limit' || staffCount >= STAFF_MAX_FILES)
    return code(409, 'Conflict', 'ATTACHMENT_LIMIT_REACHED', { details: { max: STAFF_MAX_FILES } });
  if (
    messageRef !== undefined &&
    !report.messages.some((m) => m.id === messageRef && m.author.type === 'STAFF')
  )
    return code(400, 'Bad Request', 'ATTACHMENT_MESSAGE_INVALID');
  const mimeType = forced === 'type' ? null : detectType(file.content);
  if (!mimeType) return code(415, 'Unsupported Media Type', 'ATTACHMENT_TYPE_NOT_ALLOWED');
  if (forced === 'infected') return code(422, 'Unprocessable Entity', 'ATTACHMENT_INFECTED');
  if (forced === 'antivirus-down') return code(503, 'Service Unavailable', 'ANTIVIRUS_UNAVAILABLE');
  if (forced === 'unavailable') return fail(503, 'Service Unavailable', 'Serviço indisponível.');
  const created = {
    id: randomUUID(),
    name: staffName(file.filename, mimeType),
    mimeType,
    content: Buffer.from(file.content),
    uploadedBy: { type: 'STAFF', user: { id: actor.id, name: actor.name } },
    messageId: messageRef ?? null,
    createdAt: new Date(t).toISOString(),
  };
  items.push(created);
  return (json(res, 201, view(created), noStore), true);
}
