import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideAdminApiConfiguration } from '@canal/shared/api/admin';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { firstValueFrom } from 'rxjs';
import { CASE_PAGE_SIZE, CaseApi, MESSAGES_PAGE_SIZE } from './case.api';
import { caseState } from './case.testing';

/** Gestão do caso pelo cliente gerado (feature 008, research R1, R5 e R10). */
describe('CaseApi', () => {
  const ID = '0193a7b0-0000-7000-8000-000000000001';
  const USER = '0193a7b0-0000-7000-8000-000000000950';
  const BASE = `api:/api/admin/v1/reports/${ID}`;
  const WRITE = [400, 404, 409, 410];
  const READ = [400, 404, 410];
  let http: HttpTestingController;
  let api: CaseApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAdminApiConfiguration('api:'),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(CaseApi);
  });
  afterEach(() => http.verify());

  it('transição: corpo com from e só os campos exigidos; a tela trata 400, 404, 409 e 410', async () => {
    const result = firstValueFrom(
      api.transition(ID, {
        to: 'CONCLUDED',
        from: 'UNDER_INVESTIGATION',
        outcome: 'SUBSTANTIATED',
      }),
    );
    const req = http.expectOne(`${BASE}/transitions`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      to: 'CONCLUDED',
      from: 'UNDER_INVESTIGATION',
      outcome: 'SUBSTANTIATED',
    });
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual(WRITE);
    req.flush(caseState());
    expect(await result).toEqual(caseState());
  });

  it('atribuição, retirada (sem corpo) e prioridade', () => {
    api.assign(ID, USER).subscribe();
    const put = http.expectOne(`${BASE}/assignee`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ userId: USER });
    expect(put.request.context.get(API_CALLER_HANDLES)).toEqual(WRITE);
    put.flush(caseState());

    api.unassign(ID).subscribe();
    const del = http.expectOne(`${BASE}/assignee`);
    expect(del.request.method).toBe('DELETE');
    expect(del.request.body).toBeNull();
    expect(del.request.context.get(API_CALLER_HANDLES)).toEqual(WRITE);
    del.flush(caseState());

    api.priority(ID, 'HIGH').subscribe();
    const prio = http.expectOne(`${BASE}/priority`);
    expect(prio.request.method).toBe('PUT');
    expect(prio.request.body).toEqual({ priority: 'HIGH' });
    prio.flush(caseState());
  });

  it('elegíveis, bloqueios e linha do tempo: leituras com 400, 404 e 410 para a tela', () => {
    api.assignable(ID).subscribe();
    const a = http.expectOne(`${BASE}/assignable-users`);
    expect(a.request.context.get(API_CALLER_HANDLES)).toEqual(READ);
    a.flush({ items: [] });
    api.blocks(ID).subscribe();
    const b = http.expectOne(`${BASE}/access-blocks`);
    expect(b.request.method).toBe('GET');
    expect(b.request.context.get(API_CALLER_HANDLES)).toEqual(READ);
    b.flush({ items: [] });
    api.history(ID).subscribe();
    const h = http.expectOne(`${BASE}/history`);
    expect(h.request.context.get(API_CALLER_HANDLES)).toEqual(READ);
    h.flush({ items: [] });
  });

  it('bloqueio: 201 devolve o estado; 204 (bloqueou a si mesma) devolve null', async () => {
    const created = firstValueFrom(api.block(ID, USER, 'Motivo'));
    const first = http.expectOne(`${BASE}/access-blocks`);
    expect(first.request.method).toBe('POST');
    expect(first.request.body).toEqual({ userId: USER, reason: 'Motivo' });
    expect(first.request.context.get(API_CALLER_HANDLES)).toEqual(WRITE);
    first.flush(caseState(), { status: 201, statusText: 'Created' });
    expect(await created).toEqual(caseState());

    const self = firstValueFrom(api.block(ID, USER, 'Motivo'));
    http.expectOne(`${BASE}/access-blocks`).flush(null, { status: 204, statusText: 'No Content' });
    expect(await self).toBeNull();
  });

  it('desbloqueio e autodeclaração (motivo só quando informado)', () => {
    api.unblock(ID, USER).subscribe();
    const del = http.expectOne(`${BASE}/access-blocks/${USER}`);
    expect(del.request.method).toBe('DELETE');
    expect(del.request.context.get(API_CALLER_HANDLES)).toEqual(WRITE);
    del.flush(caseState());

    api.blockSelf(ID, null).subscribe();
    const bare = http.expectOne(`${BASE}/access-blocks/me`);
    expect(bare.request.body).toEqual({});
    expect(bare.request.context.get(API_CALLER_HANDLES)).toEqual(WRITE);
    bare.flush('', { status: 204, statusText: 'No Content' });
    api.blockSelf(ID, 'Sou citada').subscribe();
    const withReason = http.expectOne(`${BASE}/access-blocks/me`);
    expect(withReason.request.body).toEqual({ reason: 'Sou citada' });
    withReason.flush('', { status: 204, statusText: 'No Content' });
  });

  it('notas: página de 50 com cursor; registro', () => {
    expect(CASE_PAGE_SIZE).toBe(50);
    api.notes(ID, null).subscribe();
    const first = http.expectOne((r) => r.url === `${BASE}/notes` && r.method === 'GET');
    expect(first.request.params.get('limit')).toBe('50');
    expect(first.request.params.has('after')).toBe(false);
    expect(first.request.context.get(API_CALLER_HANDLES)).toEqual(READ);
    first.flush({ items: [], nextCursor: null });
    api.notes(ID, 'SIMULADA.x').subscribe();
    const next = http.expectOne((r) => r.url === `${BASE}/notes` && r.method === 'GET');
    expect(next.request.params.get('after')).toBe('SIMULADA.x');
    next.flush({ items: [], nextCursor: null });

    api.addNote(ID, 'Texto').subscribe();
    const post = http.expectOne((r) => r.url === `${BASE}/notes` && r.method === 'POST');
    expect(post.request.body).toEqual({ body: 'Texto' });
    expect(post.request.context.get(API_CALLER_HANDLES)).toEqual(WRITE);
    post.flush({});
  });

  it('mensagens (feature 012): página de 100 com cursor; envio com 400, 404, 409 e 410 para a tela', async () => {
    expect(MESSAGES_PAGE_SIZE).toBe(100);
    api.messages(ID, null).subscribe();
    const first = http.expectOne((r) => r.url === `${BASE}/messages`);
    expect(first.request.method).toBe('GET');
    expect(first.request.params.keys()).toEqual(['limit']);
    expect(first.request.params.get('limit')).toBe('100');
    expect(first.request.context.get(API_CALLER_HANDLES)).toEqual(READ);
    first.flush({ items: [], nextCursor: null });

    api.messages(ID, 'SIMULADA.c').subscribe();
    const next = http.expectOne((r) => r.url === `${BASE}/messages`);
    expect(next.request.params.get('after')).toBe('SIMULADA.c');
    next.flush({ items: [], nextCursor: null });

    const sent = firstValueFrom(api.sendMessage(ID, 'Pergunta'));
    const post = http.expectOne(`${BASE}/messages`);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ body: 'Pergunta' });
    expect(post.request.context.get(API_CALLER_HANDLES)).toEqual(WRITE);
    const message = {
      id: USER,
      author: { type: 'STAFF', user: { id: USER, name: 'Gestora' } },
      body: 'Pergunta',
      createdAt: '2026-11-28T10:00:00.000Z',
      read: false,
    };
    post.flush(message);
    expect(await sent).toEqual(message);
  });

  it('pessoas bloqueáveis (feature 012): só os itens, leitura com 400, 404 e 410', async () => {
    const items = [{ id: USER, name: 'DPO', roles: ['DPO'] }];
    const result = firstValueFrom(api.blockable(ID));
    const req = http.expectOne(`${BASE}/blockable-users`);
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual(READ);
    req.flush({ items });
    expect(await result).toEqual(items);
  });
});
