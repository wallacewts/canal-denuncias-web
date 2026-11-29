import { downloadFile } from './blob-file';

/**
 * Gera um arquivo de texto no próprio navegador, sem chamada ao servidor (feature 002 R7, feature 004 R7), entregue por
 * `downloadFile` (âncora com `download`, URL liberada um instante depois). O nome do arquivo é escolhido por quem chama e
 * nunca deve levar dado sensível.
 */
export function downloadTextFile(fileName: string, text: string, doc: Document = document): void {
  downloadFile(fileName, new Blob([text], { type: 'text/plain;charset=utf-8' }), doc);
}
