import type { ApiBody } from '@canal/shared/api/admin';
import type {
  ReportsAdminControllerList$Params,
  reportsAdminControllerDetail,
  reportsAdminControllerList,
} from '@canal/shared/api/admin/reports';

/**
 * Tipos da caixa e do detalhe, derivados do cliente gerado de `openapi/admin.json` (REP-03 e REP-04; research R1):
 * nenhum formato de resposta escrito à mão. O resumo nunca traz o relato; o detalhe nunca traz a identidade.
 */
export type ReportPage = ApiBody<typeof reportsAdminControllerList>;
export type ReportSummary = ReportPage['items'][number];
export type ReportDetail = ApiBody<typeof reportsAdminControllerDetail>;
export type ReportContent = ReportDetail['content'];
export type ReportStatus = ReportSummary['status'];
export type Priority = NonNullable<ReportSummary['priority']>;
export type ReporterType = ReportSummary['reporterType'];
export type Outcome = NonNullable<ReportDetail['outcome']>;
export type DataType = NonNullable<ReportContent['dataTypes']>[number];
export type ReportListParams = ReportsAdminControllerList$Params;

/** Filtros da caixa (query string; research R2). Sem categoria (R3). */
export interface ReportFilters {
  readonly status: ReportStatus | null;
  readonly priority: Priority | null;
  readonly mine: boolean;
  readonly overdue: boolean;
}
