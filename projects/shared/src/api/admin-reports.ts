/*
 * Entry point `@canal/shared/api/admin/reports`: funções geradas da caixa e do detalhe de denúncias (REP-03 e REP-04),
 * usadas só pelas telas de denúncias, carregadas sob demanda. Importadas do próprio arquivo de cada rota (feature 005,
 * R10; feature 007, R1). A lista de categorias para o filtro da caixa (CAT-05) entra na feature 012.
 */
export * from '../lib/api/generated/admin/fn/admin/reports-admin-controller-detail';
export * from '../lib/api/generated/admin/fn/admin/reports-admin-controller-list';
export * from '../lib/api/generated/admin/fn/admin/report-categories-controller-list';
