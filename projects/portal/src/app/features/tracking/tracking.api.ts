import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { PublicApiConfiguration } from '@canal/shared/api/public';
import {
  reporterMeControllerReport,
  reporterMessagesControllerList,
  reporterMessagesControllerSend,
  trackingSessionsControllerOpen,
} from '@canal/shared/api/public/tracking';
// Entrada secundária: importar o token pelo barril colocaria a lib inteira no bundle inicial (ver src/http.ts).
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { catchError, map, type Observable, of } from 'rxjs';
import {
  type AccessGrant,
  type AccessRequest,
  type TrackingMessage,
  type TrackingReport,
  toAccessGrant,
  toTrackingMessage,
  toTrackingMessages,
  toTrackingReport,
} from './tracking.model';

/**
 * Status da abertura do acesso que a tela trata sozinha: 400 e 401 com a mensagem genérica (PACC-02) e 429 com a de
 * muitas tentativas, com o tempo de espera do `Retry-After`. O 503 (sem `code`) fica com a mensagem padrão.
 */
export const ACCESS_HANDLED_STATUSES = [400, 401, 429] as const;

/**
 * Status do envio de mensagem que a tela trata sozinha, no próprio formulário e sem perder o rascunho: 400 (texto
 * recusado), 409 (`REPORT_CLOSED` ou `MESSAGE_LIMIT_REACHED`) e 429 `TOO_MANY_MESSAGES` (espera do `Retry-After`). O 503
 * (sem `code`) fica com a mensagem padrão; o 401 é do `ReporterAccess`.
 */
export const SEND_HANDLED_STATUSES = [400, 409, 429] as const;

/**
 * Chamadas do acompanhamento, todas pelo cliente gerado: abertura do acesso e andamento (PUB-01 e PUB-03 da API) e
 * mensagens (MSG-01 e MSG-02). A credencial vai como Bearer só nas rotas do denunciante, pela política do portal (D39),
 * que também impede o envio de cookies. O encerramento no servidor (PUB-04) fica no `ReporterAccess`.
 */
@Injectable({ providedIn: 'root' })
export class TrackingApi {
  private readonly http = inject(HttpClient);
  private readonly root = inject(PublicApiConfiguration).rootUrl;

  openAccess(body: AccessRequest): Observable<AccessGrant> {
    return trackingSessionsControllerOpen(
      this.http,
      this.root,
      { body },
      new HttpContext().set(API_CALLER_HANDLES, ACCESS_HANDLED_STATUSES),
    ).pipe(map((response) => toAccessGrant(response.body)));
  }

  report(): Observable<TrackingReport> {
    return reporterMeControllerReport(this.http, this.root).pipe(
      map((response) => toTrackingReport(response.body)),
    );
  }

  /** Conversa inteira, em ordem cronológica (MSG-02). A leitura marca as mensagens da equipe como lidas na API. */
  messages(): Observable<TrackingMessage[]> {
    return reporterMessagesControllerList(this.http, this.root).pipe(
      map((response) => toTrackingMessages(response.body)),
    );
  }

  /** Mensagens ou `null` se não puderem ser carregadas: a falha das mensagens não esconde o andamento. */
  messagesOrNull(): Observable<TrackingMessage[] | null> {
    return this.messages().pipe(catchError(() => of(null)));
  }

  /**
   * Envio de mensagem (MSG-01). Só no corpo, nunca na URL. Em "aguardando denunciante", a API devolve a denúncia para
   * análise: a tela recarrega o andamento depois do envio.
   */
  send(body: string): Observable<TrackingMessage> {
    return reporterMessagesControllerSend(
      this.http,
      this.root,
      { body: { body } },
      new HttpContext().set(API_CALLER_HANDLES, SEND_HANDLED_STATUSES),
    ).pipe(map((response) => toTrackingMessage(response.body)));
  }
}
