import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { STAFF } from '../support/mock-api';
import { expectNoHorizontalScroll } from '../support/layout';
import { signInByApi } from './auth-helpers';

/**
 * Caixa e detalhe de denúncias contra o simulador (feature 007; contracts/mock-reports-api.md). As guardas de
 * privacidade estão ativas: protocolo e relato nunca na URL, no título, no armazenamento ou no console.
 */

const rows = (page: Page) => page.getByTestId('report-row');

/** Carrega a caixa inteira com "Carregar mais" e devolve os protocolos na ordem da tela. */
async function loadAll(page: Page): Promise<string[]> {
  await expect(rows(page).first()).toBeVisible();
  const more = page.getByRole('button', { name: 'Carregar mais' });
  while (await more.isVisible()) {
    const before = await rows(page).count();
    await more.click();
    await expect(rows(page)).not.toHaveCount(before);
  }
  return rows(page).locator('a').allTextContents();
}

test.describe('caixa de denúncias (US1)', () => {
  test.beforeEach(({ privacyGuards }) => {
    privacyGuards.trackSensitive('DV-SIMUL-00001');
    privacyGuards.trackSensitive('Relato máximo SIMULADO');
  });

  test('Gestora: tabela na ordem do simulador, vencidas e suspensas em texto, "Carregar mais" sem repetição', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora);
    await page.goto('/denuncias');
    await expect(page.locator('h1')).toHaveText('Caixa de denúncias');
    const table = page.getByRole('region', { name: 'Tabela de denúncias' });
    await expect(table.getByRole('columnheader')).toHaveText([
      'Protocolo',
      'Categoria',
      'Tipo de denunciante',
      'Status',
      'Prioridade',
      'Responsável',
      'Recebida em',
      'Prazo',
    ]);
    await expect(rows(page).first().getByTestId('report-due')).toContainText('Vencida');
    const protocols = await loadAll(page);
    expect(protocols.length).toBe(60);
    expect(new Set(protocols).size).toBe(60);
    await expect(
      rows(page).filter({ hasText: 'Suspenso (aguardando o denunciante)' }).first(),
    ).toBeVisible();
    await expect(page.getByTestId('announcer')).toContainText('denúncias carregadas');
    await expect(rows(page).filter({ hasText: 'Categoria desativada SIMULADA' })).toHaveCount(1);
  });

  test('Analista vê só as três atribuídas a ela', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.analistaComDenuncias);
    await page.goto('/denuncias');
    await expect(rows(page)).toHaveCount(3);
    await expect(page.getByRole('button', { name: 'Carregar mais' })).toHaveCount(0);
  });

  test('Administradora: sem item no menu e acesso negado no endereço', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.admin);
    await page.goto('/painel');
    await expect(page.getByRole('navigation', { name: 'Menu' })).not.toContainText(
      'Caixa de denúncias',
    );
    await page.goto('/denuncias');
    await expect(page).toHaveURL(/\/acesso-negado$/);
  });

  test('caixa vazia e erro com "Tentar de novo"', async ({ page, request }) => {
    const mock = await signInByApi(page, request, STAFF.gestora, { reports: 'empty' });
    await page.goto('/denuncias');
    await expect(page.getByText('Nenhuma denúncia por aqui.')).toBeVisible();
    await mock.setScenario({ reports: 'error' });
    await page.reload();
    await expect(page.getByText('Não foi possível carregar as denúncias.')).toBeVisible();
    await mock.setScenario({ reports: 'default' });
    await page.getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(rows(page).first()).toBeVisible();
  });

  test('320 px: só a tabela rola na horizontal, nunca a página', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.gestora);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/denuncias');
    await expect(rows(page).first()).toBeVisible();
    await expectNoHorizontalScroll(page);
    const region = page.getByRole('region', { name: 'Tabela de denúncias' });
    expect(await region.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  });
});
