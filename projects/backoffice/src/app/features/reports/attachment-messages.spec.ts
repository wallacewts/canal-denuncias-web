import { HttpErrorResponse } from '@angular/common/http';
import {
  ATTACHMENT_MAX_BYTES,
  UPLOAD_TEXTS,
  attachmentTypeLabel,
  classifyUploadError,
  formatBytes,
  uploaderLabel,
  validateStaffFile,
} from './attachment-messages';

const error = (status: number, body: unknown = null) =>
  new HttpErrorResponse({ status, error: body });
const file = (name: string, size: number, type = '') =>
  new File([new Uint8Array(size)], name, { type });

/** Anexos (feature 015, R4 a R6): rótulos, tamanho, validação local e recusas do envio. */
describe('attachment-messages', () => {
  it('rótulos de tipo, com texto genérico para tipo novo', () => {
    expect(attachmentTypeLabel('application/pdf')).toBe('PDF');
    expect(attachmentTypeLabel('image/png')).toBe('Imagem PNG');
    expect(attachmentTypeLabel('image/jpeg')).toBe('Imagem JPEG');
    expect(attachmentTypeLabel('text/plain')).toBe('Texto');
    expect(attachmentTypeLabel('application/zip' as never)).toBe('Arquivo');
  });

  it('tamanho legível em pt-BR, base 1024', () => {
    expect(formatBytes(820)).toBe('820 bytes');
    expect(formatBytes(1)).toBe('1 byte');
    expect(formatBytes(12_800)).toBe('12,5 KB');
    expect(formatBytes(2.4 * 1024 * 1024)).toBe('2,4 MB');
    expect(formatBytes(ATTACHMENT_MAX_BYTES)).toBe('10 MB');
  });

  it('quem enviou: Denunciante ou o nome da pessoa da equipe', () => {
    expect(uploaderLabel({ type: 'REPORTER' })).toBe('Denunciante');
    expect(uploaderLabel({ type: 'STAFF', user: { id: 'u', name: 'Ana Gestora' } })).toBe(
      'Ana Gestora',
    );
  });

  it('validação antes do envio: tipo, vazio e tamanho', () => {
    expect(validateStaffFile(file('a.pdf', 10, 'application/pdf'))).toBeNull();
    expect(validateStaffFile(file('A.JPEG', 10))).toBeNull();
    expect(validateStaffFile(file('nota.txt', 10, 'text/plain'))).toBeNull();
    expect(validateStaffFile(file('sem-extensao', 10, 'image/png'))).toBeNull();
    expect(validateStaffFile(file('planilha.xlsx', 10))).toBe(UPLOAD_TEXTS.localType);
    expect(validateStaffFile(file('vazio.pdf', 0))).toBe(UPLOAD_TEXTS.empty);
    expect(validateStaffFile(file('grande.pdf', ATTACHMENT_MAX_BYTES + 1))).toBe(
      UPLOAD_TEXTS.localTooLarge,
    );
    expect(validateStaffFile(file('limite.pdf', ATTACHMENT_MAX_BYTES))).toBeNull();
  });

  it('recusas do envio com mensagem própria, sem o texto da API', () => {
    const msg = (status: number, body: unknown = null) => {
      const f = classifyUploadError(error(status, body));
      return 'message' in f ? f.message : f.kind;
    };
    expect(msg(415, { code: 'ATTACHMENT_TYPE_NOT_ALLOWED', message: 'x' })).toBe(UPLOAD_TEXTS.type);
    expect(msg(422, { code: 'ATTACHMENT_INFECTED' })).toBe(UPLOAD_TEXTS.infected);
    expect(msg(413, { code: 'ATTACHMENT_TOO_LARGE', details: { maxBytes: 5 * 1024 * 1024 } })).toBe(
      'O arquivo passa do limite de 5 MB. Envie um arquivo menor.',
    );
    expect(msg(413, { code: 'ATTACHMENT_TOO_LARGE' })).toBe(
      'O arquivo passa do limite de tamanho. Envie um arquivo menor.',
    );
    expect(msg(409, { code: 'ATTACHMENT_LIMIT_REACHED', details: { max: 50 } })).toBe(
      'Esta denúncia já tem o máximo de 50 anexos da equipe.',
    );
    expect(msg(400, { code: 'ATTACHMENT_EMPTY' })).toBe(UPLOAD_TEXTS.empty);
    expect(msg(400, { code: 'ATTACHMENT_UPLOAD_INVALID' })).toBe(UPLOAD_TEXTS.invalid);
    expect(msg(503, { code: 'ANTIVIRUS_UNAVAILABLE' })).toBe(UPLOAD_TEXTS.antivirus);
    expect(msg(503, { code: 'ATTACHMENTS_BUSY' })).toBe(UPLOAD_TEXTS.busy);
    expect(msg(429)).toBe(UPLOAD_TEXTS.busy);
    expect(msg(503)).toBe(UPLOAD_TEXTS.unavailable);
    expect(msg(502)).toBe(UPLOAD_TEXTS.unavailable);
    expect(classifyUploadError(error(409, { code: 'REPORT_CLOSED' }))).toEqual({
      kind: 'closed',
      message: UPLOAD_TEXTS.closed,
    });
    expect(classifyUploadError(error(404))).toEqual({ kind: 'not-found' });
    expect(classifyUploadError(error(410, { code: 'REPORT_SHREDDED' }))).toEqual({
      kind: 'shredded',
    });
    expect(classifyUploadError(error(403))).toEqual({ kind: 'other' });
    expect(classifyUploadError(new Error('rede'))).toEqual({ kind: 'other' });
  });
});
