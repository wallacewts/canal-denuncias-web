const REVOKE_DELAY_MS = 1_000;

/**
 * Entrega um `Blob` ao navegador como download (feature 015 R5; base do `downloadTextFile`). Âncora com `download`, fora
 * do documento: não usa nenhum sink de Trusted Types, não abre o conteúdo e não precisa mudar a CSP. A URL é liberada um
 * instante depois do clique: liberar na hora pode cancelar o download em alguns navegadores (Firefox). O nome do arquivo
 * é escolhido por quem chama e nunca deve levar dado sensível do denunciante.
 */
export function downloadFile(fileName: string, blob: Blob, doc: Document = document): void {
  const url = URL.createObjectURL(blob);
  const link = doc.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
}
