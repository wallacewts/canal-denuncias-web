import type { StaffUser } from './users.types';

/** Pessoa da equipe para os testes (formato do contrato). */
export const staffUser = (overrides: Partial<StaffUser> = {}): StaffUser => ({
  id: '0193a7b0-0000-7000-8000-000000000001',
  name: 'Ana Souza',
  email: 'ana@x.test',
  roles: ['ANALYST'],
  status: 'ACTIVE',
  mfaEnabled: true,
  passwordChangeRequired: false,
  lastLoginAt: '2026-11-20T15:30:00.000Z',
  createdAt: '2026-11-01T12:00:00.000Z',
  updatedAt: '2026-11-01T12:00:00.000Z',
  ...overrides,
});
