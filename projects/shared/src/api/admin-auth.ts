/*
 * Entry point `@canal/shared/api/admin/auth`: funções geradas de entrada da equipe (AUTH-01 a AUTH-05, USERS-07), usadas
 * pelo bundle inicial do backoffice (guards e sessão). Cada rota é importada do próprio arquivo gerado, nunca do índice
 * `functions`: assim o bundle inicial não alcança as funções das telas carregadas sob demanda (feature 005, R10).
 */
export * from '../lib/api/generated/admin/fn/admin/auth-controller-challenge';
export * from '../lib/api/generated/admin/fn/admin/auth-controller-confirm-enrollment';
export * from '../lib/api/generated/admin/fn/admin/auth-controller-enroll';
export * from '../lib/api/generated/admin/fn/admin/auth-controller-sign-in';
export * from '../lib/api/generated/admin/fn/admin/auth-controller-sign-out';
export * from '../lib/api/generated/admin/fn/admin/me-controller-me';
export * from '../lib/api/generated/admin/fn/admin/me-security-controller-change-password';
