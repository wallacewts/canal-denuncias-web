import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideAdminApiConfiguration } from '@canal/shared/api/admin';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { firstValueFrom } from 'rxjs';
import { AuditApi, PAGE_SIZE } from './audit.api';
import { NO_AUDIT_FILTERS } from './audit-filters';

/** Trilha pelo cliente gerado (AUDIT-06 e AUDIT-07; research R4 e R7). */
describe('AuditApi', () => {
  let http: HttpTestingController;
  let api: AuditApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAdminApiConfiguration('api:'),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(AuditApi);
  });
  afterEach(() => http.verify());

  it('lista: página de 50, sem filtros vazios; o 400 fica com a tela', async () => {
    expect(PAGE_SIZE).toBe(50);
    const result = firstValueFrom(api.list(NO_AUDIT_FILTERS));
    const req = http.expectOne((r) => r.url === 'api:/api/admin/v1/audit-logs');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual(['limit']);
    expect(req.request.params.get('limit')).toBe('50');
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([400]);
    req.flush({ items: [], nextCursor: null });
    expect(await result).toEqual({ items: [], nextCursor: null });
  });

  it('lista: manda os filtros presentes, o período em ISO e o cursor', () => {
    const actor = '0193a7b0-0000-7000-8000-0000000000a2';
    api
      .list(
        {
          actorUserId: actor,
          action: 'REPORT_VIEWED',
          resourceType: 'report',
          resourceId: 'abc-1',
          from: '2026-11-20',
          to: '2026-11-21',
        },
        'SIMULADA.42',
      )
      .subscribe();
    const req = http.expectOne((r) => r.url === 'api:/api/admin/v1/audit-logs');
    const p = req.request.params;
    expect(p.get('actorUserId')).toBe(actor);
    expect(p.get('action')).toBe('REPORT_VIEWED');
    expect(p.get('resourceType')).toBe('report');
    expect(p.get('resourceId')).toBe('abc-1');
    expect(p.get('from')).toBe(new Date(2026, 10, 20).toISOString());
    expect(p.get('to')).toBe(new Date(2026, 10, 21, 23, 59, 59, 999).toISOString());
    expect(p.get('after')).toBe('SIMULADA.42');
    req.flush({ items: [], nextCursor: null });
  });

  it('verificação: POST sem corpo, erros pelo tratamento global', async () => {
    const result = firstValueFrom(api.verify());
    const req = http.expectOne('api:/api/admin/v1/audit-logs/verification');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([]);
    const body = { ok: true, checked: 3, firstBrokenId: null, anchoredAt: null };
    req.flush(body);
    expect(await result).toEqual(body);
  });
});
