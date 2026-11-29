import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AdminApiConfiguration } from '@canal/shared/api/admin';
import {
  staffAttachmentsControllerContent,
  staffAttachmentsControllerList,
  staffAttachmentsControllerUpload,
} from '@canal/shared/api/admin/attachments';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { map, type Observable } from 'rxjs';
import type { StaffAttachment } from './attachments.types';

/** Leitura e download: a tela trata 400, 404 e 410; 401, 403, 5xx e rede seguem o errorInterceptor (R3). */
const READ = () => new HttpContext().set(API_CALLER_HANDLES, [400, 404, 410]);
/** Envio: cada recusa do contrato tem mensagem própria na tela, inclusive os 5xx (R6). */
const UPLOAD = () =>
  new HttpContext().set(
    API_CALLER_HANDLES,
    [400, 404, 409, 410, 413, 415, 422, 429, 500, 502, 503, 504],
  );

/**
 * Anexos da denúncia pelo cliente gerado (feature 015, R3). Cada leitura e cada download ficam na trilha da API
 * (`ATTACHMENTS_VIEWED`, `ATTACHMENT_DOWNLOADED`). O envio da equipe é sempre interno (sem `messageId`, R6).
 */
@Injectable({ providedIn: 'root' })
export class AttachmentsApi {
  private readonly http = inject(HttpClient);
  private readonly root = inject(AdminApiConfiguration).rootUrl;

  list(reportId: string): Observable<readonly StaffAttachment[]> {
    return staffAttachmentsControllerList(this.http, this.root, { id: reportId }, READ()).pipe(
      map((r) => r.body.items),
    );
  }

  /** Conteúdo do anexo como `Blob` (download, nunca exibido no app; R5). */
  download(reportId: string, attachmentId: string): Observable<Blob> {
    return staffAttachmentsControllerContent(
      this.http,
      this.root,
      { id: reportId, attachmentId },
      READ(),
    ).pipe(map((r) => r.body));
  }

  upload(reportId: string, file: File): Observable<StaffAttachment> {
    return staffAttachmentsControllerUpload(
      this.http,
      this.root,
      { id: reportId, body: { file } },
      UPLOAD(),
    ).pipe(map((r) => r.body));
  }
}
