import { HttpErrorResponse } from '@angular/common/http';
// Entrada secundária: o barril levaria a lib inteira para o bundle inicial (ver src/http.ts).
import { errorCodes, errorDetail } from '@canal/shared/http';
import { tooManyAttempts } from '@canal/shared/rate-limit';

export type UploadFailureReason =
  | 'type'
  | 'infected'
  | 'too-large'
  | 'empty'
  | 'invalid'
  | 'limit'
  | 'closed'
  | 'rate-limited'
  | 'busy'
  | 'antivirus'
  | 'unavailable';

export interface UploadFailure {
  readonly reason: UploadFailureReason;
  /** Máximo de anexos da denúncia (`details.max` do 409 `ATTACHMENT_LIMIT_REACHED`). */
  readonly max?: number;
  /** `Retry-After` do 429, como veio (só para calcular a espera; nunca exibido). */
  readonly retryAfter?: string | null;
}

/** Abertura do 429 `TOO_MANY_ATTACHMENTS`. */
export const TOO_MANY_ATTACHMENTS_LEAD = 'Muitos anexos em pouco tempo.';

/**
 * Motivo da recusa do envio de anexo (feature 014 R5), pelo status e pelo `code` da API (D56). O 413 do proxy (sem corpo
 * da API) tem o mesmo motivo do 413 `ATTACHMENT_TOO_LARGE`. Falta de conexão, 401 da credencial do wizard e 5xx sem
 * código são `unavailable`.
 */
export function classifyUploadError(error: unknown): UploadFailure {
  if (!(error instanceof HttpErrorResponse)) return { reason: 'unavailable' };
  const codes = errorCodes(error.error);
  switch (error.status) {
    case 415:
      return { reason: 'type' };
    case 422:
      return { reason: 'infected' };
    case 413:
      return { reason: 'too-large' };
    case 400:
      return { reason: codes.includes('ATTACHMENT_EMPTY') ? 'empty' : 'invalid' };
    case 409:
      if (codes.includes('ATTACHMENT_LIMIT_REACHED')) {
        const max = errorDetail(error.error, 'max');
        return max === null ? { reason: 'limit' } : { reason: 'limit', max };
      }
      return { reason: 'closed' };
    case 429:
      return { reason: 'rate-limited', retryAfter: error.headers.get('Retry-After') };
    case 503:
      if (codes.includes('ATTACHMENTS_BUSY')) return { reason: 'busy' };
      if (codes.includes('ANTIVIRUS_UNAVAILABLE')) return { reason: 'antivirus' };
      return { reason: 'unavailable' };
    default:
      return { reason: 'unavailable' };
  }
}

const TEXTS: Record<Exclude<UploadFailureReason, 'limit' | 'rate-limited'>, string> = {
  type: 'O conteúdo do arquivo não é PDF, PNG, JPEG ou texto (ou é um PDF protegido por senha).',
  infected: 'O antivírus encontrou uma ameaça neste arquivo, e ele não foi guardado.',
  'too-large': 'O arquivo passa de 10 MB.',
  empty: 'O arquivo está vazio.',
  invalid: 'O arquivo não pôde ser recebido. Tente de novo.',
  closed: 'A denúncia foi encerrada e não aceita novos anexos.',
  busy: 'O canal está recebendo muitos arquivos agora. Tente de novo em instantes.',
  antivirus: 'A verificação de vírus está indisponível agora. Tente de novo mais tarde.',
  unavailable: 'Não foi possível enviar o arquivo agora.',
};

/** Texto da recusa, sempre fixo: nunca o `message` da API nem o nome do arquivo. */
export function uploadFailureText(failure: UploadFailure): string {
  if (failure.reason === 'limit')
    return failure.max === undefined
      ? 'A denúncia já tem o máximo de anexos permitido.'
      : `A denúncia já tem o máximo de ${failure.max} anexos.`;
  if (failure.reason === 'rate-limited')
    return tooManyAttempts(failure.retryAfter ?? null, TOO_MANY_ATTACHMENTS_LEAD).message;
  return TEXTS[failure.reason];
}
