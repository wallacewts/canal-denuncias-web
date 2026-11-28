import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NotificationService, provideApi, ReporterSession } from '@canal/shared';
import { firstValueFrom } from 'rxjs';
import { PORTAL_API_POLICY } from '../../api-policy';
import { TrackingApi } from './tracking.api';

const TOKEN = 'q3V9yJ1x_Ab-cdEfGhIjKlMnOpQrStUvWxYz0123456';

describe('TrackingApi (cliente gerado no acesso, no andamento e nas mensagens)', () => {
  let api: TrackingApi;
  let httpTesting: HttpTestingController;
  const notifications = { error: vi.fn(), success: vi.fn() };

  beforeEach(() => {
    notifications.error.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideApi({ apiBaseUrl: '/api' }, PORTAL_API_POLICY),
        provideHttpClientTesting(),
        { provide: NotificationService, useValue: notifications },
      ],
    });
    api = TestBed.inject(TrackingApi);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('abre o acesso com protocolo e chave só no corpo, sem Bearer e sem credenciais', async () => {
    const result = firstValueFrom(api.openAccess({ protocol: 'DV-AB12C-3DE45', accessKey: 'XQZ' }));
    const req = httpTesting.expectOne('/api/public/v1/tracking/sessions');
    expect(req.request.method).toBe('POST');
    expect(req.request.urlWithParams).toBe('/api/public/v1/tracking/sessions');
    expect(req.request.urlWithParams).not.toContain('XQZ');
    expect(req.request.body).toEqual({ protocol: 'DV-AB12C-3DE45', accessKey: 'XQZ' });
    expect(req.request.headers.has('Authorization')).toBe(false);
    expect(req.request.withCredentials).toBe(false);
    req.flush({ token: TOKEN, expiresAt: '2026-11-28T12:15:00.000Z' });
    expect(await result).toEqual({ token: TOKEN, expiresAt: new Date('2026-11-28T12:15:00.000Z') });
  });

  it.each([400, 401, 429])(
    'falha %i da consulta não mostra mensagem padrão (a tela mostra a própria)',
    async (status) => {
      const result = firstValueFrom(api.openAccess({ protocol: 'P', accessKey: 'K' })).catch(
        (e: unknown) => e,
      );
      httpTesting
        .expectOne('/api/public/v1/tracking/sessions')
        .flush(null, { status, statusText: 'Erro' });
      await result;
      expect(notifications.error).not.toHaveBeenCalled();
    },
  );

  it('503 sem code da consulta fica com a mensagem padrão', async () => {
    const result = firstValueFrom(api.openAccess({ protocol: 'P', accessKey: 'K' })).catch(
      (e: unknown) => e,
    );
    httpTesting
      .expectOne('/api/public/v1/tracking/sessions')
      .flush(
        { statusCode: 503, error: 'Service Unavailable', message: 'x', requestId: null },
        { status: 503, statusText: 'Erro' },
      );
    await result;
    expect(notifications.error).toHaveBeenCalledTimes(1);
    expect(notifications.error.mock.calls[0][0]).toContain('Algo deu errado do nosso lado');
  });

  it('andamento validado pelo contrato: resposta com campo a mais vira erro, sem dado na tela', async () => {
    TestBed.inject(ReporterSession).start(TOKEN, new Date(Date.now() + 60_000));
    const result = firstValueFrom(api.report()).catch((e: unknown) => e);
    httpTesting.expectOne('/api/public/v1/me/report').flush({ status: 'RECEIVED', name: 'XQZ' });
    expect(await result).toBeInstanceOf(Error);
  });

  it('rotas /me/* levam o Bearer do denunciante, sem credenciais', async () => {
    TestBed.inject(ReporterSession).start('token-x', new Date(Date.now() + 60_000));
    void firstValueFrom(api.report()).catch(() => undefined);
    void firstValueFrom(api.messages()).catch(() => undefined);
    void firstValueFrom(api.send('oi')).catch(() => undefined);
    const reqs = httpTesting.match((r) => r.url.startsWith('/api/public/v1/me/'));
    expect(reqs.map((r) => `${r.request.method} ${r.request.url}`)).toEqual([
      'GET /api/public/v1/me/report',
      'GET /api/public/v1/me/messages',
      'POST /api/public/v1/me/messages',
    ]);
    for (const r of reqs) {
      expect(r.request.headers.get('Authorization')).toBe('Bearer token-x');
      expect(r.request.withCredentials).toBe(false);
      r.flush(null, { status: 500, statusText: 'Erro' });
    }
  });

  it('mensagens validadas pelo contrato, na ordem da API; id fora do formato vira erro', async () => {
    TestBed.inject(ReporterSession).start(TOKEN, new Date(Date.now() + 60_000));
    const items = [
      { id: 'Ab-_0123456789abcdefgh', author: 'TEAM', body: 'Olá', sentOn: '2026-11-20' },
      { id: 'Zz9_Zz9_Zz9_Zz9_Zz9_Zz', author: 'REPORTER', body: 'Oi', sentOn: '2026-11-21' },
    ];
    const ok = firstValueFrom(api.messages());
    httpTesting.expectOne('/api/public/v1/me/messages').flush({ items });
    expect(await ok).toEqual(items);

    const bad = firstValueFrom(api.messagesOrNull());
    httpTesting
      .expectOne('/api/public/v1/me/messages')
      .flush({ items: [{ ...items[0], id: 'XQZ' }] });
    expect(await bad).toBeNull();
  });

  it('envio: texto só no corpo ({ body }), resposta 201 validada', async () => {
    TestBed.inject(ReporterSession).start(TOKEN, new Date(Date.now() + 60_000));
    const created = {
      id: 'Ab-_0123456789abcdefgh',
      author: 'REPORTER',
      body: 'XQZ',
      sentOn: '2026-11-28',
    };
    const result = firstValueFrom(api.send('XQZ'));
    const req = httpTesting.expectOne('/api/public/v1/me/messages');
    expect(req.request.method).toBe('POST');
    expect(req.request.urlWithParams).not.toContain('XQZ');
    expect(req.request.body).toEqual({ body: 'XQZ' });
    req.flush(created, { status: 201, statusText: 'Created' });
    expect(await result).toEqual(created);
  });

  it.each([400, 409, 429])(
    '%i no envio fica com a tela (sem a mensagem padrão)',
    async (status) => {
      TestBed.inject(ReporterSession).start('token-x', new Date(Date.now() + 60_000));
      const result = firstValueFrom(api.send('oi')).catch((e: unknown) => e);
      httpTesting
        .expectOne('/api/public/v1/me/messages')
        .flush(null, { status, statusText: 'Erro' });
      await result;
      expect(notifications.error).not.toHaveBeenCalled();
    },
  );

  it('503 sem code no envio fica com a mensagem padrão', async () => {
    TestBed.inject(ReporterSession).start('token-x', new Date(Date.now() + 60_000));
    const result = firstValueFrom(api.send('oi')).catch((e: unknown) => e);
    httpTesting
      .expectOne('/api/public/v1/me/messages')
      .flush(
        { statusCode: 503, error: 'Service Unavailable', message: 'x', requestId: null },
        { status: 503, statusText: 'Erro' },
      );
    await result;
    expect(notifications.error).toHaveBeenCalledTimes(1);
  });
});
