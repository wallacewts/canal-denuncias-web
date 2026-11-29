import { HttpErrorResponse } from '@angular/common/http';
import { errorCodes, errorDetail } from '@canal/shared/http';
import type { AttachmentMimeType, AttachmentUploader } from './attachments.types';

/** Tamanho máximo padrão da API (`MAX_ATTACHMENT_BYTES`, 10 MiB); a decisão final é da API (413 com `maxBytes`). */
export const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
/** Tipos aceitos (ATT-01): extensões e tipos informados pelo navegador, só para a validação antes do envio. */
const EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg', 'txt'];
const MIME_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'text/plain'];
/** `accept` do seletor de arquivo. */
export const ATTACHMENT_ACCEPT = [...EXTENSIONS.map((e) => `.${e}`), ...MIME_TYPES].join(',');

const TYPE_LABELS: Record<AttachmentMimeType, string> = {
  'application/pdf': 'PDF',
  'image/png': 'Imagem PNG',
  'image/jpeg': 'Imagem JPEG',
  'text/plain': 'Texto',
};

/** Rótulo do tipo; um tipo que o contrato ainda não tem aparece como "Arquivo". */
export const attachmentTypeLabel = (mimeType: AttachmentMimeType): string =>
  TYPE_LABELS[mimeType] ?? 'Arquivo';

const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

/** Tamanho legível em pt-BR, base 1024 ("820 bytes", "12,5 KB", "2,4 MB"). */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return bytes === 1 ? '1 byte' : `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${decimal.format(bytes / 1024)} KB`;
  return `${decimal.format(bytes / (1024 * 1024))} MB`;
}

/** Quem enviou, como a equipe vê: "Denunciante" ou o nome da pessoa da equipe. */
export const uploaderLabel = (uploader: AttachmentUploader): string =>
  uploader.type === 'STAFF' ? uploader.user.name : 'Denunciante';

/** Textos do envio de anexo da equipe (feature 015, R6), na voz do design system. */
export const UPLOAD_TEXTS = {
  localType: 'Este tipo de arquivo não é aceito. Envie PDF, PNG, JPEG ou texto (.txt).',
  localTooLarge: `O arquivo passa do limite de ${formatBytes(ATTACHMENT_MAX_BYTES)}. Envie um arquivo menor.`,
  type: 'O arquivo não é um PDF, PNG, JPEG ou texto aceito. PDF protegido por senha também é recusado.',
  infected: 'O antivírus encontrou uma ameaça neste arquivo. Ele não foi guardado.',
  empty: 'O arquivo está vazio. Escolha outro arquivo.',
  invalid: 'O arquivo não foi aceito. Escolha o arquivo de novo e tente outra vez.',
  closed: 'A denúncia foi encerrada e não aceita novos arquivos. A tela foi atualizada.',
  antivirus: 'A verificação de antivírus está indisponível. Tente de novo em alguns minutos.',
  busy: 'Há muitos arquivos sendo verificados agora. Tente de novo em alguns instantes.',
  unavailable: 'Não foi possível enviar o arquivo agora. Tente de novo em alguns minutos.',
} as const;

const tooLarge = (maxBytes: number | null) =>
  `O arquivo passa do limite de ${maxBytes ? formatBytes(maxBytes) : 'tamanho'}. Envie um arquivo menor.`;
const limitReached = (max: number | null) =>
  max
    ? `Esta denúncia já tem o máximo de ${max} anexos da equipe.`
    : 'Esta denúncia já tem o máximo de anexos da equipe.';

/** Validação antes do envio (conveniência; a API confere o conteúdo). Devolve a mensagem ou `null`. */
export function validateStaffFile(file: File): string | null {
  const extension = /\.([^.]+)$/.exec(file.name)?.[1]?.toLowerCase() ?? '';
  if (!EXTENSIONS.includes(extension) && !MIME_TYPES.includes(file.type))
    return UPLOAD_TEXTS.localType;
  if (file.size === 0) return UPLOAD_TEXTS.empty;
  if (file.size > ATTACHMENT_MAX_BYTES) return UPLOAD_TEXTS.localTooLarge;
  return null;
}

/**
 * Recusa do envio de anexo:
 * - `refused`: mensagem no painel (tipo, ameaça, tamanho, limite, vazio, inválido, antivírus, ocupado, indisponível);
 * - `closed` (409 `REPORT_CLOSED`): mensagem, sem novo envio, e o estado do caso relido;
 * - `not-found` (404) e `shredded` (410): a página descarta tudo;
 * - `other`: o errorInterceptor já avisou (401, 403, rede).
 */
export type UploadFailure =
  | { readonly kind: 'refused' | 'closed'; readonly message: string }
  | { readonly kind: 'not-found' | 'shredded' | 'other' };

export function classifyUploadError(error: unknown): UploadFailure {
  if (!(error instanceof HttpErrorResponse)) return { kind: 'other' };
  const codes = errorCodes(error.error);
  const refused = (message: string): UploadFailure => ({ kind: 'refused', message });
  switch (error.status) {
    case 400:
      return refused(
        codes.includes('ATTACHMENT_EMPTY') ? UPLOAD_TEXTS.empty : UPLOAD_TEXTS.invalid,
      );
    case 404:
      return { kind: 'not-found' };
    case 409:
      if (codes.includes('ATTACHMENT_LIMIT_REACHED'))
        return refused(limitReached(errorDetail(error.error, 'max')));
      return { kind: 'closed', message: UPLOAD_TEXTS.closed };
    case 410:
      return { kind: 'shredded' };
    case 413:
      return refused(tooLarge(errorDetail(error.error, 'maxBytes')));
    case 415:
      return refused(UPLOAD_TEXTS.type);
    case 422:
      return refused(UPLOAD_TEXTS.infected);
    case 429:
      return refused(UPLOAD_TEXTS.busy);
    case 503:
      if (codes.includes('ANTIVIRUS_UNAVAILABLE')) return refused(UPLOAD_TEXTS.antivirus);
      if (codes.includes('ATTACHMENTS_BUSY')) return refused(UPLOAD_TEXTS.busy);
      return refused(UPLOAD_TEXTS.unavailable);
    default:
      return error.status >= 500 ? refused(UPLOAD_TEXTS.unavailable) : { kind: 'other' };
  }
}
