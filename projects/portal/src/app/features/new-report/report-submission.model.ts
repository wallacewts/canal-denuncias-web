import type { ApiBody } from '@canal/shared/api/public';
import type {
  categoriesPublicControllerList,
  ReportsPublicControllerSubmit$Params,
  reportsPublicControllerSubmit,
} from '@canal/shared/api/public/reports';

/**
 * Tipos do envio de denúncia, derivados do cliente gerado de `openapi/public.json` (CAT-01 e REP-02): nenhum formato da
 * API escrito à mão (constituição, princípio V; T048 da feature 002).
 */
export type Category = ApiBody<typeof categoriesPublicControllerList>[number];

/** Corpo de `POST /api/public/v1/reports`; `identity` só quando a pessoa escolhe se identificar (PNEW-08). */
export type ReportSubmission = ReportsPublicControllerSubmit$Params['body'];
export type Identity = NonNullable<ReportSubmission['identity']>;

/** Resposta 201 do envio: a única vez em que a chave aparece. `receivedOn` só com o dia. */
export type ReportReceipt = ApiBody<typeof reportsPublicControllerSubmit>;

export type ReporterType = ReportSubmission['reporterType'];
export type DataType = NonNullable<ReportSubmission['dataTypes']>[number];
export type Involved = NonNullable<ReportSubmission['involved']>[number];

/** Um item por tipo de dado do contrato: o compilador reprova se o contrato ganhar ou perder um valor. */
const DATA_TYPE_ORDER: Record<DataType, number> = {
  PERSONAL: 0,
  FINANCIAL: 1,
  CREDENTIALS: 2,
  OTHER: 3,
};

/** Tipos de dados na ordem de exibição. */
export const DATA_TYPES = (Object.keys(DATA_TYPE_ORDER) as DataType[]).sort(
  (a, b) => DATA_TYPE_ORDER[a] - DATA_TYPE_ORDER[b],
);
