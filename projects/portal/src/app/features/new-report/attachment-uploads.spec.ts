import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ReporterSession } from '@canal/shared';
import { Subject, of, throwError } from 'rxjs';
import type { PublicAttachment } from '../attachments/attachment.model';
import { AttachmentsApi } from '../attachments/attachments.api';
import { AttachmentUploads } from './attachment-uploads';

const RECEIPT = { protocol: 'DV-AB12C-3DE45', accessKey: 'CHAVE', receivedOn: '2026-11-28' };
const created = (n: number): PublicAttachment => ({
  id: `SIMULADAANX0000000000${n}`,
  name: `anexo-${n}.pdf`,
  mimeType: 'application/pdf',
  sizeBytes: 3,
  author: 'REPORTER',
  messageId: null,
  sentOn: '2026-11-28',
});
const file = (name: string) => new File(['abc'], name);

function setup() {
  const uploads: Subject<PublicAttachment>[] = [];
  const api = {
    openUploadAccess: vi.fn(() => of('token-do-wizard')),
    closeUploadAccess: vi.fn(() => of(null)),
    upload: vi.fn(() => {
      const s = new Subject<PublicAttachment>();
      uploads.push(s);
      return s;
    }),
  };
  TestBed.configureTestingModule({
    providers: [AttachmentUploads, { provide: AttachmentsApi, useValue: api }],
  });
  return { service: TestBed.inject(AttachmentUploads), api, uploads };
}

describe('AttachmentUploads (envio dos anexos do wizard)', () => {
  it('abre o acesso com o protocolo e a chave, envia um por vez com a credencial do wizard e encerra no fim', () => {
    const { service, api, uploads } = setup();
    service.start(RECEIPT, [file('a.pdf'), file('b.pdf')]);
    expect(api.openUploadAccess).toHaveBeenCalledWith('DV-AB12C-3DE45', 'CHAVE');
    expect(service.running()).toBe(true);
    expect(service.items().map((i) => i.status)).toEqual(['sending', 'pending']);
    expect(api.upload).toHaveBeenCalledTimes(1);
    expect(api.upload).toHaveBeenCalledWith(expect.any(File), { bearer: 'token-do-wizard' });

    uploads[0].next(created(1));
    uploads[0].complete();
    expect(service.items().map((i) => i.status)).toEqual(['sent', 'sending']);
    uploads[1].next(created(2));
    uploads[1].complete();
    expect(service.items().map((i) => i.status)).toEqual(['sent', 'sent']);
    expect(service.running()).toBe(false);
    expect(service.sentCount()).toBe(2);
    expect(api.closeUploadAccess).toHaveBeenCalledWith('token-do-wizard');
    expect(TestBed.inject(ReporterSession).token()).toBeNull();
  });

  it('recusa de um anexo mostra o motivo e não impede os outros', () => {
    const { service, uploads } = setup();
    service.start(RECEIPT, [file('a.pdf'), file('b.pdf')]);
    uploads[0].error(
      new HttpErrorResponse({ status: 415, error: { code: 'ATTACHMENT_TYPE_NOT_ALLOWED' } }),
    );
    uploads[1].next(created(1));
    uploads[1].complete();
    const [first, second] = service.items();
    expect(first.status).toBe('failed');
    expect(first.failure?.reason).toBe('type');
    expect(second.status).toBe('sent');
    expect(service.failedCount()).toBe(1);
  });

  it('falha ao abrir o acesso: todos não enviados, sem envio e sem encerramento', () => {
    const { service, api } = setup();
    api.openUploadAccess.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    service.start(RECEIPT, [file('a.pdf'), file('b.pdf')]);
    expect(service.items().every((i) => i.status === 'failed')).toBe(true);
    expect(service.items()[0].failure?.reason).toBe('unavailable');
    expect(api.upload).not.toHaveBeenCalled();
    expect(api.closeUploadAccess).not.toHaveBeenCalled();
    expect(service.running()).toBe(false);
  });

  it('cancel() interrompe, encerra a credencial e apaga o andamento', () => {
    const { service, api, uploads } = setup();
    service.start(RECEIPT, [file('a.pdf'), file('b.pdf')]);
    service.cancel();
    expect(uploads[0].observed).toBe(false);
    expect(api.closeUploadAccess).toHaveBeenCalledWith('token-do-wizard');
    expect(service.items()).toEqual([]);
    expect(service.running()).toBe(false);
  });

  it('sem arquivos, não abre acesso', () => {
    const { service, api } = setup();
    service.start(RECEIPT, []);
    expect(api.openUploadAccess).not.toHaveBeenCalled();
    expect(service.items()).toEqual([]);
  });
});
