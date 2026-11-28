type Json = Record<string, unknown>;

const asRecord = (value: unknown): Json | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : null;

/**
 * Códigos de erro de uma resposta da API: `code` no topo do corpo (erro de domínio, D56) e os itens de `message` (erros
 * de validação). Só os códigos: nunca o texto da API nem o que a pessoa enviou.
 */
export function errorCodes(body: unknown): string[] {
  const top = asRecord(body)?.['code'];
  return [...(typeof top === 'string' ? [top] : []), ...fieldErrorCodes(body)];
}

/** Códigos dos erros de validação (`message` com `{ code, path, message }`). */
export function fieldErrorCodes(body: unknown): string[] {
  const message = asRecord(body)?.['message'];
  if (!Array.isArray(message)) return [];
  return message
    .map((item) => asRecord(item)?.['code'])
    .filter((code): code is string => typeof code === 'string');
}

/**
 * Detalhe numérico de um erro de domínio (`details`, D56: só inteiros e códigos), por exemplo `assignedReports` do 409
 * `USER_HAS_ASSIGNED_REPORTS`. Qualquer outra coisa vira `null`.
 */
export function errorDetail(body: unknown, key: string): number | null {
  const value = asRecord(asRecord(body)?.['details'])?.[key];
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;
}
