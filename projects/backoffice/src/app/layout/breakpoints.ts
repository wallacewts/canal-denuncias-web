/**
 * Pontos de quebra do backoffice (docs/design-system/tokens.json, família `layout`). Media query não aceita `var()`:
 * o valor fica só aqui, com o nome do token.
 */

/** `breakpoint-nav-drawer`: até esta largura o menu é gaveta; o menu lateral fixo só aparece de 1024 px para cima. */
export const NAV_DRAWER_MAX_WIDTH = '1023.98px';

/** Consulta do `BreakpointObserver` para o menu em gaveta. */
export const NAV_DRAWER_QUERY = `(max-width: ${NAV_DRAWER_MAX_WIDTH})`;
