import { inject } from '@angular/core';
import { type CanActivateChildFn, type CanActivateFn, Router } from '@angular/router';
import { stepRoute } from './sign-in-flow';
import { StaffSession } from './staff-session';

/**
 * Toda tela interna exige sessão com segundo fator verificado (FR-011). Sem usuário em memória, tenta restaurar pelo
 * `/me` (o cookie sobrevive ao recarregar); sem sessão, vai ao login guardando o caminho só em memória. Com uma etapa
 * pendente em memória, leva à etapa (FR-012).
 */
export const authGuard: CanActivateFn & CanActivateChildFn = async (_route, state) => {
  const session = inject(StaffSession);
  const router = inject(Router);
  if (session.authenticated()) return true;
  const pending = session.pending();
  if (pending && !session.pendingExpired()) return router.parseUrl(stepRoute(pending.step));
  if (await session.restore()) return true;
  session.rememberReturn(state.url);
  // A restauração pode revelar uma etapa pendente (troca de senha exigida depois do segundo fator).
  const restored = session.pending();
  if (restored && !session.pendingExpired()) return router.parseUrl(stepRoute(restored.step));
  return router.parseUrl('/login');
};

/**
 * Decide se a declaração `data.ability` de uma rota libera a pessoa: ausente libera; texto exige aquela permissão; lista
 * exige qualquer uma delas (feature 010, R2: Configurações para `settings.sla`, `retention.manage` ou
 * `categories.manage`). Lista vazia ou valor de outro tipo nega. Usada pelo `permissionGuard` e pelo menu do `Shell`.
 */
export function routeAllowed(ability: unknown, can: (ability: string) => boolean): boolean {
  if (ability === undefined) return true;
  if (typeof ability === 'string') return can(ability);
  if (Array.isArray(ability)) return ability.some((a) => typeof a === 'string' && can(a));
  return false;
}

/**
 * Permissão exigida pela rota (`data.ability`), a partir das permissões efetivas da API (Q1, USERS-07). O front não
 * copia a matriz de perfis; a API continua checando cada rota.
 */
export const permissionGuard: CanActivateFn = (route) => {
  const session = inject(StaffSession);
  return (
    routeAllowed(route.data?.['ability'], (a) => session.can(a)) ||
    inject(Router).parseUrl('/acesso-negado')
  );
};
