import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideAdminApiConfiguration } from '@canal/shared/api/admin';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { firstValueFrom } from 'rxjs';
import { UsersApi } from './users.api';

/** Rotas de equipe pelo cliente gerado (USERS-02 a USERS-06, research R1 e R5). */
describe('UsersApi', () => {
  const ID = '0193a7b0-0000-7000-8000-000000000001';
  const USER = {
    id: ID,
    name: 'Ana',
    email: 'ana@x.test',
    roles: ['ANALYST'],
    status: 'ACTIVE',
    mfaEnabled: true,
    passwordChangeRequired: false,
    lastLoginAt: null,
    createdAt: '2026-11-28T12:00:00.000Z',
    updatedAt: '2026-11-28T12:00:00.000Z',
  };
  let http: HttpTestingController;
  let api: UsersApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAdminApiConfiguration('api:'),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(UsersApi);
  });
  afterEach(() => http.verify());

  const handled = (req: {
    request: { context: { get: (t: typeof API_CALLER_HANDLES) => readonly number[] } };
  }) => req.request.context.get(API_CALLER_HANDLES);

  it('lista: página de 50, filtros e cursor só quando informados', async () => {
    const first = firstValueFrom(api.list({ status: null, role: null }));
    const req = http.expectOne((r) => r.url === 'api:/api/admin/v1/users');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('limit')).toBe('50');
    expect(req.request.params.has('status')).toBe(false);
    expect(req.request.params.has('after')).toBe(false);
    req.flush({ items: [USER], nextCursor: 'c1' });
    expect((await first).nextCursor).toBe('c1');

    api.list({ status: 'BLOCKED', role: 'DPO' }, 'c1').subscribe();
    const next = http.expectOne((r) => r.url === 'api:/api/admin/v1/users');
    expect(next.request.params.get('status')).toBe('BLOCKED');
    expect(next.request.params.get('role')).toBe('DPO');
    expect(next.request.params.get('after')).toBe('c1');
    next.flush({ items: [], nextCursor: null });
  });

  it('cadastro: POST com o corpo do contrato; 409 tratado pela tela', async () => {
    const created = firstValueFrom(
      api.create({ name: 'Ana', email: 'ana@x.test', roles: ['ANALYST'] }),
    );
    const req = http.expectOne('api:/api/admin/v1/users');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'Ana', email: 'ana@x.test', roles: ['ANALYST'] });
    expect(handled(req)).toEqual([409]);
    req.flush(
      { user: USER, temporaryPassword: 'x'.repeat(20) },
      { status: 201, statusText: 'Created' },
    );
    expect((await created).user.id).toBe(ID);
  });

  it('ações sobre uma pessoa: caminhos, corpos e status tratados pela tela', () => {
    api.get(ID).subscribe();
    const get = http.expectOne(`api:/api/admin/v1/users/${ID}`);
    expect(get.request.method).toBe('GET');
    expect(handled(get)).toEqual([404]);
    get.flush(USER);

    api.updateName(ID, 'Ana Maria').subscribe();
    const name = http.expectOne(`api:/api/admin/v1/users/${ID}`);
    expect(name.request.method).toBe('PATCH');
    expect(name.request.body).toEqual({ name: 'Ana Maria' });
    expect(handled(name)).toEqual([404]);
    name.flush(USER);

    api.changeStatus(ID, 'DISABLED').subscribe();
    const status = http.expectOne(`api:/api/admin/v1/users/${ID}/status`);
    expect(status.request.method).toBe('PUT');
    expect(status.request.body).toEqual({ status: 'DISABLED' });
    expect(handled(status)).toEqual([409, 404]);
    status.flush(USER);

    api.changeRoles(ID, ['DPO', 'AUDITOR']).subscribe();
    const roles = http.expectOne(`api:/api/admin/v1/users/${ID}/roles`);
    expect(roles.request.method).toBe('PUT');
    expect(roles.request.body).toEqual({ roles: ['DPO', 'AUDITOR'] });
    expect(handled(roles)).toEqual([409, 404]);
    roles.flush(USER);

    api.resetMfa(ID).subscribe();
    const mfa = http.expectOne(`api:/api/admin/v1/users/${ID}/mfa-reset`);
    expect(mfa.request.method).toBe('POST');
    expect(handled(mfa)).toEqual([404]);
    mfa.flush('', { status: 204, statusText: 'No Content' });
  });
});
