/**
 * Entrada secundária com a mensagem do 429 com `Retry-After` (feature 013), usada só por código carregado sob demanda
 * (consulta e mensagens do portal, telas de entrada do backoffice). Fica fora de `@canal/shared/http` de propósito: o
 * bundle inicial importa aquela entrada, e o build colocaria no bundle inicial todo arquivo que ela reexporta.
 */
export { TOO_MANY_MESSAGES_LEAD, tooManyAttempts } from './lib/http/too-many-attempts';
