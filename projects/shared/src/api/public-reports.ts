/*
 * Entry point `@canal/shared/api/public/reports`: funções geradas do envio de denúncia (CAT-01 e REP-02), usadas só pelo
 * fluxo da nova denúncia, carregado sob demanda. Importadas do próprio arquivo de cada rota, como as do backoffice
 * (feature 005, R10): cada função gerada tem uma atribuição (`fn.PATH = ...`) que impede o tree shaking, e um índice
 * alcançado pelo bundle inicial levaria todas para ele.
 */
export * from '../lib/api/generated/public/fn/public/categories-public-controller-list';
export * from '../lib/api/generated/public/fn/public/reports-public-controller-submit';
