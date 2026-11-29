import { HttpContextToken, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { ReporterSession } from '../session/reporter-session';
import { apiPath } from './api.interceptor';
import { API_POLICY } from './api-policy';

/**
 * Credencial do denunciante para UMA requisição, no lugar da `ReporterSession` (feature 014, R2): o envio dos anexos do
 * wizard usa a credencial aberta com o protocolo e a chave recém-criados, sem trocar a de um acompanhamento aberto na
 * mesma aba. Vale só nas rotas de `bearerFor` da política; a credencial fica só na memória de quem chama.
 */
export const REPORTER_BEARER = new HttpContextToken<string | null>(() => null);

/**
 * Aplica a política de credenciais do app às chamadas `api:` (FTRV-03).
 * - Portal: `credentials: 'omit'`, para nunca enviar cookies, nem para a API no mesmo domínio. O token do
 *   denunciante vai em `Authorization: Bearer` só nas rotas de `bearerFor` (`/public/v1/me/` e o encerramento do
 *   acesso).
 * - Backoffice: `withCredentials`, para enviar o cookie HttpOnly da sessão da equipe.
 * Roda antes do `apiInterceptor`, enquanto a URL ainda tem o prefixo `api:`.
 */
export const credentialsInterceptor: HttpInterceptorFn = (req, next) => {
  const path = apiPath(req.url);
  if (path === null) {
    return next(req);
  }
  const policy = inject(API_POLICY);

  if (policy.withCredentials) {
    return next(req.clone({ withCredentials: true }));
  }

  const token = bearerRoute(policy.bearerFor, path)
    ? (req.context.get(REPORTER_BEARER) ?? inject(ReporterSession).token())
    : null;
  return next(
    req.clone({
      withCredentials: false,
      credentials: 'omit',
      setHeaders: token ? { Authorization: `Bearer ${token}` } : {},
    }),
  );
};

/** Item terminado em `/` é prefixo; os outros valem só para o caminho exato. */
function bearerRoute(routes: readonly string[] | null, path: string): boolean {
  return (routes ?? []).some((route) =>
    route.endsWith('/') ? path.startsWith(route) : path === route,
  );
}
