import { expect, test } from '../fixtures/privacy-guards';
import { expectNoBlocking } from '../support/a11y';
import { COLOR_SCHEMES } from '../support/contrast';
import { expectNoHorizontalScroll, NARROW_VIEWPORTS } from '../support/layout';
import { STAFF } from '../support/mock-api';
import { signInByApi } from './auth-helpers';

/** Painel inicial por perfil contra o simulador (feature 017, US1; contracts/dashboard-screen.md). */

const card = (page: import('@playwright/test').Page, kind: string) =>
  page.locator(`[data-card="${kind}"]`);

test.describe('painel por perfil (US1)', () => {
  test('Analista: atribuídas a ela, com as vencidas, e o atalho para a caixa filtrada', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.analistaComDenuncias);
    await page.goto('/painel');
    await expect(page.locator('h1')).toHaveText('Painel');
    const assigned = card(page, 'assigned');
    await expect(assigned.getByTestId('count')).toHaveText('3');
    await expect(assigned.getByTestId('overdue')).toHaveText(/^\d+ vencidas?$/);
    await expect(card(page, 'awaitingTriage')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Ver relatórios' })).toHaveCount(0);
    await assigned.getByRole('link', { name: 'Ver atribuídas a você' }).click();
    await expect(page).toHaveURL(/\/denuncias\?assignedTo=me$/);
    await expect(page.getByTestId('report-row')).toHaveCount(3);
  });

  test('Gestora: três cartões, atalhos com status Recebida e vencidas, e os relatórios', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora);
    await page.goto('/painel');
    for (const kind of ['assigned', 'awaitingTriage', 'overdue'])
      await expect(card(page, kind).getByTestId('count')).toHaveText(/^\d+( ou mais)?$/);
    await expect(page.getByRole('link', { name: 'Ver relatórios' })).toHaveAttribute(
      'href',
      '/relatorios',
    );
    await card(page, 'awaitingTriage')
      .getByRole('link', { name: 'Ver aguardando triagem' })
      .click();
    await expect(page).toHaveURL(/\/denuncias\?status=RECEIVED$/);
    await page.goBack();
    await card(page, 'overdue').getByRole('link', { name: 'Ver vencidas' }).click();
    await expect(page).toHaveURL(/\/denuncias\?overdue=true$/);
  });

  test('DPO: só o atalho dos relatórios', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.dpo);
    await page.goto('/painel');
    await expect(page.getByRole('link', { name: 'Ver relatórios' })).toBeVisible();
    await expect(page.locator('[data-card]')).toHaveCount(0);
  });

  test('Administradora: orientação para usar o menu', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.admin);
    await page.goto('/painel');
    await expect(page.getByText('Nada para mostrar no painel')).toBeVisible();
    await expect(page.getByText('Use o menu para abrir as telas do seu perfil.')).toBeVisible();
  });

  test('caixa indisponível: cada cartão mostra a falha e "Tentar de novo"', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora, { reports: 'error' });
    await page.goto('/painel');
    await expect(card(page, 'awaitingTriage')).toContainText(
      'Não foi possível carregar este número.',
    );
    await expect(
      card(page, 'overdue').getByRole('button', { name: 'Tentar de novo' }),
    ).toBeVisible();
  });
});

for (const scheme of COLOR_SCHEMES) {
  test.describe(`painel (${scheme})`, () => {
    test.use({ colorScheme: scheme });
    test('sem violação séria ou crítica', async ({ page, request }) => {
      await signInByApi(page, request, STAFF.gestora);
      await page.goto('/painel');
      await expect(card(page, 'overdue').getByTestId('count')).toBeVisible();
      await expectNoBlocking(page, 'painel');
    });
    for (const viewport of NARROW_VIEWPORTS) {
      test(`sem rolagem horizontal em ${viewport.name}`, async ({ page, request }) => {
        await signInByApi(page, request, STAFF.gestora);
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto('/painel');
        await expect(card(page, 'overdue').getByTestId('count')).toBeVisible();
        await expectNoHorizontalScroll(page);
      });
    }
  });
}
