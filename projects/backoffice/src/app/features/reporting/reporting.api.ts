import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AdminApiConfiguration } from '@canal/shared/api/admin';
import {
  reportingControllerExportCsv,
  reportingControllerMonthly,
  reportingControllerSummary,
} from '@canal/shared/api/admin/reporting';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { map, type Observable } from 'rxjs';
import type { Period } from './reporting-period';
import type { MonthlySeries, ReportingSummary } from './reporting.types';

/** A série é sempre dos últimos 12 meses (contracts/reporting-screens.md). */
export const MONTHS = 12;

/** O 400 do período fica com a tela; 401, 403, 5xx e rede seguem o tratamento global (R7). */
const handles = (...statuses: number[]) => new HttpContext().set(API_CALLER_HANDLES, statuses);

/**
 * Indicadores agregados pelo cliente gerado (REPT-01 a REPT-03; feature 017, R3 e R7). Cada consulta e cada
 * exportação ficam na trilha da API (`REPORTING_VIEWED`, `REPORTING_EXPORTED`).
 */
@Injectable({ providedIn: 'root' })
export class ReportingApi {
  private readonly http = inject(HttpClient);
  private readonly root = inject(AdminApiConfiguration).rootUrl;

  summary(period: Period): Observable<ReportingSummary> {
    return reportingControllerSummary(
      this.http,
      this.root,
      { from: period.from, to: period.to },
      handles(400),
    ).pipe(map((r) => r.body));
  }

  monthly(): Observable<MonthlySeries> {
    return reportingControllerMonthly(this.http, this.root, { months: MONTHS }, handles()).pipe(
      map((r) => r.body),
    );
  }

  /** O CSV como `Blob` para o `downloadFile` (nunca aberto no app nem levado para a URL). */
  exportCsv(period: Period): Observable<Blob> {
    return reportingControllerExportCsv(
      this.http,
      this.root,
      { from: period.from, to: period.to },
      handles(400),
    ).pipe(map((r) => r.body));
  }
}
