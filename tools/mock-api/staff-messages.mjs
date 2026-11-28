// Mensagens da equipe simuladas (MSG-03 e MSG-04 da API), conforme specs/012-backoffice-report-messages/contracts/
// mock-messages-api.md e openapi/admin.json. Só para desenvolvimento e e2e: o build dos apps nunca importa este arquivo.
// Nenhum texto de mensagem vai para log.
import { randomUUID } from 'node:crypto';
import { nextSeq } from './case-rules.mjs';

const CURSOR = /^SIMULADA\.([0-9a-f-]{36})$/;
const msgId = (n, i) =>
  `0193a7b0-0000-7000-8002-${String(n).padStart(6, '0')}${String(i).padStart(6, '0')}`;

/** Formato do contrato (`StaffMessage`): a sequência interna nunca sai. */
const view = (m) => ({
  id: m.id,
  author: m.author,
  body: m.body,
  createdAt: m.createdAt,
  read: m.read,
});

/**
 * Conversa inicial de uma denúncia simulada: nenhuma em `RECEIVED` e `IN_TRIAGE`; uma do denunciante nas outras; e uma
 * da equipe (lida) nas que aguardam o denunciante, nas encerradas e nas em apuração de número par. As em apuração de
 * número ímpar (5, 15…) ficam sem mensagem da equipe, para a condição `REPORTER_MESSAGE` aparecer.
 */
export function initialMessages(n, status, receivedAt, staffUser) {
  if (status === 'RECEIVED' || status === 'IN_TRIAGE') return [];
  const later = (h) => new Date(Date.parse(receivedAt) + h * 3_600_000).toISOString();
  const messages = [
    {
      id: msgId(n, 1),
      seq: 1,
      author: { type: 'REPORTER' },
      body: `Mensagem do denunciante SIMULADA da denúncia ${n}.`,
      createdAt: later(4),
      read: false,
    },
  ];
  if (!(status === 'UNDER_INVESTIGATION' && n % 2 === 1))
    messages.push({
      id: msgId(n, 2),
      seq: 2,
      author: { type: 'STAFF', user: staffUser },
      body: `Pergunta da equipe SIMULADA da denúncia ${n}.`,
      createdAt: later(5),
      read: true,
    });
  return messages;
}

/** Cenário `staffMessages: many`: a denúncia 2 começa com 130 mensagens, criadas uma vez por sessão. */
function seedMany(report, scenario, staffUser, t) {
  if (
    scenario.staffMessages !== 'many' ||
    report.seededMessages ||
    !report.id.endsWith('000000000002')
  )
    return;
  report.seededMessages = true;
  for (let i = 0; i < 130; i++)
    report.messages.push({
      id: msgId(2, 100 + i),
      seq: nextSeq(report),
      author: i % 2 ? { type: 'REPORTER' } : { type: 'STAFF', user: staffUser },
      body: `Mensagem ${i + 1} SIMULADA.`,
      createdAt: new Date(t - (130 - i) * 60_000).toISOString(),
      read: true,
    });
}

/**
 * Leitura da conversa (`GET /reports/:id/messages`). `treats`: quem pede pode tratar a denúncia (marca como lidas as
 * mensagens do denunciante da página; o DPO não marca). Devolve `[status, corpo]`.
 */
export function listMessages(report, url, { treats, scenario, staffUser, t }) {
  if (scenario.staffMessages === 'error') return [500, null];
  seedMany(report, scenario, staffUser, t);
  const q = (k) => url.searchParams.get(k);
  const limit = q('limit') === null ? 20 : Number(q('limit'));
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) return [400, null];
  let start = 0;
  if (q('after') !== null) {
    const cursorId = CURSOR.exec(q('after'))?.[1];
    const index = cursorId ? report.messages.findIndex((m) => m.id === cursorId) : -1;
    if (index < 0) return [400, null];
    start = index + 1;
  }
  const page = report.messages.slice(start, start + limit);
  if (treats) for (const m of page) if (m.author.type === 'REPORTER') m.read = true;
  const more = start + limit < report.messages.length;
  return [200, { items: page.map(view), nextCursor: more ? `SIMULADA.${page.at(-1).id}` : null }];
}

/** Envio pela equipe (`POST /reports/:id/messages`), já validado; devolve a `StaffMessage` criada. */
export function sendMessage(report, text, staffUser, at) {
  const message = {
    id: randomUUID(),
    seq: nextSeq(report),
    author: { type: 'STAFF', user: staffUser },
    body: text,
    createdAt: at,
    read: false,
  };
  report.messages.push(message);
  return view(message);
}
