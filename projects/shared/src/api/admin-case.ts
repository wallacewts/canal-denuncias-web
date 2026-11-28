/*
 * Entry point `@canal/shared/api/admin/case`: funções geradas da gestão do caso (CASE-01 a CASE-07: transição,
 * atribuição, prioridade, conflito, notas e linha do tempo), usadas só pelas telas da tratativa, carregadas sob demanda
 * (feature 008, R1); mensagens da equipe (MSG-03 e MSG-04) e pessoas bloqueáveis (CASE-09) desde a feature 012.
 * Importadas do próprio arquivo de cada rota, como as outras entradas por área.
 */
export * from '../lib/api/generated/admin/fn/admin/case-admin-controller-assign';
export * from '../lib/api/generated/admin/fn/admin/case-admin-controller-assignable';
export * from '../lib/api/generated/admin/fn/admin/case-admin-controller-block-self';
export * from '../lib/api/generated/admin/fn/admin/case-admin-controller-block';
export * from '../lib/api/generated/admin/fn/admin/case-admin-controller-blockable';
export * from '../lib/api/generated/admin/fn/admin/case-admin-controller-list-blocks';
export * from '../lib/api/generated/admin/fn/admin/case-admin-controller-priority';
export * from '../lib/api/generated/admin/fn/admin/case-admin-controller-transition';
export * from '../lib/api/generated/admin/fn/admin/case-admin-controller-unassign';
export * from '../lib/api/generated/admin/fn/admin/case-admin-controller-unblock';
export * from '../lib/api/generated/admin/fn/admin/case-notes-controller-create';
export * from '../lib/api/generated/admin/fn/admin/case-notes-controller-history';
export * from '../lib/api/generated/admin/fn/admin/case-notes-controller-list';
export * from '../lib/api/generated/admin/fn/admin/staff-messages-controller-list';
export * from '../lib/api/generated/admin/fn/admin/staff-messages-controller-send';
