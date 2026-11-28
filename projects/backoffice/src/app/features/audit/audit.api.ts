import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AdminApiConfiguration } from '@canal/shared/api/admin';
import { auditControllerList, auditControllerVerify } from '@canal/shared/api/admin/audit';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { map, type Observable } from 'rxjs';
import { toListParams } from './audit-filters';
import type { AuditFilters, AuditPage, VerificationResult } from './audit.types';

/** Página da trilha: o padrão da API (de 1 a 100). */
export const PAGE_SIZE = 50;

const body = <T>(source: Observable<{ body: T }>): Observable<T> => source.pipe(map((r) => r.body));

/**
 * Trilha de auditoria (AUDIT-06 e AUDIT-07) pelo cliente gerado. A tela trata o 400 da lista (filtro ou cursor
 * recusado); a verificação não tem erro próprio: 401, 403 e 5xx seguem a base de erros do backoffice (research R4, R7).
 */
@Injectable({ providedIn: 'root' })
export class AuditApi {
  private readonly http = inject(HttpClient);
  private readonly root = inject(AdminApiConfiguration).rootUrl;

  list(filters: AuditFilters, after: string | null = null): Observable<AuditPage> {
    return body(
      auditControllerList(
        this.http,
        this.root,
        { limit: PAGE_SIZE, ...toListParams(filters), ...(after ? { after } : {}) },
        new HttpContext().set(API_CALLER_HANDLES, [400]),
      ),
    );
  }

  verify(): Observable<VerificationResult> {
    return body(auditControllerVerify(this.http, this.root));
  }
}
