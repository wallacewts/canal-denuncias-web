/*
 * Entry point `@canal/shared/api/public`: cliente gerado de `openapi/public.json` (rotas /api/public/v1).
 * Pode ser importado pelo portal e pelo backoffice. Os arquivos gerados ficam em `../lib/api/generated/public/` e
 * nunca são editados à mão (`npm run api:sync && npm run api:generate`).
 *
 * As funções das rotas ficam em entradas próprias por área (`@canal/shared/api/public/reports`), pelo mesmo motivo das
 * do cliente administrativo: um índice com todas as funções, alcançado pelo bundle inicial, levaria todas para ele.
 */
export * from '../lib/api/generated/public/models';
export { Api as PublicApi } from '../lib/api/generated/public/api';
export {
  ApiConfiguration as PublicApiConfiguration,
  provideApiConfiguration as providePublicApiConfiguration,
} from '../lib/api/generated/public/api-configuration';
export type { ApiBody } from './api-body';
