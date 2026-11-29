import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AdminApiConfiguration } from '@canal/shared/api/admin';
import { reportsAdminControllerList } from '@canal/shared/api/admin/reports';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { map, type Observable } from 'rxjs';
import type { ReportFilters, ReportPage } from '../reports/reports.types';
import { COUNT_LIMIT } from './dashboard-cards';

/**
 * Uma página de até 100 itens da caixa para contar (feature 017, R2), pelo cliente gerado. Não usa o `ReportsApi` (página
 * de 50, da caixa). Erros seguem o tratamento global; o cartão mostra a própria frase de falha.
 */
@Injectable({ providedIn: 'root' })
export class DashboardApi {
  private readonly http = inject(HttpClient);
  private readonly root = inject(AdminApiConfiguration).rootUrl;

  page(filters: ReportFilters): Observable<ReportPage> {
    return reportsAdminControllerList(
      this.http,
      this.root,
      {
        limit: COUNT_LIMIT,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.mine ? { assignedTo: 'me' } : {}),
        ...(filters.overdue ? { overdue: 'true' as const } : {}),
      },
      new HttpContext().set(API_CALLER_HANDLES, []),
    ).pipe(map((r) => r.body));
  }
}
