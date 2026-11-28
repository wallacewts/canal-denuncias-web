/*
 * Entry point `@canal/shared/api/admin`: cliente gerado de `openapi/admin.json` (rotas /api/admin/v1).
 * SÓ o backoffice pode importar: o lint reprova este import dentro de projects/portal. Os arquivos gerados ficam em
 * `../lib/api/generated/admin/` e nunca são editados à mão (`npm run api:sync && npm run api:generate`).
 *
 * As funções das rotas ficam em entradas próprias por área (`@canal/shared/api/admin/auth`, `/users`), cada uma
 * importando os arquivos gerados das suas rotas: um índice com todas as funções, alcançado pelo bundle inicial, levaria
 * para ele as funções das telas carregadas sob demanda (feature 005, R10).
 */
export * from '../lib/api/generated/admin/models';
export { Api as AdminApi } from '../lib/api/generated/admin/api';
export {
  ApiConfiguration as AdminApiConfiguration,
  provideApiConfiguration as provideAdminApiConfiguration,
} from '../lib/api/generated/admin/api-configuration';
export type { ApiBody } from './api-body';
