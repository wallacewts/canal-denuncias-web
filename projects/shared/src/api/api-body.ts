import type { Observable } from 'rxjs';

/**
 * Corpo da resposta de uma função do cliente gerado (`Observable<StrictHttpResponse<T>>` → `T`). Serve para derivar os
 * tipos de tela das assinaturas geradas, sem escrever formatos de resposta à mão (constituição, princípio V).
 */
export type ApiBody<F> = F extends (...args: never[]) => Observable<{ body: infer B }> ? B : never;
