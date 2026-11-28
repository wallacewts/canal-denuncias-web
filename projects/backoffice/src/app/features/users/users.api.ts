import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AdminApiConfiguration } from '@canal/shared/api/admin';
import {
  usersControllerChangeRoles,
  usersControllerChangeStatus,
  usersControllerCreate,
  usersControllerGet,
  usersControllerList,
  usersControllerResetMfa,
  usersControllerUpdateName,
} from '@canal/shared/api/admin/users';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { map, type Observable } from 'rxjs';
import type {
  CreatedUser,
  NewUser,
  Role,
  StaffUser,
  StaffUserPage,
  UserFilters,
  UserStatus,
} from './users.types';

/** Página da lista (research R3; o contrato aceita de 1 a 100). */
export const PAGE_SIZE = 50;

const handles = (...statuses: number[]) => new HttpContext().set(API_CALLER_HANDLES, statuses);
const body = <T>(source: Observable<{ body: T }>): Observable<T> => source.pipe(map((r) => r.body));

/**
 * Rotas de equipe (USERS-02 a USERS-06) pelo cliente gerado. Os 409 com código e os 404 são tratados pela tela; os
 * demais erros seguem a base de erros do backoffice (research R5).
 */
@Injectable({ providedIn: 'root' })
export class UsersApi {
  private readonly http = inject(HttpClient);
  private readonly root = inject(AdminApiConfiguration).rootUrl;

  list(filters: UserFilters, after: string | null = null): Observable<StaffUserPage> {
    return body(
      usersControllerList(this.http, this.root, {
        limit: PAGE_SIZE,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.role ? { role: filters.role } : {}),
        ...(after ? { after } : {}),
      }),
    );
  }

  /** 409 `EMAIL_ALREADY_REGISTERED`. A senha provisória da resposta vai só para o diálogo da senha (research R2). */
  create(user: NewUser): Observable<CreatedUser> {
    return body(
      usersControllerCreate(
        this.http,
        this.root,
        { body: { name: user.name, email: user.email, roles: [...user.roles] } },
        handles(409),
      ),
    );
  }

  get(id: string): Observable<StaffUser> {
    return body(usersControllerGet(this.http, this.root, { id }, handles(404)));
  }

  updateName(id: string, name: string): Observable<StaffUser> {
    return body(
      usersControllerUpdateName(this.http, this.root, { id, body: { name } }, handles(404)),
    );
  }

  /** 409 `LAST_ACTIVE_ADMIN` e `USER_HAS_ASSIGNED_REPORTS` (com `details.assignedReports`). */
  changeStatus(id: string, status: UserStatus): Observable<StaffUser> {
    return body(
      usersControllerChangeStatus(
        this.http,
        this.root,
        { id, body: { status } },
        handles(409, 404),
      ),
    );
  }

  /** 409 `LAST_ACTIVE_ADMIN` e `USER_HAS_ASSIGNED_REPORTS` (ao tirar o perfil de Analista). */
  changeRoles(id: string, roles: readonly Role[]): Observable<StaffUser> {
    return body(
      usersControllerChangeRoles(
        this.http,
        this.root,
        { id, body: { roles: [...roles] } },
        handles(409, 404),
      ),
    );
  }

  resetMfa(id: string): Observable<void> {
    return usersControllerResetMfa(this.http, this.root, { id }, handles(404)).pipe(
      map(() => undefined),
    );
  }
}
