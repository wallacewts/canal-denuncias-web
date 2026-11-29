/*
 * Entry point `@canal/shared/api/admin/reporting`: funções geradas dos indicadores agregados (REPT-01 a REPT-03: resumo,
 * série mensal e exportação CSV), usadas só pela tela de relatórios, carregada sob demanda (feature 017, R3).
 */
export * from '../lib/api/generated/admin/fn/admin/reporting-controller-export-csv';
export * from '../lib/api/generated/admin/fn/admin/reporting-controller-monthly';
export * from '../lib/api/generated/admin/fn/admin/reporting-controller-summary';
