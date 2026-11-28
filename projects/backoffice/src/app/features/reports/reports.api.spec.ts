import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideAdminApiConfiguration } from '@canal/shared/api/admin';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { firstValueFrom } from 'rxjs';
import { NO_FILTERS } from './report-filters';
import { PAGE_SIZE, ReportsApi } from './reports.api';

/** Caixa e detalhe pelo cliente gerado (REP-03 e REP-04; research R1 e R6). */
describe('ReportsApi', () => {
  const ID = '0193a7b0-0000-7000-8000-000000000001';
  let http: HttpTestingController;
  let api: ReportsApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAdminApiConfiguration('api:'),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(ReportsApi);
  });
  afterEach(() => http.verify());

  it('lista: página de 50, sem filtros nem cursor quando vazios; o 400 do cursor fica com a tela', async () => {
    expect(PAGE_SIZE).toBe(50);
    const result = firstValueFrom(api.list(NO_FILTERS));
    const req = http.expectOne((r) => r.url === 'api:/api/admin/v1/reports');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual(['limit']);
    expect(req.request.params.get('limit')).toBe('50');
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([400]);
    req.flush({ items: [], nextCursor: null });
    expect(await result).toEqual({ items: [], nextCursor: null });
  });

  it('lista: manda só os filtros presentes, "me" e "true", e o cursor', () => {
    api
      .list(
        { status: 'RECEIVED', categoryId: null, priority: 'HIGH', mine: true, overdue: true },
        'SIMULADA.x',
      )
      .subscribe();
    const req = http.expectOne((r) => r.url === 'api:/api/admin/v1/reports');
    const p = req.request.params;
    expect(p.get('status')).toBe('RECEIVED');
    expect(p.get('priority')).toBe('HIGH');
    expect(p.get('assignedTo')).toBe('me');
    expect(p.get('overdue')).toBe('true');
    expect(p.get('after')).toBe('SIMULADA.x');
    expect(p.has('categoryId')).toBe(false);
    req.flush({ items: [], nextCursor: null });
  });

  it('lista: manda o categoryId (feature 012)', () => {
    api.list({ ...NO_FILTERS, categoryId: '0193a7b0-0000-7000-8000-000000000901' }).subscribe();
    const req = http.expectOne((r) => r.url === 'api:/api/admin/v1/reports');
    expect(req.request.params.get('categoryId')).toBe('0193a7b0-0000-7000-8000-000000000901');
    req.flush({ items: [], nextCursor: null });
  });

  it('categorias para o filtro (feature 012): a lista inteira, erros com a base do backoffice', async () => {
    const categories = [
      { id: '0193a7b0-0000-7000-8000-000000000901', code: 'X', name: 'Vazamento', active: false },
    ];
    const result = firstValueFrom(api.categories());
    const req = http.expectOne('api:/api/admin/v1/report-categories');
    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([]);
    req.flush(categories);
    expect(await result).toEqual(categories);
  });

  it('detalhe: pede o id; 400, 404 e 410 ficam com a tela', () => {
    api.detail(ID).subscribe();
    const req = http.expectOne(`api:/api/admin/v1/reports/${ID}`);
    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([400, 404, 410]);
    req.flush({});
  });
});
