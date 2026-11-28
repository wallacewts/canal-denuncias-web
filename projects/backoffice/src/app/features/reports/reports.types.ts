import type { ApiBody } from '@canal/shared/api/admin';
import type {
  ReportsAdminControllerList$Params,
  reportCategoriesControllerList,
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

/** Categoria para o filtro da caixa, inclusive desativada (CAT-05, D92; feature 012). */
export type ReportCategory = ApiBody<typeof reportCategoriesControllerList>[number];

/** Filtros da caixa (query string; research R2 da 007). A categoria vem pelo id interno (feature 012, R7). */
export interface ReportFilters {
  readonly status: ReportStatus | null;
  readonly categoryId: string | null;
  readonly priority: Priority | null;
  readonly mine: boolean;
  readonly overdue: boolean;
}
