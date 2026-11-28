import { convertToParamMap } from '@angular/router';
import { NO_FILTERS, filtersFromParams, filtersToParams, hasFilters } from './report-filters';

describe('filtros da caixa na query string (research R2)', () => {
  it('lê só valores do contrato e ignora o resto, sem erro', () => {
    expect(
      filtersFromParams(
        convertToParamMap({
          status: 'IN_TRIAGE',
          priority: 'LOW',
          assignedTo: 'me',
          overdue: 'true',
          categoryId: '0193a7b0-0000-7000-8000-000000000901',
        }),
      ),
    ).toEqual({
      status: 'IN_TRIAGE',
      categoryId: '0193a7b0-0000-7000-8000-000000000901',
      priority: 'LOW',
      mine: true,
      overdue: true,
    });
    expect(
      filtersFromParams(
        convertToParamMap({
          status: 'QUALQUER',
          priority: 'urgente',
          assignedTo: 'outra',
          overdue: '1',
          categoryId: 'vazamento',
        }),
      ),
    ).toEqual(NO_FILTERS);
  });

  it('escreve só os filtros presentes', () => {
    expect(filtersToParams(NO_FILTERS)).toEqual({});
    expect(
      filtersToParams({
        status: 'RECEIVED',
        categoryId: '0193a7b0-0000-7000-8000-000000000901',
        priority: null,
        mine: true,
        overdue: false,
      }),
    ).toEqual({
      status: 'RECEIVED',
      categoryId: '0193a7b0-0000-7000-8000-000000000901',
      assignedTo: 'me',
    });
  });

  it('sabe se há filtro', () => {
    expect(hasFilters(NO_FILTERS)).toBe(false);
    expect(hasFilters({ ...NO_FILTERS, overdue: true })).toBe(true);
    expect(hasFilters({ ...NO_FILTERS, categoryId: '0193a7b0-0000-7000-8000-000000000901' })).toBe(
      true,
    );
  });
});
