import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideAdminApiConfiguration } from '@canal/shared/api/admin';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { firstValueFrom } from 'rxjs';
import { NO_FILTERS } from '../reports/report-filters';
import { DashboardApi } from './dashboard.api';

/** Página de até 100 da caixa (REP-03) pelo cliente gerado (R2). */
describe('DashboardApi', () => {
  let http: HttpTestingController;
  let api: DashboardApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAdminApiConfiguration('api:'),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(DashboardApi);
  });
  afterEach(() => http.verify());

  it('atribuídas: limit=100 e assignedTo=me; erros seguem o tratamento global', async () => {
    const result = firstValueFrom(api.page({ ...NO_FILTERS, mine: true }));
    const req = http.expectOne((r) => r.url === 'api:/api/admin/v1/reports');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().sort()).toEqual(['assignedTo', 'limit']);
    expect(req.request.params.get('limit')).toBe('100');
    expect(req.request.params.get('assignedTo')).toBe('me');
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([]);
    req.flush({ items: [], nextCursor: null });
    expect(await result).toEqual({ items: [], nextCursor: null });
  });

  it('aguardando triagem e vencidas: só o filtro do cartão', () => {
    api.page({ ...NO_FILTERS, status: 'RECEIVED' }).subscribe();
    api.page({ ...NO_FILTERS, overdue: true }).subscribe();
    const [triage, overdue] = http.match((r) => r.url === 'api:/api/admin/v1/reports');
    expect(triage.request.params.keys().sort()).toEqual(['limit', 'status']);
    expect(triage.request.params.get('status')).toBe('RECEIVED');
    expect(overdue.request.params.keys().sort()).toEqual(['limit', 'overdue']);
    expect(overdue.request.params.get('overdue')).toBe('true');
    triage.flush({ items: [], nextCursor: null });
    overdue.flush({ items: [], nextCursor: null });
  });
});
