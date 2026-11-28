import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideAdminApiConfiguration } from '@canal/shared/api/admin';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { firstValueFrom } from 'rxjs';
import { SessionsApi } from './sessions.api';

/** Sessões da própria pessoa pelo cliente gerado (AUTH-02, research R7). */
describe('SessionsApi', () => {
  const ID = 'a'.repeat(32);
  let http: HttpTestingController;
  let api: SessionsApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAdminApiConfiguration('api:'),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(SessionsApi);
  });
  afterEach(() => http.verify());

  it('lista as sessões sem tratar erros na tela', async () => {
    const result = firstValueFrom(api.list());
    const req = http.expectOne('api:/api/admin/v1/me/sessions');
    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([]);
    req.flush([]);
    expect(await result).toEqual([]);
  });

  it('encerra pelo id público, trata 400 e 404 na tela e completa no 204', async () => {
    const result = firstValueFrom(api.revoke(ID), { defaultValue: 'done' });
    const req = http.expectOne(`api:/api/admin/v1/me/sessions/${ID}`);
    expect(req.request.method).toBe('DELETE');
    expect([...req.request.context.get(API_CALLER_HANDLES)].sort()).toEqual([400, 404]);
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(await result).toBeUndefined();
  });
});
