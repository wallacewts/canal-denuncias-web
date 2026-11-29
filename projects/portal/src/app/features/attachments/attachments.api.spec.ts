import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NotificationService, provideApi, ReporterSession } from '@canal/shared';
import { firstValueFrom } from 'rxjs';
import { PORTAL_API_POLICY } from '../../api-policy';
import { ReporterAccess } from '../tracking/reporter-access';
import { AttachmentsApi } from './attachments.api';

const ATTACHMENT = {
  id: 'Ab-cdEfGhIjKlMnOpQrSt_',
  name: 'anexo-1.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 8,
  author: 'REPORTER',
  messageId: null,
  sentOn: '2026-11-28',
};
const MESSAGE_ID = 'Zz-cdEfGhIjKlMnOpQrSt_';

describe('AttachmentsApi (cliente gerado dos anexos)', () => {
  let api: AttachmentsApi;
  let httpTesting: HttpTestingController;
  const notifications = { error: vi.fn(), success: vi.fn() };
  const access = { end: vi.fn() };

  beforeEach(() => {
    notifications.error.mockReset();
    access.end.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideApi({ apiBaseUrl: '/api' }, PORTAL_API_POLICY),
        provideHttpClientTesting(),
        { provide: NotificationService, useValue: notifications },
        { provide: ReporterAccess, useValue: access },
      ],
    });
    api = TestBed.inject(AttachmentsApi);
    httpTesting = TestBed.inject(HttpTestingController);
    TestBed.inject(ReporterSession).start('token-do-acompanhamento', new Date(Date.now() + 60_000));
  });

  afterEach(() => httpTesting.verify());

  it('envia um arquivo por requisição em multipart, com a credencial do acompanhamento', async () => {
    const file = new File(['%PDF-1.4'], 'relatorio-secreto.pdf', { type: 'application/pdf' });
    const result = firstValueFrom(api.upload(file));
    const req = httpTesting.expectOne('/api/public/v1/me/attachments');
    expect(req.request.method).toBe('POST');
    expect(req.request.urlWithParams).not.toContain('relatorio');
    const body = req.request.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect((body.get('file') as File).name).toBe('relatorio-secreto.pdf');
    expect(body.has('messageId')).toBe(false);
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-do-acompanhamento');
    req.flush(ATTACHMENT, { status: 201, statusText: 'Created' });
    expect(await result).toEqual(ATTACHMENT);
  });

  it('liga o anexo à mensagem e usa a credencial informada (wizard) no lugar da sessão', async () => {
    const file = new File(['x'], 'a.txt', { type: 'text/plain' });
    const result = firstValueFrom(
      api.upload(file, { messageId: MESSAGE_ID, bearer: 'token-do-wizard' }),
    );
    const req = httpTesting.expectOne('/api/public/v1/me/attachments');
    expect((req.request.body as FormData).get('messageId')).toBe(MESSAGE_ID);
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-do-wizard');
    req.flush({ ...ATTACHMENT, messageId: MESSAGE_ID }, { status: 201, statusText: 'Created' });
    expect((await result).messageId).toBe(MESSAGE_ID);
  });

  it.each([400, 409, 413, 415, 422, 429, 500, 503])(
    'recusa %i do envio fica com a tela (sem mensagem padrão)',
    async (status) => {
      const result = firstValueFrom(api.upload(new File(['x'], 'a.txt'))).catch((e: unknown) => e);
      httpTesting
        .expectOne('/api/public/v1/me/attachments')
        .flush({ statusCode: status }, { status, statusText: 'X' });
      await result;
      expect(notifications.error).not.toHaveBeenCalled();
    },
  );

  it('401 com a credencial do wizard não encerra o acompanhamento', async () => {
    const result = firstValueFrom(
      api.upload(new File(['x'], 'a.txt'), { bearer: 'token-do-wizard' }),
    ).catch((e: unknown) => e);
    httpTesting
      .expectOne('/api/public/v1/me/attachments')
      .flush({ statusCode: 401 }, { status: 401, statusText: 'X' });
    await result;
    expect(access.end).not.toHaveBeenCalled();
  });

  it('401 no acompanhamento segue o encerramento do acesso', async () => {
    const result = firstValueFrom(api.upload(new File(['x'], 'a.txt'))).catch((e: unknown) => e);
    httpTesting
      .expectOne('/api/public/v1/me/attachments')
      .flush({ statusCode: 401 }, { status: 401, statusText: 'X' });
    await result;
    expect(access.end).toHaveBeenCalledWith('unauthorized');
  });

  it('lista validada e falha sem mensagem padrão', async () => {
    const ok = firstValueFrom(api.list());
    httpTesting.expectOne('/api/public/v1/me/attachments').flush({ items: [ATTACHMENT] });
    expect(await ok).toEqual([ATTACHMENT]);

    const failed = firstValueFrom(api.list()).catch((e: unknown) => e);
    httpTesting
      .expectOne('/api/public/v1/me/attachments')
      .flush({ statusCode: 503 }, { status: 503, statusText: 'X' });
    await failed;
    expect(notifications.error).not.toHaveBeenCalled();
  });

  it('baixa o conteúdo como Blob pelo id, sem nada além do id na URL', async () => {
    const result = firstValueFrom(api.download(ATTACHMENT.id));
    const req = httpTesting.expectOne(`/api/public/v1/me/attachments/${ATTACHMENT.id}/content`);
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['%PDF-1.4']));
    expect(await (await result).text()).toBe('%PDF-1.4');
  });

  it('abre o acesso do wizard sem Bearer e encerra com a credencial dele, sem mensagem padrão', async () => {
    const token = 'q3V9yJ1x_Ab-cdEfGhIjKlMnOpQrStUvWxYz0123456';
    const opened = firstValueFrom(api.openUploadAccess('DV-AB12C-3DE45', 'CHAVE'));
    const open = httpTesting.expectOne('/api/public/v1/tracking/sessions');
    expect(open.request.body).toEqual({ protocol: 'DV-AB12C-3DE45', accessKey: 'CHAVE' });
    expect(open.request.headers.has('Authorization')).toBe(false);
    open.flush({ token, expiresAt: '2026-11-28T12:15:00.000Z' });
    expect(await opened).toBe(token);
    expect(TestBed.inject(ReporterSession).token()).toBe('token-do-acompanhamento');

    const closed = firstValueFrom(api.closeUploadAccess(token)).catch((e: unknown) => e);
    const close = httpTesting.expectOne('/api/public/v1/tracking/sessions/current');
    expect(close.request.method).toBe('DELETE');
    expect(close.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    close.flush({ statusCode: 401 }, { status: 401, statusText: 'X' });
    await closed;
    expect(notifications.error).not.toHaveBeenCalled();
    expect(access.end).not.toHaveBeenCalled();

    const failed = firstValueFrom(api.openUploadAccess('P', 'K')).catch((e: unknown) => e);
    httpTesting
      .expectOne('/api/public/v1/tracking/sessions')
      .flush({ statusCode: 503 }, { status: 503, statusText: 'X' });
    await failed;
    expect(notifications.error).not.toHaveBeenCalled();
  });
});
