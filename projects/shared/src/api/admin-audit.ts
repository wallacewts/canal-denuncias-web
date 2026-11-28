/*
 * Entry point `@canal/shared/api/admin/audit`: funções geradas da trilha de auditoria (AUDIT-06 e AUDIT-07: consulta e
 * verificação de integridade), usadas só pela tela da trilha, carregada sob demanda (feature 011, R1). Importadas do
 * próprio arquivo de cada rota, como as outras entradas por área.
 */
export * from '../lib/api/generated/admin/fn/admin/audit-controller-list';
export * from '../lib/api/generated/admin/fn/admin/audit-controller-verify';
