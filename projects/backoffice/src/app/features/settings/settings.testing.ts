import type { Setting } from './settings.types';

/** Parâmetro para os testes (formato do contrato, `GET /settings`). */
export const setting = (overrides: Partial<Setting> = {}): Setting => ({
  key: 'sla.triageHours',
  value: 72,
  unit: 'HOURS',
  min: 1,
  max: 720,
  editable: true,
  updatedAt: '2026-11-20T15:30:00.000Z',
  ...overrides,
});
