import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { PublicApiConfiguration } from '@canal/shared/api/public';
import {
  reporterMeControllerReport,
  trackingSessionsControllerOpen,
} from '@canal/shared/api/public/tracking';
// Entrada secundária: importar o token pelo barril colocaria a lib inteira no bundle inicial (ver src/http.ts).
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { catchError, map, type Observable, of } from 'rxjs';
import {
  type AccessGrant,
  type AccessRequest,
  type TrackingReport,
  toAccessGrant,
  toTrackingReport,
} from './tracking.model';
import {
  type ProvisionalTrackingMessage,
  toTrackingMessage,
  toTrackingMessages,
} from './tracking-messages.types';

/**
 * Status da abertura do acesso que a tela trata sozinha: 400 e 401 com a mensagem genérica (PACC-02) e 429 com a de
 * muitas tentativas, com o tempo de espera do `Retry-After`. O 503 (sem `code`) fica com a mensagem padrão.
 */
export const ACCESS_HANDLED_STATUSES = [400, 401, 429] as const;

/**
 * Chamadas do acompanhamento. Abertura do acesso e andamento pelo cliente gerado (PUB-01 e PUB-03 da API); as
 * mensagens continuam com os tipos provisórios até MSG-01 e MSG-02 saírem no contrato (T045). A credencial vai como
 * Bearer só nas rotas do denunciante, pela política do portal (D39), que também impede o envio de cookies. O
 * encerramento no servidor (PUB-04) fica no `ReporterAccess`.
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

  /**
   * PROVISÓRIO (MSG-01): ainda sem cliente gerado. Enquanto a rota não existe na API real, ela responde 404; a tela
   * trata o 404 sozinha (mensagens indisponíveis, sem a mensagem padrão) e continua mostrando o andamento.
   */
  messages(): Observable<ProvisionalTrackingMessage[]> {
    return this.http
      .get<unknown>('api:/public/v1/me/messages', {
        context: new HttpContext().set(API_CALLER_HANDLES, [404]),
      })
      .pipe(map(toTrackingMessages));
  }

  /**
   * Mensagens ou `null` se não puderem ser carregadas: a falha das mensagens (inclusive o 404 enquanto MSG-01 não existe
   * na API) não esconde o andamento.
   */
  messagesOrNull(): Observable<ProvisionalTrackingMessage[] | null> {
    return this.messages().pipe(catchError(() => of(null)));
  }

  /**
   * PROVISÓRIO (MSG-02). 409 (denúncia encerrada) é tratado pela tela, que passa a mostrar as mensagens sem o campo de
   * resposta.
   */
  send(body: string): Observable<ProvisionalTrackingMessage> {
    return this.http
      .post<unknown>(
        'api:/public/v1/me/messages',
        { body },
        { context: new HttpContext().set(API_CALLER_HANDLES, [409]) },
      )
      .pipe(map(toTrackingMessage));
  }
}
