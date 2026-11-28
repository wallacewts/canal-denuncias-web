import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideAdminApiConfiguration } from '@canal/shared/api/admin';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { firstValueFrom } from 'rxjs';
import { CategoriesApi } from './categories.api';
import { category } from './categories.testing';

/** Categorias administrativas pelo cliente gerado (CAT-02, research R1 e R6). */
describe('CategoriesApi', () => {
  let http: HttpTestingController;
  let api: CategoriesApi;
  const handled = (req: {
    request: { context: { get: (t: typeof API_CALLER_HANDLES) => readonly number[] } };
  }) => [...req.request.context.get(API_CALLER_HANDLES)].sort();

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAdminApiConfiguration('api:'),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(CategoriesApi);
  });
  afterEach(() => http.verify());

  it('lista todas, sem tratar erros na tela', async () => {
    const result = firstValueFrom(api.list());
    const req = http.expectOne('api:/api/admin/v1/categories');
    expect(req.request.method).toBe('GET');
    expect(handled(req)).toEqual([]);
    req.flush([category()]);
    expect(await result).toHaveLength(1);
  });

  it('cria com o corpo dado e trata 400 e 409 na tela', async () => {
    const result = firstValueFrom(api.create({ code: 'NOVA', name: 'Nova', sortOrder: 5 }));
    const req = http.expectOne('api:/api/admin/v1/categories');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ code: 'NOVA', name: 'Nova', sortOrder: 5 });
    expect(handled(req)).toEqual([400, 409]);
    req.flush(category({ code: 'NOVA' }));
    expect((await result).code).toBe('NOVA');
  });

  it('edita só os campos enviados (inclusive description null) e trata 400 e 404', async () => {
    const id = category().id;
    const result = firstValueFrom(api.update(id, { description: null }));
    const req = http.expectOne(`api:/api/admin/v1/categories/${id}`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ description: null });
    expect(handled(req)).toEqual([400, 404]);
    req.flush(category({ description: null }));
    expect((await result).description).toBeNull();
  });
});
