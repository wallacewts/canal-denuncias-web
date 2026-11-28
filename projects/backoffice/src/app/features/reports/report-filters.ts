import type { ParamMap, Params } from '@angular/router';
import { PRIORITIES, REPORT_STATUSES } from './report-labels';
import type { Priority, ReportFilters, ReportStatus } from './reports.types';

export const NO_FILTERS: ReportFilters = {
  status: null,
  categoryId: null,
  priority: null,
  mine: false,
  overdue: false,
};

/** Formato do `categoryId` no contrato (UUID); o resto é ignorado, como nos outros filtros (feature 012, R7). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuidOrNull = (value: string | null): string | null =>
  value !== null && UUID.test(value) ? value : null;

const oneOf = <T extends string>(values: readonly T[], value: string | null): T | null =>
  value !== null && (values as readonly string[]).includes(value) ? (value as T) : null;

/** Lê os filtros da query string; valor fora do contrato é ignorado, sem erro (spec, US2 cenário 4). */
export function filtersFromParams(params: ParamMap): ReportFilters {
  return {
    status: oneOf<ReportStatus>(REPORT_STATUSES, params.get('status')),
    categoryId: uuidOrNull(params.get('categoryId')),
    priority: oneOf<Priority>(PRIORITIES, params.get('priority')),
    mine: params.get('assignedTo') === 'me',
    overdue: params.get('overdue') === 'true',
  };
}

/** Escreve só os filtros presentes (nada de protocolo nem de texto do relato na URL). */
export function filtersToParams(filters: ReportFilters): Params {
  return {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
    ...(filters.priority ? { priority: filters.priority } : {}),
    ...(filters.mine ? { assignedTo: 'me' } : {}),
    ...(filters.overdue ? { overdue: 'true' } : {}),
  };
}

export const hasFilters = (f: ReportFilters): boolean =>
  f.status !== null || f.categoryId !== null || f.priority !== null || f.mine || f.overdue;
