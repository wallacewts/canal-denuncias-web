import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AdminApiConfiguration } from '@canal/shared/api/admin';
import {
  meSecurityControllerListSessions,
  meSecurityControllerRevokeSession,
} from '@canal/shared/api/admin/sessions';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { map, type Observable } from 'rxjs';
import type { OwnSession } from './sessions.types';

const handles = (...statuses: number[]) => new HttpContext().set(API_CALLER_HANDLES, statuses);

/**
 * Sessões da própria pessoa (AUTH-02) pelo cliente gerado. O encerramento trata 400 e 404 (sessão já encerrada) na
 * tela. A sessão atual nunca é encerrada por aqui: a API não apaga o cookie nesta rota; ela sai pelo "Sair".
 */
@Injectable({ providedIn: 'root' })
export class SessionsApi {
  private readonly http = inject(HttpClient);
  private readonly root = inject(AdminApiConfiguration).rootUrl;

  list(): Observable<OwnSession[]> {
    return meSecurityControllerListSessions(this.http, this.root).pipe(map((r) => r.body));
  }

  revoke(id: string): Observable<void> {
    return meSecurityControllerRevokeSession(this.http, this.root, { id }, handles(400, 404)).pipe(
      map(() => undefined),
    );
  }
}
