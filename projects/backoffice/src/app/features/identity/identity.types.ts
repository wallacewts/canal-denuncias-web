import type { ApiBody } from '@canal/shared/api/admin';
import type {
  RevealDecisionsControllerList$Params,
  revealDecisionsControllerIdentity,
  revealDecisionsControllerList,
  revealRequestsControllerList,
} from '@canal/shared/api/admin/identity';

/**
 * Revelação da identidade (IDV-02 a IDV-06; feature 015, R2), derivada do cliente gerado de `openapi/admin.json`:
 * nenhum formato de resposta escrito à mão. O status é o efetivo (aprovado com a janela vencida vem `EXPIRED`).
 */
export type RevealRequestSummary = ApiBody<typeof revealRequestsControllerList>['items'][number];
export type RevealRequestStatus = RevealRequestSummary['status'];
export type RevealQueuePage = ApiBody<typeof revealDecisionsControllerList>;
export type RevealRequestForDecision = RevealQueuePage['items'][number];
export type RevealQueueStatus = NonNullable<RevealDecisionsControllerList$Params['status']>;
/** Identidade revelada: existe só na memória do painel, só durante a janela (R8). */
export type RevealedIdentity = ApiBody<typeof revealDecisionsControllerIdentity>;
