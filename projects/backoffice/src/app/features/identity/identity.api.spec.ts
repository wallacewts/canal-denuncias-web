import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideAdminApiConfiguration } from '@canal/shared/api/admin';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { firstValueFrom } from 'rxjs';
import { IdentityApi, REVEAL_QUEUE_PAGE_SIZE } from './identity.api';
import { NOW, queueItem, revealSummary, revealed } from './identity.testing';

/** Revelação da identidade pelo cliente gerado (feature 015, research R3, R9 e R11). */
describe('IdentityApi', () => {
  const REPORT = '0193a7b0-0000-7000-8000-000000000003';
  const REQ = '0193a7b0-0000-7000-8004-000000000003';
  const ROOT = 'api:/api/admin/v1';
  const DATE = { Date: new Date(NOW).toUTCString() };
  let http: HttpTestingController;
  let api: IdentityApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAdminApiConfiguration('api:'),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(IdentityApi);
  });
  afterEach(() => http.verify());

  it('pedidos da denúncia com a hora da API; a tela trata 400, 404 e 410', async () => {
    const result = firstValueFrom(api.requests(REPORT));
    const req = http.expectOne(`${ROOT}/reports/${REPORT}/identity-reveal-requests`);
    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([400, 404, 410]);
    req.flush({ items: [revealSummary()] }, { headers: DATE });
    expect(await result).toEqual({ items: [revealSummary()], serverNow: NOW });
  });

  it('sem Date, a hora local', async () => {
    const before = Date.now();
    const result = firstValueFrom(api.requests(REPORT));
    http.expectOne(`${ROOT}/reports/${REPORT}/identity-reveal-requests`).flush({ items: [] });
    expect((await result).serverNow).toBeGreaterThanOrEqual(before);
  });

  it('pedido com a justificativa; a tela trata 400, 404, 409 e 410', async () => {
    const result = firstValueFrom(api.request(REPORT, 'x'.repeat(60)));
    const req = http.expectOne(`${ROOT}/reports/${REPORT}/identity-reveal-requests`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ justification: 'x'.repeat(60) });
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([400, 404, 409, 410]);
    req.flush(revealSummary(), { status: 201, statusText: 'Created' });
    expect(await result).toEqual(revealSummary());
  });

  it('identidade com a hora da API; a tela trata 403, 404, 410 e 503', async () => {
    const result = firstValueFrom(api.identity(REQ));
    const req = http.expectOne(`${ROOT}/identity-reveal-requests/${REQ}/identity`);
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([403, 404, 410, 503]);
    req.flush(revealed(), { headers: DATE });
    expect(await result).toEqual({ identity: revealed(), serverNow: NOW });
  });

  it('fila com status, limite e cursor; a tela trata 400', async () => {
    const result = firstValueFrom(api.queue({ status: 'PENDING', after: 'c1' }));
    const req = http.expectOne(
      (r) => r.url === `${ROOT}/identity-reveal-requests` && r.method === 'GET',
    );
    expect(req.request.params.get('status')).toBe('PENDING');
    expect(req.request.params.get('after')).toBe('c1');
    expect(req.request.params.get('limit')).toBe(String(REVEAL_QUEUE_PAGE_SIZE));
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([400]);
    req.flush({ items: [queueItem(1)], nextCursor: null });
    expect((await result).items).toEqual([queueItem(1)]);
  });

  it('fila sem filtro nem cursor não manda os parâmetros', () => {
    api.queue({ status: null, after: null }).subscribe();
    const req = http.expectOne((r) => r.url === `${ROOT}/identity-reveal-requests`);
    expect(req.request.params.has('status')).toBe(false);
    expect(req.request.params.has('after')).toBe(false);
    req.flush({ items: [], nextCursor: null });
  });

  it('aprovar e rejeitar; a tela trata 403, 404, 409 e 410', async () => {
    const approved = firstValueFrom(api.approve(REQ));
    const a = http.expectOne(`${ROOT}/identity-reveal-requests/${REQ}/approval`);
    expect(a.request.method).toBe('POST');
    expect(a.request.context.get(API_CALLER_HANDLES)).toEqual([403, 404, 409, 410]);
    a.flush(revealSummary({ status: 'APPROVED', requestedByMe: false }));
    expect((await approved).status).toBe('APPROVED');
    api.reject(REQ).subscribe();
    const r = http.expectOne(`${ROOT}/identity-reveal-requests/${REQ}/rejection`);
    expect(r.request.method).toBe('POST');
    r.flush(revealSummary({ status: 'REJECTED', requestedByMe: false }));
  });

  it('janela dos parâmetros; falha vira null sem aviso do errorInterceptor', async () => {
    const minutes = firstValueFrom(api.windowMinutes());
    const req = http.expectOne(`${ROOT}/settings`);
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([403, 404, 500, 502, 503, 504]);
    req.flush([
      {
        key: 'sla.triageHours',
        value: 72,
        unit: 'HOURS',
        min: 1,
        max: 9,
        editable: false,
        updatedAt: '',
      },
      {
        key: 'identityReveal.windowMinutes',
        value: 45,
        unit: 'MINUTES',
        min: 5,
        max: 1440,
        editable: false,
        updatedAt: '',
      },
    ]);
    expect(await minutes).toBe(45);
    const failed = firstValueFrom(api.windowMinutes());
    http.expectOne(`${ROOT}/settings`).flush(null, { status: 503, statusText: 'x' });
    expect(await failed).toBeNull();
  });
});
