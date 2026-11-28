import { expect, test } from '../fixtures/privacy-guards';
import { STAFF } from '../support/mock-api';
import { signInByApi } from './auth-helpers';

/** Gestão da equipe contra o simulador (feature 005). Contas e cenários em contracts/mock-users-api.md. */

test.describe('lista da equipe (US1)', () => {
  test('mostra a equipe, filtra e carrega mais sem repetir, sem levar nada para a URL', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.admin, { users: 'many' });
    await page.goto('/usuarios');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Usuários e perfis');
    const cards = page.getByTestId('user-card');
    await expect(cards).toHaveCount(50);
    await expect(cards.filter({ hasText: STAFF.admin })).toContainText('Você');

    while (await page.getByRole('button', { name: 'Carregar mais' }).isVisible()) {
      const before = await cards.count();
      await page.getByRole('button', { name: 'Carregar mais' }).click();
      await expect(cards).not.toHaveCount(before);
    }
    const emails = await cards.getByTestId('user-email').allTextContents();
    expect(emails.length).toBeGreaterThan(50);
    expect(new Set(emails).size).toBe(emails.length);
    await expect(page.getByRole('status').filter({ hasText: 'carregada' })).toBeVisible();

    await page.getByLabel('Status').selectOption('BLOCKED');
    await expect(cards).toHaveCount(1);
    await expect(cards).toContainText(STAFF.bloqueada);
    await expect(cards).toContainText('Bloqueada');
    await page.getByLabel('Perfil').selectOption('ADMIN');
    await expect(page.getByText('Ninguém com esses filtros.')).toBeVisible();
    await page.getByRole('button', { name: 'Limpar filtros' }).first().click();
    await expect(cards).toHaveCount(50);
    await expect(page).toHaveURL(/\/usuarios$/);
  });

  test('sem a permissão de gerir a equipe: sem o item no menu e acesso negado pelo endereço', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.semPermissoes);
    await page.goto('/painel');
    await expect(
      page
        .getByRole('navigation', { name: 'Menu' })
        .getByRole('link', { name: 'Usuários e perfis' }),
    ).toHaveCount(0);
    await page.goto('/usuarios');
    await expect(page).toHaveURL(/\/acesso-negado$/);
  });
});
