import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { NotificationService, provideApi, ReporterSession } from '@canal/shared';
import { PORTAL_API_POLICY } from '../../api-policy';
import { ReporterAccess } from './reporter-access';

const CLOSE = '/api/public/v1/tracking/sessions/current';

describe('ReporterAccess (ciclo de vida do acesso do denunciante)', () => {
  let access: ReporterAccess;
  let session: ReporterSession;
  let navigate: ReturnType<typeof vi.spyOn>;
  let httpTesting: HttpTestingController;
  const notifications = { error: vi.fn(), success: vi.fn() };
  const NOW = new Date('2026-11-28T12:00:00.000Z');
  const in15 = () => new Date(Date.now() + 15 * 60_000);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    notifications.error.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideApi({ apiBaseUrl: '/api' }, PORTAL_API_POLICY),
        provideHttpClientTesting(),
        { provide: NotificationService, useValue: notifications },
      ],
    });
    access = TestBed.inject(ReporterAccess);
    httpTesting = TestBed.inject(HttpTestingController);
    session = TestBed.inject(ReporterSession);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  afterEach(() => {
    httpTesting.verify();
    access.ngOnDestroy();
    vi.useRealTimers();
  });

  it('abrir guarda token e expiração na sessão do denunciante', () => {
    access.open('t', in15());
    expect(session.token()).toBe('t');
    expect(session.expiresAt()).toEqual(in15());
    expect(access.active()).toBe(true);
    expect(access.expiringSoon()).toBe(false);
  });

  it('avisa 2 minutos antes e encerra aos 15, com a mensagem de acesso terminado', () => {
    access.open('t', in15());
    vi.advanceTimersByTime(13 * 60_000 - 1);
    expect(access.expiringSoon()).toBe(false);
    vi.advanceTimersByTime(1);
    expect(access.expiringSoon()).toBe(true);
    expect(access.minutesLeft()).toBe(2);
    vi.advanceTimersByTime(2 * 60_000);
    expect(session.token()).toBeNull();
    expect(access.active()).toBe(false);
    expect(access.expiringSoon()).toBe(false);
    expect(navigate).toHaveBeenCalledWith('/consultar', { replaceUrl: true });
    expect(access.consumeEndReason()).toBe('expired');
    httpTesting.expectNone(CLOSE);
  });

  it('com menos de 2 minutos restantes, o aviso aparece na hora', () => {
    access.open('t', new Date(Date.now() + 60_000));
    expect(access.expiringSoon()).toBe(true);
    expect(access.minutesLeft()).toBe(1);
  });

  it.each([
    ['logout', 'logout'],
    ['unauthorized', 'expired'],
  ] as const)(
    'encerrar por %s limpa tudo, navega com replaceUrl e registra o motivo',
    (reason, expected) => {
      access.open('t', in15());
      access.end(reason);
      httpTesting.match(CLOSE).forEach((r) => r.flush(null, { status: 204, statusText: 'OK' }));
      expect(session.token()).toBeNull();
      expect(navigate).toHaveBeenCalledWith('/consultar', { replaceUrl: true });
      expect(access.consumeEndReason()).toBe(expected);
      expect(access.consumeEndReason()).toBeNull();
      vi.advanceTimersByTime(20 * 60_000);
      expect(navigate).toHaveBeenCalledTimes(1);
    },
  );

  it('"Sair" pede o encerramento no servidor com o Bearer antes de limpar a memória', async () => {
    access.open('token-que-sai', in15());
    await vi.dynamicImportSettled();
    access.end('logout');
    const req = httpTesting.expectOne(CLOSE);
    expect(req.request.method).toBe('DELETE');
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-que-sai');
    expect(req.request.credentials).toBe('omit');
    expect(req.request.body).toBeNull();
    expect(session.token()).toBeNull();
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it.each([
    [0, 'falha de rede'],
    [401, '401'],
    [503, '503 sem code'],
  ])('falha %i (%s) no encerramento não impede a saída nem mostra mensagem', async (status) => {
    access.open('t', in15());
    await vi.dynamicImportSettled();
    access.end('logout');
    const req = httpTesting.expectOne(CLOSE);
    if (status === 0) req.error(new ProgressEvent('error'));
    else req.flush({ statusCode: status }, { status, statusText: 'Erro' });
    expect(session.token()).toBeNull();
    expect(access.consumeEndReason()).toBe('logout');
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(notifications.error).not.toHaveBeenCalled();
  });

  it('401 de outra chamada não chama o encerramento no servidor (a credencial já não vale)', () => {
    access.open('t', in15());
    access.end('unauthorized');
    httpTesting.expectNone(CLOSE);
  });

  it('dois encerramentos seguidos não repetem a navegação nem trocam o motivo', async () => {
    access.open('t', in15());
    await vi.dynamicImportSettled();
    access.end('logout');
    httpTesting.expectOne(CLOSE).flush(null, { status: 204, statusText: 'OK' });
    access.end('unauthorized');
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(access.consumeEndReason()).toBe('logout');
  });

  it('resposta de outra geração de acesso é descartada', async () => {
    access.open('t', in15());
    await vi.dynamicImportSettled();
    const generation = access.generation();
    expect(access.isCurrent(generation)).toBe(true);
    access.end('logout');
    httpTesting.expectOne(CLOSE).flush(null, { status: 204, statusText: 'OK' });
    expect(access.isCurrent(generation)).toBe(false);
    access.open('t2', in15());
    expect(access.isCurrent(generation)).toBe(false);
  });

  it('página restaurada do cache de navegação (pageshow persistido) encerra o acesso, também no servidor', async () => {
    access.open('t', in15());
    await vi.dynamicImportSettled();
    const event = new Event('pageshow') as PageTransitionEvent;
    Object.defineProperty(event, 'persisted', { value: true });
    window.dispatchEvent(event);
    expect(httpTesting.expectOne(CLOSE).request.headers.get('Authorization')).toBe('Bearer t');
    expect(session.token()).toBeNull();
    expect(access.consumeEndReason()).toBe('expired');
  });

  it('pageshow sem persisted não encerra', () => {
    access.open('t', in15());
    window.dispatchEvent(new Event('pageshow'));
    expect(session.token()).toBe('t');
  });
});
