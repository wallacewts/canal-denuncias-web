/**
 * Conferência das respostas do acompanhamento em tempo de execução. Toda resposta é conferida com as chaves exatas do
 * contrato: uma resposta inesperada (inclusive com um campo a mais, como um nome) vira erro, nunca dado na tela.
 */

/** Resposta da API fora do formato esperado. A mensagem nunca repete o conteúdo recebido. */
export class InvalidTrackingResponseError extends Error {
  constructor(what: string) {
    super(`Resposta da API fora do formato esperado: ${what}`);
    this.name = 'InvalidTrackingResponseError';
  }
}

export type Rec = Record<string, unknown>;
export const isRecord = (v: unknown): v is Rec =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
export const hasExactKeys = (v: Rec, keys: readonly string[]) =>
  Object.keys(v).length === keys.length && keys.every((k) => k in v);
export const isFilledText = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
export const isDate = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
export const isOneOf = <T extends string>(v: unknown, list: readonly T[]): v is T =>
  typeof v === 'string' && (list as readonly string[]).includes(v);
