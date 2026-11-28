/*
 * Entry point `@canal/shared/api/admin/settings`: funções geradas do catálogo (CAT-02 e CAT-03: parâmetros e categorias
 * administrativas), usadas só pela tela de Configurações, carregada sob demanda (feature 010, R1). Importadas do próprio
 * arquivo de cada rota, como as outras entradas por área.
 */
export * from '../lib/api/generated/admin/fn/admin/categories-admin-controller-create';
export * from '../lib/api/generated/admin/fn/admin/categories-admin-controller-list';
export * from '../lib/api/generated/admin/fn/admin/categories-admin-controller-update';
export * from '../lib/api/generated/admin/fn/admin/settings-controller-list';
export * from '../lib/api/generated/admin/fn/admin/settings-controller-update';
