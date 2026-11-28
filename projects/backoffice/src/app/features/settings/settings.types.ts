import type { ApiBody } from '@canal/shared/api/admin';
import type { settingsControllerList } from '@canal/shared/api/admin/settings';

/**
 * Parâmetro do sistema (CAT-03), derivado do cliente gerado de `openapi/admin.json`: nenhum formato escrito à mão.
 * Unidade, limites e quem pode editar (`editable`) vêm da API (princípio III).
 */
export type Setting = ApiBody<typeof settingsControllerList>[number];
export type SettingKey = Setting['key'];
export type SettingUnit = Setting['unit'];
