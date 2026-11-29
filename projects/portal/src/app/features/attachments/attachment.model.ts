import type { ApiBody } from '@canal/shared/api/public';
import type {
  reporterAttachmentsControllerList,
  reporterAttachmentsControllerUpload,
} from '@canal/shared/api/public/attachments';
import {
  hasExactKeys,
  InvalidTrackingResponseError,
  isDate,
  isFilledText,
  isOneOf,
  isRecord,
} from '../tracking/tracking-validation';

/**
 * Anexo como a rota pública devolve (ATT-02, D98), derivado do cliente gerado: id opaco, nome `anexo-N.ext` para os do
 * denunciante, autor em código, só a data. Nenhum formato escrito à mão.
 */
export type PublicAttachment = ApiBody<typeof reporterAttachmentsControllerUpload>;
export type AttachmentMimeType = PublicAttachment['mimeType'];
export type AttachmentAuthor = PublicAttachment['author'];
type AttachmentListBody = ApiBody<typeof reporterAttachmentsControllerList>;

/** Um item por código do contrato: o compilador reprova se o contrato ganhar ou perder um valor. */
export const MIME_TYPE_LABELS: Record<AttachmentMimeType, string> = {
  'application/pdf': 'PDF',
  'image/png': 'Imagem PNG',
  'image/jpeg': 'Imagem JPEG',
  'text/plain': 'Texto',
};
const AUTHOR_SET: Record<AttachmentAuthor, true> = { REPORTER: true, TEAM: true };
const MIME_TYPES = Object.keys(MIME_TYPE_LABELS) as AttachmentMimeType[];
const AUTHORS = Object.keys(AUTHOR_SET) as AttachmentAuthor[];

/** Id público do anexo e da mensagem: opaco, 22 caracteres base64url. */
const PUBLIC_ID = /^[A-Za-z0-9_-]{22}$/;
const KEYS = ['id', 'name', 'mimeType', 'sizeBytes', 'author', 'messageId', 'sentOn'] as const;

export function toPublicAttachment(body: unknown): PublicAttachment {
  const fail = () => new InvalidTrackingResponseError('anexo');
  if (!isRecord(body) || !hasExactKeys(body, KEYS)) throw fail();
  const { id, name, mimeType, sizeBytes, author, messageId, sentOn } = body;
  if (typeof id !== 'string' || !PUBLIC_ID.test(id) || !isFilledText(name)) throw fail();
  if (!isOneOf(mimeType, MIME_TYPES) || !isOneOf(author, AUTHORS)) throw fail();
  if (typeof sizeBytes !== 'number' || !Number.isInteger(sizeBytes) || sizeBytes <= 0) throw fail();
  if (!(messageId === null || (typeof messageId === 'string' && PUBLIC_ID.test(messageId))))
    throw fail();
  if (!isDate(sentOn)) throw fail();
  return { id, name, mimeType, sizeBytes, author, messageId, sentOn };
}

/** Lista de `GET /api/public/v1/me/attachments`, na ordem da API (ordem de envio). */
export function toPublicAttachments(body: unknown): AttachmentListBody['items'] {
  if (!isRecord(body) || !hasExactKeys(body, ['items']) || !Array.isArray(body['items']))
    throw new InvalidTrackingResponseError('anexos');
  return body['items'].map(toPublicAttachment);
}
