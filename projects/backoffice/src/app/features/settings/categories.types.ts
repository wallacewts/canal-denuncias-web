import type { ApiBody } from '@canal/shared/api/admin';
import type {
  CategoriesAdminControllerCreate$Params,
  CategoriesAdminControllerUpdate$Params,
  categoriesAdminControllerList,
} from '@canal/shared/api/admin/settings';

/** Categoria administrativa (CAT-02), derivada do cliente gerado: código imutável, nunca excluída. */
export type AdminCategory = ApiBody<typeof categoriesAdminControllerList>[number];
export type NewCategory = CategoriesAdminControllerCreate$Params['body'];
export type CategoryChanges = CategoriesAdminControllerUpdate$Params['body'];
