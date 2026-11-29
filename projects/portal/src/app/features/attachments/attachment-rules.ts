/**
 * Regras de anexo que o navegador antecipa (PNEW-07, PTRK-03; feature 014 R4). Iguais aos padrões públicos da API
 * (ATT-01): a API continua a fonte da verdade, porque detecta o tipo pelo conteúdo (ignora nome e tipo informado) e a
 * quantidade por denúncia é um parâmetro (`attachments.reporterMaxFiles`, padrão 5) que a rota pública não informa.
 */

/** `MAX_ATTACHMENT_BYTES` padrão da API: 10 MiB. */
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
/** Arquivos por envio (wizard e cada envio do acompanhamento): o padrão da quantidade por denúncia. */
export const MAX_FILES_PER_SEND = 5;

const EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.txt'];
const MIME_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'text/plain'];

/** Valor do `accept` do `<input type="file">`. */
export const ACCEPT_ATTRIBUTE = [...EXTENSIONS, ...MIME_TYPES].join(',');

export type FileRejection = 'type' | 'empty' | 'too-large' | 'limit';

/** Motivo da recusa no navegador, ou `null` se o arquivo pode ser enviado. */
export function checkAttachmentFile(file: File): Exclude<FileRejection, 'limit'> | null {
  const name = file.name.toLowerCase();
  const typeOk = EXTENSIONS.some((ext) => name.endsWith(ext)) || MIME_TYPES.includes(file.type);
  if (!typeOk) return 'type';
  if (file.size === 0) return 'empty';
  if (file.size > MAX_ATTACHMENT_BYTES) return 'too-large';
  return null;
}

export interface Selection {
  readonly files: File[];
  readonly added: number;
  readonly rejected: { readonly name: string; readonly reason: FileRejection }[];
}

/** Junta os arquivos escolhidos aos atuais, até o limite, com as recusas na ordem da escolha. */
export function selectFiles(
  current: readonly File[],
  chosen: readonly File[],
  max = MAX_FILES_PER_SEND,
): Selection {
  const files = [...current];
  const rejected: Selection['rejected'][number][] = [];
  for (const file of chosen) {
    const reason = checkAttachmentFile(file) ?? (files.length >= max ? 'limit' : null);
    if (reason) rejected.push({ name: file.name, reason });
    else files.push(file);
  }
  return { files, added: files.length - current.length, rejected };
}

export const REJECTION_TEXTS: Record<FileRejection, string> = {
  type: 'tipo não aceito. Use PDF, PNG, JPEG ou texto.',
  empty: 'o arquivo está vazio.',
  'too-large': 'passa de 10 MB.',
  limit: `não cabe, o limite é de ${MAX_FILES_PER_SEND} arquivos.`,
};

const decimal = (value: number) =>
  new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(value);

/** Tamanho legível ("512 bytes", "350 KB", "1,3 MB"), em base 1.024 como o limite. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${decimal(bytes / (1024 * 1024))} MB`;
}
