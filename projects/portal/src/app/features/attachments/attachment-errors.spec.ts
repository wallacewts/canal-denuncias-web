import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { classifyUploadError, uploadFailureText } from './attachment-errors';

const error = (status: number, body: unknown = null, headers: Record<string, string> = {}) =>
  new HttpErrorResponse({ status, error: body, headers: new HttpHeaders(headers) });
const coded = (status: number, code: string, details?: Record<string, number>) =>
  error(status, {
    statusCode: status,
    code,
    message: 'texto da API',
    ...(details ? { details } : {}),
  });

describe('recusas do envio de anexo (R5)', () => {
  it.each([
    [coded(415, 'ATTACHMENT_TYPE_NOT_ALLOWED'), 'type'],
    [coded(422, 'ATTACHMENT_INFECTED'), 'infected'],
    [coded(413, 'ATTACHMENT_TOO_LARGE', { maxBytes: 10_485_760 }), 'too-large'],
    [error(413, '<html>413 Request Entity Too Large</html>'), 'too-large'],
    [coded(400, 'ATTACHMENT_EMPTY'), 'empty'],
    [coded(400, 'ATTACHMENT_UPLOAD_INVALID'), 'invalid'],
    [coded(400, 'ATTACHMENT_MESSAGE_INVALID'), 'invalid'],
    [coded(409, 'ATTACHMENT_LIMIT_REACHED', { max: 7 }), 'limit'],
    [coded(409, 'REPORT_CLOSED'), 'closed'],
    [coded(429, 'TOO_MANY_ATTACHMENTS'), 'rate-limited'],
    [coded(503, 'ATTACHMENTS_BUSY'), 'busy'],
    [coded(503, 'ANTIVIRUS_UNAVAILABLE'), 'antivirus'],
    [error(503), 'unavailable'],
    [error(500), 'unavailable'],
    [error(401), 'unavailable'],
    [error(0), 'unavailable'],
    [new Error('qualquer'), 'unavailable'],
  ])('classifica %#', (input, reason) => {
    expect(classifyUploadError(input).reason).toBe(reason);
  });

  it('o limite usa o máximo informado pela API', () => {
    const failure = classifyUploadError(coded(409, 'ATTACHMENT_LIMIT_REACHED', { max: 7 }));
    expect(uploadFailureText(failure)).toBe('A denúncia já tem o máximo de 7 anexos.');
    expect(uploadFailureText(classifyUploadError(coded(409, 'ATTACHMENT_LIMIT_REACHED')))).toBe(
      'A denúncia já tem o máximo de anexos permitido.',
    );
  });

  it('o 429 usa a espera do Retry-After, em minutos', () => {
    const failure = classifyUploadError(
      error(429, { code: 'TOO_MANY_ATTACHMENTS' }, { 'Retry-After': '600' }),
    );
    expect(uploadFailureText(failure)).toBe(
      'Muitos anexos em pouco tempo. Aguarde 10 minutos e tente de novo.',
    );
  });

  it('nenhum texto repete o texto da API', () => {
    for (const status of [400, 409, 413, 415, 422, 429, 503]) {
      expect(uploadFailureText(classifyUploadError(coded(status, 'X')))).not.toContain(
        'texto da API',
      );
    }
  });

  it('textos fixos', () => {
    const text = (e: unknown) => uploadFailureText(classifyUploadError(e));
    expect(text(coded(415, 'ATTACHMENT_TYPE_NOT_ALLOWED'))).toBe(
      'O conteúdo do arquivo não é PDF, PNG, JPEG ou texto (ou é um PDF protegido por senha).',
    );
    expect(text(coded(422, 'ATTACHMENT_INFECTED'))).toBe(
      'O antivírus encontrou uma ameaça neste arquivo, e ele não foi guardado.',
    );
    expect(text(error(413))).toBe('O arquivo passa de 10 MB.');
    expect(text(coded(400, 'ATTACHMENT_EMPTY'))).toBe('O arquivo está vazio.');
    expect(text(coded(400, 'X'))).toBe('O arquivo não pôde ser recebido. Tente de novo.');
    expect(text(coded(409, 'REPORT_CLOSED'))).toBe(
      'A denúncia foi encerrada e não aceita novos anexos.',
    );
    expect(text(coded(503, 'ATTACHMENTS_BUSY'))).toBe(
      'O canal está recebendo muitos arquivos agora. Tente de novo em instantes.',
    );
    expect(text(coded(503, 'ANTIVIRUS_UNAVAILABLE'))).toBe(
      'A verificação de vírus está indisponível agora. Tente de novo mais tarde.',
    );
    expect(text(error(503))).toBe('Não foi possível enviar o arquivo agora.');
  });
});
