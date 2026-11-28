import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AdminApiConfiguration } from '@canal/shared/api/admin';
import {
  categoriesAdminControllerCreate,
  categoriesAdminControllerList,
  categoriesAdminControllerUpdate,
} from '@canal/shared/api/admin/settings';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { map, type Observable } from 'rxjs';
import type { AdminCategory, CategoryChanges, NewCategory } from './categories.types';

const handles = (...statuses: number[]) => new HttpContext().set(API_CALLER_HANDLES, statuses);

/**
 * Categorias administrativas (CAT-02) pelo cliente gerado. Criar trata 400 e 409 `CATEGORY_CODE_TAKEN`; editar trata
 * 400 e 404. Os demais erros, e todos os da lista, seguem a base de erros.
 */
@Injectable({ providedIn: 'root' })
export class CategoriesApi {
  private readonly http = inject(HttpClient);
  private readonly root = inject(AdminApiConfiguration).rootUrl;

  list(): Observable<AdminCategory[]> {
    return categoriesAdminControllerList(this.http, this.root).pipe(map((r) => r.body));
  }

  create(body: NewCategory): Observable<AdminCategory> {
    return categoriesAdminControllerCreate(this.http, this.root, { body }, handles(400, 409)).pipe(
      map((r) => r.body),
    );
  }

  update(id: string, body: CategoryChanges): Observable<AdminCategory> {
    return categoriesAdminControllerUpdate(
      this.http,
      this.root,
      { id, body },
      handles(400, 404),
    ).pipe(map((r) => r.body));
  }
}
