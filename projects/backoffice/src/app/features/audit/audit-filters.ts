import type { ParamMap, Params } from '@angular/router';
import { ACTION_LABELS, RESOURCE_TYPE_LABELS } from './audit-labels';
import type { AuditAction, AuditFilters, AuditListParams, AuditResourceType } from './audit.types';

export const NO_AUDIT_FILTERS: AuditFilters = {
  actorUserId: null,
  action: null,
  resourceType: null,
  resourceId: null,
  from: null,
  to: null,
};

/** Regras dos filtros da API (`audit-query.service.ts`): UUID e identificador de recurso. */
const UUID =
  /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
const RESOURCE_ID = /^[A-Za-z0-9_.:-]{1,64}$/;
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

export const isUuid = (value: string): boolean => UUID.test(value);
export const isResourceId = (value: string): boolean => RESOURCE_ID.test(value);

const dayParts = (value: string): [number, number, number] | null => {
  const m = DAY.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d
    ? [y, mo - 1, d]
    : null;
};

/** Dia do calendário válido no formato `AAAA-MM-DD` (o valor do `input type="date"`). */
export const isDay = (value: string): boolean => dayParts(value) !== null;

const oneOf = <T extends string>(labels: Record<T, string>, value: string | null): T | null =>
  value !== null && Object.hasOwn(labels, value) ? (value as T) : null;
const matching = (test: (v: string) => boolean, value: string | null): string | null =>
  value !== null && test(value) ? value : null;

/** Lê os filtros da query string; valor fora do contrato é ignorado, sem erro (spec, casos de borda). */
export function auditFiltersFromParams(params: ParamMap): AuditFilters {
  const from = matching(isDay, params.get('from'));
  const to = matching(isDay, params.get('to'));
  return {
    actorUserId: matching(isUuid, params.get('actorUserId')),
    action: oneOf<AuditAction>(ACTION_LABELS, params.get('action')),
    resourceType: oneOf<AuditResourceType>(RESOURCE_TYPE_LABELS, params.get('resourceType')),
    resourceId: matching(isResourceId, params.get('resourceId')),
    from,
    to: to !== null && from !== null && to < from ? null : to,
  };
}

/** Escreve só os filtros presentes (UUIDs, códigos e datas; nada de dado de denúncia). */
export function auditFiltersToParams(filters: AuditFilters): Params {
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== null));
}

export const hasAuditFilters = (filters: AuditFilters): boolean =>
  Object.values(filters).some((value) => value !== null);

const startOfDay = (day: string): string => {
  const [y, m, d] = dayParts(day)!;
  return new Date(y, m, d, 0, 0, 0, 0).toISOString();
};
const endOfDay = (day: string): string => {
  const [y, m, d] = dayParts(day)!;
  return new Date(y, m, d, 23, 59, 59, 999).toISOString();
};

/** Parâmetros da API: o período vale o dia inteiro no fuso do navegador (research R3). */
export function toListParams(filters: AuditFilters): AuditListParams {
  return {
    ...(filters.actorUserId ? { actorUserId: filters.actorUserId } : {}),
    ...(filters.action ? { action: filters.action } : {}),
    ...(filters.resourceType ? { resourceType: filters.resourceType } : {}),
    ...(filters.resourceId ? { resourceId: filters.resourceId } : {}),
    ...(filters.from ? { from: startOfDay(filters.from) } : {}),
    ...(filters.to ? { to: endOfDay(filters.to) } : {}),
  };
}
