import { convertToParamMap } from '@angular/router';
import {
  NO_AUDIT_FILTERS,
  auditFiltersFromParams,
  auditFiltersToParams,
  hasAuditFilters,
  isDay,
  isResourceId,
  isUuid,
  toListParams,
} from './audit-filters';

/** Filtros da trilha na query string (research R3). */
describe('audit-filters', () => {
  const ACTOR = '0193a7b0-0000-7000-8000-0000000000a2';
  const read = (params: Record<string, string>) =>
    auditFiltersFromParams(convertToParamMap(params));

  it('lê os filtros válidos da URL', () => {
    expect(
      read({
        actorUserId: ACTOR,
        action: 'REPORT_VIEWED',
        resourceType: 'report',
        resourceId: 'abc:1',
        from: '2026-11-20',
        to: '2026-11-21',
      }),
    ).toEqual({
      actorUserId: ACTOR,
      action: 'REPORT_VIEWED',
      resourceType: 'report',
      resourceId: 'abc:1',
      from: '2026-11-20',
      to: '2026-11-21',
    });
  });

  it('ignora valor fora do contrato, sem erro', () => {
    expect(
      read({
        actorUserId: 'nao-e-uuid',
        action: 'NAO_EXISTE',
        resourceType: 'planeta',
        resourceId: 'com espaço',
        from: '2026-02-30',
        to: 'ontem',
      }),
    ).toEqual(NO_AUDIT_FILTERS);
    expect(read({ from: '2026-11-21', to: '2026-11-20' })).toEqual({
      ...NO_AUDIT_FILTERS,
      from: '2026-11-21',
    });
  });

  it('escreve só os filtros presentes e diz se há algum', () => {
    expect(auditFiltersToParams(NO_AUDIT_FILTERS)).toEqual({});
    expect(hasAuditFilters(NO_AUDIT_FILTERS)).toBe(false);
    const filters = { ...NO_AUDIT_FILTERS, action: 'USER_CREATED' as const, to: '2026-11-21' };
    expect(auditFiltersToParams(filters)).toEqual({ action: 'USER_CREATED', to: '2026-11-21' });
    expect(hasAuditFilters(filters)).toBe(true);
  });

  it('converte o período para o dia inteiro no fuso do navegador, em ISO', () => {
    expect(toListParams({ ...NO_AUDIT_FILTERS, from: '2026-11-20', to: '2026-11-20' })).toEqual({
      from: new Date(2026, 10, 20, 0, 0, 0, 0).toISOString(),
      to: new Date(2026, 10, 20, 23, 59, 59, 999).toISOString(),
    });
    expect(toListParams(NO_AUDIT_FILTERS)).toEqual({});
  });

  it('validadores com as regras do contrato', () => {
    expect(isUuid(ACTOR)).toBe(true);
    expect(isUuid('0193a7b0-0000-0000-8000-0000000000a2')).toBe(false);
    expect(isUuid('x')).toBe(false);
    expect(isResourceId('report_1.a:b-c')).toBe(true);
    expect(isResourceId('a'.repeat(65))).toBe(false);
    expect(isResourceId('<b>')).toBe(false);
    expect(isDay('2024-02-29')).toBe(true);
    expect(isDay('2026-02-29')).toBe(false);
    expect(isDay('20/11/2026')).toBe(false);
  });
});
