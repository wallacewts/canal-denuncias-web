import type { ParamMap, Params } from '@angular/router';
import type { RevealQueueStatus } from './identity.types';

/** Status do filtro, na ordem do `<select>` (os status efetivos do contrato, §4). */
export const QUEUE_STATUSES: readonly RevealQueueStatus[] = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'EXPIRED',
];

/** Rótulos no plural do filtro. */
export const QUEUE_STATUS_OPTIONS: Record<RevealQueueStatus, string> = {
  PENDING: 'Pendentes',
  APPROVED: 'Aprovados',
  REJECTED: 'Rejeitados',
  EXPIRED: 'Expirados',
};

/** Filtro da fila na query string (não é dado sensível); valor fora do contrato é ignorado (R10). */
export function queueStatusFromParams(params: ParamMap): RevealQueueStatus | null {
  const value = params.get('status');
  return QUEUE_STATUSES.find((s) => s === value) ?? null;
}

export const queueStatusToParams = (status: RevealQueueStatus | null): Params =>
  status ? { status } : {};
