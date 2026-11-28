import type { ApiBody } from '@canal/shared/api/admin';
import type {
  AuditControllerList$Params,
  auditControllerList,
  auditControllerVerify,
} from '@canal/shared/api/admin/audit';

/**
 * Tipos da trilha de auditoria, derivados do cliente gerado de `openapi/admin.json` (AUDIT-06 e AUDIT-07; research
 * R1): nenhum formato de resposta escrito à mão. A trilha não guarda texto livre (D45).
 */
export type AuditPage = ApiBody<typeof auditControllerList>;
export type AuditRecord = AuditPage['items'][number];
export type AuditListParams = AuditControllerList$Params;
export type AuditAction = AuditRecord['action'];
export type AuditResourceType = AuditRecord['resourceType'];
export type ActorType = AuditRecord['actorType'];
export type AuditResult = AuditRecord['result'];
export type AuditMetadata = NonNullable<AuditRecord['metadata']>;
export type VerificationResult = ApiBody<typeof auditControllerVerify>;

/** Filtros da trilha (query string; research R3). Datas como `AAAA-MM-DD`, no fuso do navegador. */
export interface AuditFilters {
  readonly actorUserId: string | null;
  readonly action: AuditAction | null;
  readonly resourceType: AuditResourceType | null;
  readonly resourceId: string | null;
  readonly from: string | null;
  readonly to: string | null;
}
