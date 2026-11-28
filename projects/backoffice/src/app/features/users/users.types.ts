import type { ApiBody } from '@canal/shared/api/admin';
import type {
  usersControllerCreate,
  usersControllerGet,
  usersControllerList,
  UsersControllerList$Params,
} from '@canal/shared/api/admin/users';

/**
 * Tipos da tela da equipe, derivados do cliente gerado de `openapi/admin.json` (USERS-02 a USERS-06): nenhum formato de
 * resposta escrito à mão (research R1). A API nunca devolve senha, segredo do autenticador nem códigos de recuperação.
 */
export type StaffUser = ApiBody<typeof usersControllerGet>;
export type StaffUserPage = ApiBody<typeof usersControllerList>;
export type CreatedUser = ApiBody<typeof usersControllerCreate>;
export type Role = StaffUser['roles'][number];
export type UserStatus = StaffUser['status'];

/** Filtros da lista: só em memória, nunca na URL (research R3). */
export interface UserFilters {
  readonly status: NonNullable<UsersControllerList$Params['status']> | null;
  readonly role: NonNullable<UsersControllerList$Params['role']> | null;
}

export interface NewUser {
  readonly name: string;
  readonly email: string;
  readonly roles: readonly Role[];
}
