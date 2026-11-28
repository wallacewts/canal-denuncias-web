import type { ApiBody } from '@canal/shared/api/admin';
import type { meSecurityControllerListSessions } from '@canal/shared/api/admin/sessions';

/**
 * Sessão aberta da própria pessoa (AUTH-02), derivada do cliente gerado. O `id` é o identificador público da API (nunca
 * o valor do cookie) e só serve para o encerramento: não aparece na tela.
 */
export type OwnSession = ApiBody<typeof meSecurityControllerListSessions>[number];
