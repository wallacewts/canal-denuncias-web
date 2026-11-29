import type { ApiBody } from '@canal/shared/api/admin';
import type {
  reportingControllerMonthly,
  reportingControllerSummary,
} from '@canal/shared/api/admin/reporting';

/**
 * Tipos dos indicadores, derivados do cliente gerado de `openapi/admin.json` (REPT-01 e REPT-02; feature 017, R3):
 * nenhum formato de resposta escrito à mão. Toda contagem é `number | "<3"` (supressão da API).
 */
export type ReportingSummary = ApiBody<typeof reportingControllerSummary>;
export type MonthlySeries = ApiBody<typeof reportingControllerMonthly>;
export type MonthlyItem = MonthlySeries['items'][number];
export type CountCell = ReportingSummary['total'];
export type Median = ReportingSummary['timeToTriage'];
