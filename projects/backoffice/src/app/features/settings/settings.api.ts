import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AdminApiConfiguration } from '@canal/shared/api/admin';
import { settingsControllerList, settingsControllerUpdate } from '@canal/shared/api/admin/settings';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { map, type Observable } from 'rxjs';
import type { Setting } from './settings.types';

const handles = (...statuses: number[]) => new HttpContext().set(API_CALLER_HANDLES, statuses);

/**
 * Parâmetros (CAT-03) pelo cliente gerado. Na alteração, 400 (valor recusado), 403 (sem a habilidade da chave) e 404
 * (chave fora do catálogo) são tratados pela tela; os demais erros, e todos os da lista, seguem a base de erros.
 */
@Injectable({ providedIn: 'root' })
export class SettingsApi {
  private readonly http = inject(HttpClient);
  private readonly root = inject(AdminApiConfiguration).rootUrl;

  list(): Observable<Setting[]> {
    return settingsControllerList(this.http, this.root).pipe(map((r) => r.body));
  }

  update(key: string, value: number): Observable<Setting> {
    return settingsControllerUpdate(
      this.http,
      this.root,
      { key, body: { value } },
      handles(400, 403, 404),
    ).pipe(map((r) => r.body));
  }
}
