import type { MonthlyItem, MonthlySeries, ReportingSummary } from './reporting.types';

/** Dados de teste dos relatórios (só para os specs): há `"<3"`, `0` e mediana nula. */
export function summaryOf(overrides: Partial<ReportingSummary> = {}): ReportingSummary {
  return {
    period: { from: '2026-10-31', to: '2026-11-29', timeZone: 'America/Sao_Paulo' },
    generatedAt: '2026-11-29T15:00:00.000Z',
    total: 42,
    overdue: '<3',
    byStatus: [
      { status: 'RECEIVED', count: 5 },
      { status: 'IN_TRIAGE', count: '<3' },
      { status: 'UNDER_INVESTIGATION', count: 12 },
      { status: 'AWAITING_REPORTER', count: 0 },
      { status: 'CONCLUDED', count: 14 },
      { status: 'INVALID', count: 3 },
      { status: 'ARCHIVED', count: 6 },
    ],
    byCategory: [
      {
        category: {
          id: '0193a7b0-0000-7000-8000-000000000901',
          code: 'DATA_LEAK',
          name: 'Vazamento de dados',
          active: true,
        },
        count: 31,
      },
      {
        category: {
          id: '0193a7b0-0000-7000-8000-000000000904',
          code: 'OLD',
          name: 'Categoria antiga',
          active: false,
        },
        count: '<3',
      },
    ],
    byReporterType: [
      { reporterType: 'EMPLOYEE', count: 20 },
      { reporterType: 'PARTNER', count: 17 },
      { reporterType: 'THIRD_PARTY', count: '<3' },
    ],
    byOutcome: [
      { outcome: 'SUBSTANTIATED', count: 8 },
      { outcome: 'PARTIALLY_SUBSTANTIATED', count: '<3' },
      { outcome: 'UNSUBSTANTIATED', count: 0 },
    ],
    timeToTriage: { medianSeconds: 9000, sample: 40 },
    timeToClose: { medianSeconds: null, sample: '<3' },
    ...overrides,
  };
}

export function monthlyOf(items?: readonly MonthlyItem[]): MonthlySeries {
  const list = items ?? [
    { month: '2026-09', received: 0, closed: 0 },
    { month: '2026-10', received: 7, closed: '<3' },
    { month: '2026-11', received: 14, closed: 4 },
  ];
  return {
    months: list.length,
    timeZone: 'America/Sao_Paulo',
    generatedAt: '2026-11-29T15:00:00.000Z',
    items: [...list],
  };
}
