import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { PublicApiConfiguration } from '@canal/shared/api/public';
import {
  reporterAttachmentsControllerContent,
  reporterAttachmentsControllerList,
  reporterAttachmentsControllerUpload,
} from '@canal/shared/api/public/attachments';
import {
  trackingSessionsControllerClose,
  trackingSessionsControllerOpen,
} from '@canal/shared/api/public/tracking';
// Entrada secundária: o barril levaria a lib inteira para o bundle inicial (ver src/http.ts).
import { downloadFile } from '@canal/shared/files';
import { API_CALLER_HANDLES, REPORTER_BEARER } from '@canal/shared/http';
import { catchError, map, type Observable, of } from 'rxjs';
import { toAccessGrant } from '../tracking/tracking.model';
import { type PublicAttachment, toPublicAttachment, toPublicAttachments } from './attachment.model';

/** Todos os status de erro: a tela mostra o motivo de cada anexo, sem a mensagem padrão (feature 014 R5). */
const ALL_ERRORS = [0, ...Array.from({ length: 200 }, (_, i) => 400 + i)];
/** No acompanhamento, o 401 segue para o `ReporterAccess` (encerra o acesso e avisa na consulta). */
const ALL_BUT_UNAUTHORIZED = ALL_ERRORS.filter((status) => status !== 401);

export interface UploadOptions {
  /** Id público da mensagem do denunciante a que o anexo fica ligado. */
  readonly messageId?: string;
  /**
   * Credencial do wizard (aberta com o protocolo e a chave recém-criados), no lugar da do acompanhamento. Com ela, o 401
   * também fica com a tela: não encerra o acompanhamento aberto na mesma aba (R2).
   */
  readonly bearer?: string;
}

/**
 * Anexos do denunciante (ATT-02, D98, D99) pelo cliente gerado: envio multipart, um arquivo por requisição; lista; e
 * download como `Blob`. Nome e conteúdo só no corpo; a URL leva no máximo o id público do anexo.
 */
@Injectable({ providedIn: 'root' })
export class AttachmentsApi {
  private readonly http = inject(HttpClient);
  private readonly root = inject(PublicApiConfiguration).rootUrl;

  /**
   * Abre o acesso do wizard com o protocolo e a chave recém-criados (PNEW-07, R2) e devolve só a credencial, que fica
   * na memória de quem chama (nunca na `ReporterSession`). Toda falha fica com a tela do protocolo.
   */
  openUploadAccess(protocol: string, accessKey: string): Observable<string> {
    return trackingSessionsControllerOpen(
      this.http,
      this.root,
      { body: { protocol, accessKey } },
      new HttpContext().set(API_CALLER_HANDLES, ALL_ERRORS),
    ).pipe(map((response) => toAccessGrant(response.body).token));
  }

  /** Encerra no servidor a credencial do wizard (PUB-04). Falha não mostra nada: a credencial expira sozinha. */
  closeUploadAccess(bearer: string): Observable<unknown> {
    return trackingSessionsControllerClose(
      this.http,
      this.root,
      undefined,
      new HttpContext().set(API_CALLER_HANDLES, ALL_ERRORS).set(REPORTER_BEARER, bearer),
    );
  }

  upload(file: File, options: UploadOptions = {}): Observable<PublicAttachment> {
    let context = new HttpContext().set(
      API_CALLER_HANDLES,
      options.bearer ? ALL_ERRORS : ALL_BUT_UNAUTHORIZED,
    );
    if (options.bearer) context = context.set(REPORTER_BEARER, options.bearer);
    return reporterAttachmentsControllerUpload(
      this.http,
      this.root,
      { body: { file, ...(options.messageId ? { messageId: options.messageId } : {}) } },
      context,
    ).pipe(map((response) => toPublicAttachment(response.body)));
  }

  list(): Observable<PublicAttachment[]> {
    return reporterAttachmentsControllerList(
      this.http,
      this.root,
      undefined,
      new HttpContext().set(API_CALLER_HANDLES, ALL_BUT_UNAUTHORIZED),
    ).pipe(map((response) => toPublicAttachments(response.body)));
  }

  /** Anexos ou `null` se não puderem ser carregados: a falha da lista não esconde o andamento nem as mensagens. */
  listOrNull(): Observable<PublicAttachment[] | null> {
    return this.list().pipe(catchError(() => of(null)));
  }

  download(attachmentId: string): Observable<Blob> {
    return reporterAttachmentsControllerContent(
      this.http,
      this.root,
      { attachmentId },
      new HttpContext().set(API_CALLER_HANDLES, ALL_BUT_UNAUTHORIZED),
    ).pipe(map((response) => response.body));
  }

  /**
   * Baixa e salva no navegador com o nome da API (`anexo-N.ext` para os do denunciante, nunca o nome original), por
   * `Blob` e âncora (R6). `isCurrent` descarta o conteúdo que chegar depois do encerramento do acesso.
   */
  save(attachment: PublicAttachment, isCurrent: () => boolean = () => true): Observable<void> {
    return this.download(attachment.id).pipe(
      map((blob) => {
        if (isCurrent()) downloadFile(attachment.name, blob);
      }),
    );
  }
}
