import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideAdminApiConfiguration } from '@canal/shared/api/admin';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { firstValueFrom } from 'rxjs';
import { MONTHS, ReportingApi } from './reporting.api';
import { monthlyOf, summaryOf } from './reporting.testing';

/** Indicadores pelo cliente gerado (REPT-01 a REPT-03; R3 e R7). */
describe('ReportingApi', () => {
  const PERIOD = { from: '2026-01-01', to: '2026-01-31' };
  let http: HttpTestingController;
  let api: ReportingApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAdminApiConfiguration('api:'),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(ReportingApi);
  });
  afterEach(() => http.verify());

  it('resumo: from e to; o 400 do período fica com a tela', async () => {
    const result = firstValueFrom(api.summary(PERIOD));
    const req = http.expectOne((r) => r.url === 'api:/api/admin/v1/reporting/summary');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().sort()).toEqual(['from', 'to']);
    expect(req.request.params.get('from')).toBe('2026-01-01');
    expect(req.request.params.get('to')).toBe('2026-01-31');
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([400]);
    req.flush(summaryOf());
    expect((await result).total).toBe(42);
  });

  it('série: sempre 12 meses; erros pelo tratamento global', async () => {
    expect(MONTHS).toBe(12);
    const result = firstValueFrom(api.monthly());
    const req = http.expectOne((r) => r.url === 'api:/api/admin/v1/reporting/monthly');
    expect(req.request.params.get('months')).toBe('12');
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([]);
    req.flush(monthlyOf());
    expect((await result).items).toHaveLength(3);
  });

  it('exportação: período aplicado e o corpo como Blob', async () => {
    const result = firstValueFrom(api.exportCsv(PERIOD));
    const req = http.expectOne((r) => r.url === 'api:/api/admin/v1/reporting/export.csv');
    expect(req.request.params.get('from')).toBe('2026-01-01');
    expect(req.request.params.get('to')).toBe('2026-01-31');
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([400]);
    req.flush(new Blob(['﻿date,metric,group,count\r\n'], { type: 'text/csv' }));
    const blob = await result;
    expect(blob).toBeInstanceOf(Blob);
    expect(await blob.text()).toContain('date,metric,group,count');
  });
});
