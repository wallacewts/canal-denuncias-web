import type { AdminCategory } from './categories.types';

/** Categoria para os testes (formato do contrato, `GET /categories`). */
export const category = (overrides: Partial<AdminCategory> = {}): AdminCategory => ({
  id: '0193a7b0-0000-7000-8000-0000000000c1',
  code: 'DATA_LEAK',
  name: 'Vazamento de dados',
  description: 'Dados expostos ou acessados indevidamente.',
  active: true,
  sortOrder: 10,
  ...overrides,
});
