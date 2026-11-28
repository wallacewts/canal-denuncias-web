/*
 * Entry point `@canal/shared/api/admin/sessions`: sessões da própria pessoa (AUTH-02), usadas só pela seção de sessões do
 * "Meu perfil", carregada sob demanda (feature 010, R1). Fora de `admin/auth`, que vai no bundle inicial.
 */
export * from '../lib/api/generated/admin/fn/admin/me-security-controller-list-sessions';
export * from '../lib/api/generated/admin/fn/admin/me-security-controller-revoke-session';
