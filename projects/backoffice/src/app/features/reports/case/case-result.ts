import type { CaseFailure } from '../case-messages';
import type { ReportCaseState } from '../case.types';

/**
 * Resultado de uma ação da tratativa (diálogos, bloco da tratativa e painéis) para a página do detalhe (R4):
 * - `applied`: escrita aceita; o estado do caso é aplicado sobre o detalhe e a mensagem é anunciada;
 * - `changed`: a denúncia mudou (409); a página anuncia e recarrega o detalhe;
 * - `gone`: 404 ou 410; a página descarta tudo e mostra a mensagem da feature 007;
 * - `left`: a pessoa declarou conflito (ou a Gestora bloqueou a si mesma); a página volta para a caixa.
 */
export type CaseResult =
  | { readonly kind: 'applied'; readonly state: ReportCaseState; readonly message: string }
  | { readonly kind: 'changed'; readonly message: string }
  | { readonly kind: 'gone'; readonly view: 'not-found' | 'shredded' }
  | { readonly kind: 'left' };

/**
 * Recusa que encerra a ação (o diálogo fecha com ela) ou `null` quando a ação continua aberta com a mensagem
 * (400 de requisito, 409 da atribuição ou do bloqueio) ou com a mensagem padrão do errorInterceptor (503, 5xx, 403).
 */
export function closingResult(failure: CaseFailure): CaseResult | null {
  switch (failure.kind) {
    case 'changed':
      return { kind: 'changed', message: failure.message };
    case 'not-found':
    case 'shredded':
      return { kind: 'gone', view: failure.kind };
    default:
      return null;
  }
}

/** Mensagem a mostrar dentro da ação que continua aberta (vazia quando o errorInterceptor já avisou). */
export const stayingMessage = (failure: CaseFailure): string =>
  failure.kind === 'invalid' || failure.kind === 'refused' ? failure.message : '';
