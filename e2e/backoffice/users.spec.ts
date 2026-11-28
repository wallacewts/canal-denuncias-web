import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { STAFF } from '../support/mock-api';
import { reloadWhenSettled } from '../support/reload';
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

test.describe('cadastro (US2)', () => {
  async function openCreate(page: Page, name: string, email: string) {
    await page.getByRole('button', { name: 'Cadastrar pessoa' }).click();
    const dialog = page.getByRole('dialog', { name: 'Cadastrar pessoa' });
    await dialog.getByLabel('Nome').fill(name);
    await dialog.getByLabel('E-mail').fill(email);
    await dialog.getByRole('checkbox', { name: /Analista/ }).check();
    await dialog.getByRole('button', { name: 'Cadastrar' }).click();
    return dialog;
  }

  test('a senha provisória aparece uma vez, some ao fechar e não volta; e-mail repetido fica no campo', async ({
    page,
    request,
    privacyGuards,
  }) => {
    await signInByApi(page, request, STAFF.admin);
    await page.goto('/usuarios');
    await openCreate(page, 'Nova SIMULADA', 'nova.e2e.SIMULADA@canal.test');
    const shown = page.getByTestId('temporary-password');
    await expect(shown).toBeVisible();
    const password = ((await shown.textContent()) ?? '').trim();
    expect(password).toMatch(/^SIMULADA-.{11}$/);
    privacyGuards.trackSensitive(password);
    await expect(page.getByRole('dialog')).toContainText('canal seguro');

    await page.getByRole('button', { name: 'Fechar' }).click();
    await expect(page.getByText(password)).toHaveCount(0);
    const card = page.getByTestId('user-card').filter({ hasText: 'nova.e2e.SIMULADA@canal.test' });
    await expect(card).toContainText('Aguardando o primeiro acesso');
    await expect(page.getByRole('status').filter({ hasText: 'Pessoa cadastrada.' })).toBeVisible();

    await reloadWhenSettled(page);
    await expect(page.getByTestId('user-card').first()).toBeVisible();
    await expect(page.getByText(password)).toHaveCount(0);

    const again = await openCreate(page, 'Outra', 'NOVA.E2E.simulada@canal.test');
    await expect(again).toContainText('Já existe uma pessoa da equipe com este e-mail.');
    await expect(again.getByLabel('Nome')).toHaveValue('Outra');
  });

  test('encerramento da sessão com a senha aberta (saída em outra aba): a senha some e não volta', async ({
    page,
    request,
    context,
    privacyGuards,
  }) => {
    const mock = await signInByApi(page, request, STAFF.admin);
    await page.goto('/usuarios');
    await openCreate(page, 'Outra Nova SIMULADA', 'outra.e2e.SIMULADA@canal.test');
    const password = ((await page.getByTestId('temporary-password').textContent()) ?? '').trim();
    privacyGuards.trackSensitive(password);

    const other = await context.newPage();
    await other.setExtraHTTPHeaders({ 'x-mock-session': mock.session });
    await other.goto('/painel');
    await other.locator('mat-toolbar').getByRole('button', { name: 'Sair' }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText(password)).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.goBack();
    await expect(page.getByText(password)).toHaveCount(0);
    await other.close();
  });
});
