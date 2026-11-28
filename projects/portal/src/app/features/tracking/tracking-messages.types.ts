import {
  hasExactKeys,
  InvalidTrackingResponseError,
  isDate,
  isFilledText,
  isOneOf,
  isRecord,
} from './tracking-validation';

/**
 * PROVISÓRIO (research.md R2, Complexity Tracking do plano): tipos das mensagens escritos à mão porque MSG-01 e MSG-02
 * ainda não existem no contrato da API (abertura do acesso e andamento já usam o cliente gerado, `tracking.model.ts`).
 * A T045 troca estes tipos pelo cliente gerado e apaga este arquivo. Enquanto isso, toda resposta é validada em tempo de
 * execução, com as chaves exatas.
 */

export type MessageAuthor = 'REPORTER' | 'TEAM';
const AUTHORS: readonly MessageAuthor[] = ['REPORTER', 'TEAM'];

/** Mensagem de `GET`/`POST /api/public/v1/me/messages` (MSG-01, MSG-02): autor em código e só a data. */
export interface ProvisionalTrackingMessage {
  readonly id: string;
  readonly author: MessageAuthor;
  readonly body: string;
  readonly sentOn: string;
}

export function toTrackingMessage(body: unknown): ProvisionalTrackingMessage {
  if (
    !isRecord(body) ||
    !hasExactKeys(body, ['id', 'author', 'body', 'sentOn']) ||
    !isFilledText(body['id']) ||
    !isOneOf(body['author'], AUTHORS) ||
    typeof body['body'] !== 'string' ||
    !isDate(body['sentOn'])
  ) {
    throw new InvalidTrackingResponseError('mensagem');
  }
  return { id: body['id'], author: body['author'], body: body['body'], sentOn: body['sentOn'] };
}

export function toTrackingMessages(body: unknown): ProvisionalTrackingMessage[] {
  if (!isRecord(body) || !hasExactKeys(body, ['items']) || !Array.isArray(body['items'])) {
    throw new InvalidTrackingResponseError('mensagens');
  }
  return body['items'].map(toTrackingMessage);
}
