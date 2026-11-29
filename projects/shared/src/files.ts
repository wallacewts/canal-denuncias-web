/**
 * Entrada secundária para gerar arquivos no navegador (ex.: comprovante do portal, códigos de recuperação e anexos
 * baixados no backoffice). Código carregado sob demanda importa daqui, e não do barril `@canal/shared` (ver src/http.ts).
 */
export { downloadFile } from './lib/files/blob-file';
export { downloadTextFile } from './lib/files/text-file';
