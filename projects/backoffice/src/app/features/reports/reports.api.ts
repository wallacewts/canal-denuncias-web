import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AdminApiConfiguration } from '@canal/shared/api/admin';
import {
  reportCategoriesControllerList,
  reportsAdminControllerDetail,
  reportsAdminControllerList,
} from '@canal/shared/api/admin/reports';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { map, type Observable } from 'rxjs';
import type { ReportCategory, ReportDetail, ReportFilters, ReportPage } from './reports.types';

/** Página da caixa (research R9; o contrato aceita de 1 a 100). */
export const PAGE_SIZE = 50;

const handles = (...statuses: number[]) => new HttpContext().set(API_CALLER_HANDLES, statuses);
const body = <T>(source: Observable<{ body: T }>): Observable<T> => source.pipe(map((r) => r.body));

/**
 * Caixa e detalhe de denúncias (REP-03 e REP-04) pelo cliente gerado. A tela trata o 400 do cursor recusado na caixa e
 * os 400, 404 e 410 do detalhe; os demais erros seguem a base de erros do backoffice (research R6).
 */
@Injectable({ providedIn: 'root' })
export class ReportsApi {
  private readonly http = inject(HttpClient);
  private readonly root = inject(AdminApiConfiguration).rootUrl;

  list(filters: ReportFilters, after: string | null = null): Observable<ReportPage> {
    return body(
      reportsAdminControllerList(
        this.http,
        this.root,
        {
          limit: PAGE_SIZE,
          ...(filters.status ? { status: filters.status } : {}),
          ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
          ...(filters.priority ? { priority: filters.priority } : {}),
          ...(filters.mine ? { assignedTo: 'me' } : {}),
          ...(filters.overdue ? { overdue: 'true' as const } : {}),
          ...(after ? { after } : {}),
        },
        handles(400),
      ),
    );
  }

  detail(id: string): Observable<ReportDetail> {
    return body(reportsAdminControllerDetail(this.http, this.root, { id }, handles(400, 404, 410)));
  }

  /** Categorias para o filtro (ativas e desativadas; feature 012, R7). Erros seguem a base do backoffice. */
  categories(): Observable<readonly ReportCategory[]> {
    return body(reportCategoriesControllerList(this.http, this.root, {}, handles()));
  }
}
