import { HttpClient, HttpContext, type HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AdminApiConfiguration } from '@canal/shared/api/admin';
import {
  revealDecisionsControllerApprove,
  revealDecisionsControllerIdentity,
  revealDecisionsControllerList,
  revealDecisionsControllerReject,
  revealRequestsControllerCreate,
  revealRequestsControllerList,
} from '@canal/shared/api/admin/identity';
import { settingsControllerList } from '@canal/shared/api/admin/settings';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { catchError, map, of, type Observable } from 'rxjs';
import type {
  RevealedIdentity,
  RevealQueuePage,
  RevealQueueStatus,
  RevealRequestSummary,
} from './identity.types';

/** Página da fila do DPO (o contrato aceita de 1 a 100; padrão 20). */
export const REVEAL_QUEUE_PAGE_SIZE = 20;

const handles = (statuses: number[]) => new HttpContext().set(API_CALLER_HANDLES, statuses);

/** Instante da API pelo cabeçalho `Date` da resposta (R9); sem ele, a hora local. */
function serverNowOf(headers: HttpHeaders): number {
  const parsed = Date.parse(headers.get('Date') ?? '');
  return Number.isNaN(parsed) ? Date.now() : parsed;
}

/**
 * Revelação da identidade pelo cliente gerado (feature 015, R3). A identidade nunca passa por estado deste serviço: a
 * resposta vai direto para o painel que a pediu. Leituras que trazem um fim de janela devolvem também a hora da API.
 */
@Injectable({ providedIn: 'root' })
export class IdentityApi {
  private readonly http = inject(HttpClient);
  private readonly root = inject(AdminApiConfiguration).rootUrl;

  requests(
    reportId: string,
  ): Observable<{ items: readonly RevealRequestSummary[]; serverNow: number }> {
    return revealRequestsControllerList(
      this.http,
      this.root,
      { id: reportId },
      handles([400, 404, 410]),
    ).pipe(map((r) => ({ items: r.body.items, serverNow: serverNowOf(r.headers) })));
  }

  request(reportId: string, justification: string): Observable<RevealRequestSummary> {
    return revealRequestsControllerCreate(
      this.http,
      this.root,
      { id: reportId, body: { justification } },
      handles([400, 404, 409, 410]),
    ).pipe(map((r) => r.body));
  }

  /** Cada chamada é uma abertura auditada (`IDENTITY_REVEALED`); só no clique de quem pediu (BIDV-04). */
  identity(requestId: string): Observable<{ identity: RevealedIdentity; serverNow: number }> {
    return revealDecisionsControllerIdentity(
      this.http,
      this.root,
      { id: requestId },
      handles([403, 404, 410, 503]),
    ).pipe(map((r) => ({ identity: r.body, serverNow: serverNowOf(r.headers) })));
  }

  queue(filter: {
    status: RevealQueueStatus | null;
    after: string | null;
  }): Observable<RevealQueuePage> {
    return revealDecisionsControllerList(
      this.http,
      this.root,
      {
        limit: REVEAL_QUEUE_PAGE_SIZE,
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.after ? { after: filter.after } : {}),
      },
      handles([400]),
    ).pipe(map((r) => r.body));
  }

  approve(requestId: string): Observable<RevealRequestSummary> {
    return revealDecisionsControllerApprove(
      this.http,
      this.root,
      { id: requestId },
      handles([403, 404, 409, 410]),
    ).pipe(map((r) => r.body));
  }

  reject(requestId: string): Observable<RevealRequestSummary> {
    return revealDecisionsControllerReject(
      this.http,
      this.root,
      { id: requestId },
      handles([403, 404, 409, 410]),
    ).pipe(map((r) => r.body));
  }

  /**
   * Duração da janela (`identityReveal.windowMinutes`) para o diálogo de aprovação (R11). Falha vira `null`, sem aviso
   * do errorInterceptor: o diálogo cita o parâmetro sem número.
   */
  windowMinutes(): Observable<number | null> {
    return settingsControllerList(
      this.http,
      this.root,
      undefined,
      handles([403, 404, 500, 502, 503, 504]),
    ).pipe(
      map((r) => r.body.find((s) => s.key === 'identityReveal.windowMinutes')?.value ?? null),
      catchError(() => of(null)),
    );
  }
}
