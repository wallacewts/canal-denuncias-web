// Anexos do denunciante simulados (ATT-02 da API, feature 013; feature 014 do front). Contrato:
// specs/014-portal-attachments-identity/contracts/mock-attachments-api.md. Chamado pelo handleTracking depois da guarda
// do denunciante. Nome e conteúdo recebidos nunca vão para log nem para o corpo de um erro.

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const REPORTER_MAX_FILES = 5;
/** Espera do 429 `TOO_MANY_ATTACHMENTS` simulado (`Retry-After`, segundos): 10 minutos. */
export const ATTACHMENTS_RETRY_AFTER_SECONDS = 600;
/** Assinatura do arquivo de teste EICAR: o "antivírus" do simulador o recusa com 422. */
export const EICAR = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

const BASE = '/api/public/v1/me/attachments';
const CONTENT = /^\/api\/public\/v1\/me\/attachments\/([^/]+)\/content$/;
const PUBLIC_ID = /^[A-Za-z0-9_-]{22}$/;
const NO_STORE = { 'Cache-Control': 'no-store' };
/**
 * Ids no formato da API (22 caracteres base64url), com a sentinela do simulador sem o `_` da credencial (`SIMULADA_`), que
 * os e2e conferem que nunca vai para a URL; o id do anexo vai na URL do download.
 */
const attachmentId = (n) => `SIMULADAANX${String(n).padStart(11, '0')}`;
export const TEAM_ATTACHMENT_ID = 'SIMULADAANXTEAM0000001';

const EXTENSIONS = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'text/plain': 'txt',
};

/** Tipo pelos primeiros bytes, como a API (o nome e o `Content-Type` da parte são ignorados). */
function detectType(bytes) {
  const starts = (...sig) => sig.every((b, i) => bytes[i] === b);
  if (starts(0x25, 0x50, 0x44, 0x46, 0x2d)) return 'application/pdf';
  if (starts(0x89, 0x50, 0x4e, 0x47)) return 'image/png';
  if (starts(0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (bytes.includes(0)) return null;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return 'text/plain';
  } catch {
    return null;
  }
}

const readRaw = (req) =>
  new Promise((resolve) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
  });

const today = () => new Date().toISOString().slice(0, 10);

function state(t) {
  t.attachments ??= [];
  t.attachmentSeq ??= 0;
  t.uploads ??= 0;
  t.uploadMessageIds ??= [];
  t.uploadHeaders ??= [];
  return t;
}

/** Estatísticas dos anexos para `/__mock/stats`. */
export function attachmentStats(t) {
  const s = state(t);
  return {
    uploads: s.uploads,
    uploadMessageIds: s.uploadMessageIds,
    uploadHeaders: s.uploadHeaders,
  };
}

/** Anexo da equipe ligado à última mensagem da equipe das mensagens simuladas (BASE3). */
const teamAttachment = (teamMessageId) => ({
  id: TEAM_ATTACHMENT_ID,
  name: 'orientacoes-SIMULADA.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 9,
  author: 'TEAM',
  messageId: teamMessageId,
  sentOn: today(),
  bytes: Buffer.from('%PDF-1.4\n'),
});

const publicOf = ({ bytes: _bytes, ...attachment }) => attachment;

/**
 * Trata as rotas de anexo do denunciante. `ctx`: `json`, `apiError`, `unavailable` (503 sem `code`), `scenario`,
 * `canReply` (denúncia aceita anexo), `reporterMessageIds` (ids das mensagens do denunciante) e `teamMessageId` (id da
 * mensagem da equipe que tem o anexo da equipe, ou null).
 */
export async function handleReporterAttachments(req, res, url, tracking, ctx) {
  const { json, apiError, scenario } = ctx;
  const t = state(tracking);
  const coded = (status, error, code, extra = {}, headers = {}) =>
    json(
      res,
      status,
      { ...apiError(status, error, 'Recusado.'), code, ...extra },
      {
        ...NO_STORE,
        ...headers,
      },
    );
  const all = () => [
    ...(ctx.teamMessageId ? [teamAttachment(ctx.teamMessageId)] : []),
    ...t.attachments,
  ];

  if (url.pathname === BASE && req.method === 'GET') {
    if (scenario === 'unavailable') return (ctx.unavailable(res), true);
    return (json(res, 200, { items: all().map(publicOf) }, NO_STORE), true);
  }

  const content = url.pathname.match(CONTENT);
  if (content && req.method === 'GET') {
    const found = all().find((a) => a.id === content[1]);
    if (!found)
      return (json(res, 404, apiError(404, 'Not Found', 'Não encontrado.'), NO_STORE), true);
    res.writeHead(200, {
      ...NO_STORE,
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${found.name}"`,
      'Content-Length': String(found.bytes.length),
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(found.bytes);
    return true;
  }

  if (url.pathname !== BASE || req.method !== 'POST') return false;
  t.uploads += 1;
  t.uploadHeaders = Object.keys(req.headers)
    .map((h) => h.toLowerCase())
    .sort();
  const raw = await readRaw(req); // nunca registrado em log

  if (scenario === 'rate-limited')
    return (
      coded(
        429,
        'Too Many Requests',
        'TOO_MANY_ATTACHMENTS',
        {},
        {
          'Retry-After': String(ATTACHMENTS_RETRY_AFTER_SECONDS),
        },
      ),
      true
    );
  if (scenario === 'unavailable') return (ctx.unavailable(res), true);
  if (scenario === 'busy')
    return (
      coded(503, 'Service Unavailable', 'ATTACHMENTS_BUSY', {}, { 'Retry-After': '5' }),
      true
    );
  if (scenario === 'slow') await new Promise((r) => setTimeout(r, 5_000));

  let form;
  try {
    form = await new Response(raw, {
      headers: { 'Content-Type': String(req.headers['content-type'] ?? '') },
    }).formData();
  } catch {
    form = null;
  }
  const invalid = () => coded(400, 'Bad Request', 'ATTACHMENT_UPLOAD_INVALID');
  if (!form) return (invalid(), true);
  const files = form.getAll('file');
  const file = files[0];
  if (file && typeof file !== 'string' && file.size > MAX_ATTACHMENT_BYTES)
    return (
      coded(413, 'Payload Too Large', 'ATTACHMENT_TOO_LARGE', {
        details: { maxBytes: MAX_ATTACHMENT_BYTES },
      }),
      true
    );
  const keys = [...new Set([...form.keys()])];
  const messageId = form.get('messageId');
  if (
    files.length !== 1 ||
    typeof file === 'string' ||
    keys.some((k) => k !== 'file' && k !== 'messageId') ||
    form.getAll('messageId').length > 1 ||
    (messageId !== null && (typeof messageId !== 'string' || !PUBLIC_ID.test(messageId)))
  )
    return (invalid(), true);
  if (file.size === 0) return (coded(400, 'Bad Request', 'ATTACHMENT_EMPTY'), true);
  if (!ctx.canReply()) return (coded(409, 'Conflict', 'REPORT_CLOSED'), true);
  if (t.attachments.length >= REPORTER_MAX_FILES)
    return (
      coded(409, 'Conflict', 'ATTACHMENT_LIMIT_REACHED', { details: { max: REPORTER_MAX_FILES } }),
      true
    );
  if (messageId !== null && !ctx.reporterMessageIds().includes(messageId))
    return (coded(400, 'Bad Request', 'ATTACHMENT_MESSAGE_INVALID'), true);
  const bytes = Buffer.from(await file.arrayBuffer());
  const mimeType = detectType(bytes);
  if (!mimeType) return (coded(415, 'Unsupported Media Type', 'ATTACHMENT_TYPE_NOT_ALLOWED'), true);
  if (bytes.toString('latin1').includes(EICAR))
    return (coded(422, 'Unprocessable Entity', 'ATTACHMENT_INFECTED'), true);
  if (scenario === 'antivirus-down')
    return (coded(503, 'Service Unavailable', 'ANTIVIRUS_UNAVAILABLE'), true);

  t.attachmentSeq += 1;
  const created = {
    id: attachmentId(t.attachmentSeq),
    name: `anexo-${t.attachments.length + 1}.${EXTENSIONS[mimeType]}`,
    mimeType,
    sizeBytes: bytes.length,
    author: 'REPORTER',
    messageId,
    sentOn: today(),
    bytes,
  };
  t.attachments.push(created);
  t.uploadMessageIds.push(messageId);
  return (json(res, 201, publicOf(created), NO_STORE), true);
}
