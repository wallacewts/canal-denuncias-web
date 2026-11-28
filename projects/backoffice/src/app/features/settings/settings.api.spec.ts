import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideAdminApiConfiguration } from '@canal/shared/api/admin';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { firstValueFrom } from 'rxjs';
import { SettingsApi } from './settings.api';
import { setting } from './settings.testing';

/** Parâmetros pelo cliente gerado (CAT-03, research R1 e R4). */
describe('SettingsApi', () => {
  let http: HttpTestingController;
  let api: SettingsApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAdminApiConfiguration('api:'),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(SettingsApi);
  });
  afterEach(() => http.verify());

  it('lista sem tratar erros na tela (FR-016: 403 e 500 seguem a base de erros)', async () => {
    const result = firstValueFrom(api.list());
    const req = http.expectOne('api:/api/admin/v1/settings');
    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([]);
    req.flush([setting()]);
    expect((await result)[0].key).toBe('sla.triageHours');
  });

  it('altera só a chave pedida com { value } e trata 400, 403 e 404 na tela', async () => {
    const result = firstValueFrom(api.update('sla.triageHours', 48));
    const req = http.expectOne('api:/api/admin/v1/settings/sla.triageHours');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ value: 48 });
    expect([...req.request.context.get(API_CALLER_HANDLES)].sort()).toEqual([400, 403, 404]);
    req.flush(setting({ value: 48 }));
    expect((await result).value).toBe(48);
  });
});
