import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideAdminApiConfiguration } from '@canal/shared/api/admin';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { firstValueFrom } from 'rxjs';
import { AttachmentsApi } from './attachments.api';
import { attachment } from './attachments.testing';

/** Anexos da equipe pelo cliente gerado (feature 015, research R3, R5 e R6). */
describe('AttachmentsApi', () => {
  const ID = '0193a7b0-0000-7000-8000-000000000001';
  const ATT = '0193a7b0-0000-7000-8003-000001000001';
  const BASE = `api:/api/admin/v1/reports/${ID}/attachments`;
  let http: HttpTestingController;
  let api: AttachmentsApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAdminApiConfiguration('api:'),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(AttachmentsApi);
  });
  afterEach(() => http.verify());

  it('lista: devolve os itens; a tela trata 400, 404 e 410', async () => {
    const result = firstValueFrom(api.list(ID));
    const req = http.expectOne(BASE);
    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([400, 404, 410]);
    req.flush({ items: [attachment()] });
    expect(await result).toEqual([attachment()]);
  });

  it('download: Blob da rota por denúncia; a tela trata 400, 404 e 410', async () => {
    const result = firstValueFrom(api.download(ID, ATT));
    const req = http.expectOne(`${BASE}/${ATT}/content`);
    expect(req.request.responseType).toBe('blob');
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([400, 404, 410]);
    const blob = new Blob(['%PDF']);
    req.flush(blob);
    expect(await result).toBe(blob);
  });

  it('envio: multipart só com o arquivo (anexo interno, sem messageId); a tela trata as recusas', async () => {
    const file = new File(['%PDF'], 'relatorio.pdf', { type: 'application/pdf' });
    const result = firstValueFrom(api.upload(ID, file));
    const req = http.expectOne(BASE);
    expect(req.request.method).toBe('POST');
    const body = req.request.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect([...body.keys()]).toEqual(['file']);
    expect((body.get('file') as File).name).toBe('relatorio.pdf');
    expect(req.request.context.get(API_CALLER_HANDLES)).toEqual([
      400, 404, 409, 410, 413, 415, 422, 429, 500, 502, 503, 504,
    ]);
    req.flush(attachment({ name: 'relatorio.pdf' }), { status: 201, statusText: 'Created' });
    expect((await result).name).toBe('relatorio.pdf');
  });
});
