import { HttpErrorResponse } from '@angular/common/http';

/**
 * Canal indisponível (PINF-04, feature 009): o nginx do portal responde 502 ou 504 quando a API não responde, e a API
 * responde 503 sem `code` quando uma dependência cai. Falta de conexão (0) e erro interno (500) não entram aqui.
 */
export const SERVICE_UNAVAILABLE_STATUSES = [502, 503, 504] as const;

export function isServiceUnavailable(error: unknown): boolean {
  return (
    error instanceof HttpErrorResponse &&
    (SERVICE_UNAVAILABLE_STATUSES as readonly number[]).includes(error.status)
  );
}
