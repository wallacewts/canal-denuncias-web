import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { PublicApiConfiguration } from '@canal/shared/api/public';
import {
  categoriesPublicControllerList,
  reportsPublicControllerSubmit,
} from '@canal/shared/api/public/reports';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { map, type Observable } from 'rxjs';
import type { Category, ReportReceipt, ReportSubmission } from './report-submission.model';
import { SERVICE_UNAVAILABLE_STATUSES } from './service-unavailable';

/**
 * Status do envio que a revisão trata sozinha, com mensagem própria e genérica (sem nada do relato): 409
 * `PROTOCOL_UNAVAILABLE` (colisões seguidas de protocolo; pode reenviar), 413 (corpo acima do limite da API) e o canal
 * indisponível (502, 503 e 504, PINF-04).
 */
export const SUBMIT_HANDLED_STATUSES = [409, 413, ...SERVICE_UNAVAILABLE_STATUSES] as const;

const body = <T>(source: Observable<{ body: T }>): Observable<T> => source.pipe(map((r) => r.body));

/**
 * Chamadas do envio de denúncia (CAT-01 e REP-02) pelo cliente gerado. Passam pelos interceptors da lib (portal sem
 * cookies, erros padronizados).
 */
@Injectable({ providedIn: 'root' })
export class ReportSubmissionApi {
  private readonly http = inject(HttpClient);
  private readonly root = inject(PublicApiConfiguration).rootUrl;

  categories(): Observable<Category[]> {
    // Canal indisponível: a etapa mostra a mensagem própria, sem a padrão do errorInterceptor (PINF-04).
    return body(
      categoriesPublicControllerList(
        this.http,
        this.root,
        undefined,
        new HttpContext().set(API_CALLER_HANDLES, SERVICE_UNAVAILABLE_STATUSES),
      ),
    );
  }

  submit(report: ReportSubmission): Observable<ReportReceipt> {
    return body(
      reportsPublicControllerSubmit(
        this.http,
        this.root,
        { body: report },
        new HttpContext().set(API_CALLER_HANDLES, SUBMIT_HANDLED_STATUSES),
      ),
    );
  }
}
