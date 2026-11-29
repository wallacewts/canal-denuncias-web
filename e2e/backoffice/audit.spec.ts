import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { expectNoBlocking } from '../support/a11y';
import { STAFF } from '../support/mock-api';
import { signInByApi } from './auth-helpers';

/**
 * Trilha de auditoria contra o simulador (feature 011; contracts/audit-screens.md e mock-audit-api.md): consulta,
 * filtros, detalhes e verificação de integridade. O registro 7 do simulador é de denunciante com IP e navegador
 * preenchidos: a tela nunca pode mostrá-los (D25).
 */

const REPORTER_IP = '203.0.113.77';
const REPORTER_UA = 'SIMULADA-UA';
const rows = (page: Page) => page.getByTestId('audit-row');
const details = (page: Page, id: string) =>
  page.getByRole('button', { name: `Detalhes do registro ${id}`, exact: true });

async function openTrail(page: Page) {
  await page.goto('/auditoria');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trilha de auditoria');
  await expect(rows(page)).toHaveCount(50);
}

test.describe('consulta da trilha (US1)', () => {
  test('a Auditora vê os registros, os detalhes da equipe e nada do IP do denunciante', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.auditora);
    await page.goto('/painel');
    await page
      .getByRole('navigation', { name: 'Menu' })
      .getByRole('link', { name: 'Trilha de auditoria' })
      .click();
    await expect(rows(page)).toHaveCount(50);
    const first = rows(page).first();
    await expect(first.locator('td').nth(0)).toHaveText('120');
    await expect(first.locator('td').nth(1)).toHaveText(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}$/);
    await expect(first.locator('td').nth(2)).toContainText('Equipe');
    await expect(first.locator('td').nth(3)).toHaveText('Entrada recusada');
    await expect(first.locator('td').nth(5)).toHaveText('Falha');

    await details(page, '120').click();
    await expect(details(page, '120')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#audit-details-120')).toContainText('BAD_CREDENTIALS');
    await details(page, '118').click();
    const staffDetails = page.locator('#audit-details-118');
    await expect(staffDetails).toContainText('IP');
    await expect(staffDetails).toContainText('198.51.100.');
    await expect(staffDetails).toContainText('Filtros');
    await expect(staffDetails).toContainText('Vencidas');
    await expect(staffDetails).toContainText('Quantidade');

    await page.getByRole('button', { name: 'Carregar mais' }).click();
    await expect(rows(page)).toHaveCount(100);
    await expect(page.getByTestId('audit-announcer')).toHaveText('50 registros carregados.');
    await page.getByRole('button', { name: 'Carregar mais' }).click();
    await expect(rows(page)).toHaveCount(120);
    await expect(page.getByRole('button', { name: 'Carregar mais' })).toHaveCount(0);

    const seven = page.locator('#audit-row-7');
    await expect(seven.locator('td').nth(2)).toHaveText('Denunciante');
    await details(page, '7').click();
    const reporterDetails = page.locator('#audit-details-7');
    await expect(reporterDetails).toContainText('Detalhes do registro');
    await expect(reporterDetails).not.toContainText('IP');
    await expect(reporterDetails).not.toContainText('Navegador');
    const html = await page.content();
    expect(html).not.toContain(REPORTER_IP);
    expect(html).not.toContain(REPORTER_UA);
    await expectNoBlocking(page, 'trilha com detalhes abertos');
  });

  test('filtros na URL, voltar do navegador e período pelo dia inteiro', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.auditora);
    await openTrail(page);
    await page.getByLabel('Ação').selectOption({ label: 'Perfis da pessoa alterados' });
    await page.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(page).toHaveURL(/\/auditoria\?action=USER_ROLES_CHANGED$/);
    await expect(rows(page)).toHaveCount(12);
    for (const cell of await rows(page).locator('td:nth-child(4)').allTextContents())
      expect(cell.trim()).toBe('Perfis da pessoa alterados');

    await page.getByLabel('Ação').selectOption('');
    await page.getByLabel('De', { exact: true }).fill('2026-11-26');
    await page.getByLabel('Até', { exact: true }).fill('2026-11-26');
    await page.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(page).toHaveURL(/\/auditoria\?from=2026-11-26&to=2026-11-26$/);
    await expect(rows(page).first()).toBeVisible();
    for (const cell of await rows(page).locator('td:nth-child(2)').allTextContents())
      expect(cell).toContain('26/11/2026');

    await page.goBack();
    await expect(page).toHaveURL(/\/auditoria\?action=USER_ROLES_CHANGED$/);
    await expect(rows(page)).toHaveCount(12);
    await expect(page.getByLabel('Ação')).toHaveValue('USER_ROLES_CHANGED');
    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await expect(page).toHaveURL(/\/auditoria$/);
    await expect(rows(page)).toHaveCount(50);
  });

  test('filtro inválido não chega à API', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.auditora);
    await openTrail(page);
    const calls: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/audit-logs')) calls.push(r.url());
    });
    await page.getByLabel('Pessoa da equipe (id)').fill('nao-e-uuid');
    await page.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(page.getByText('Use o identificador completo da pessoa (UUID).')).toBeVisible();
    await expect(page.getByLabel('Pessoa da equipe (id)')).toBeFocused();
    expect(calls).toEqual([]);
    await expect(page).toHaveURL(/\/auditoria$/);
  });

  test('lista vazia e erro', async ({ page, request }) => {
    const mock = await signInByApi(page, request, STAFF.auditora, { audit: 'empty' });
    await page.goto('/auditoria');
    await expect(page.getByText('Nenhum registro na trilha.')).toBeVisible();
    await mock.setScenario({ audit: 'error' });
    await page.goto('/painel');
    await page.goto('/auditoria');
    await expect(page.getByText('Não foi possível carregar a trilha.')).toBeVisible();
    await mock.setScenario({ audit: 'default' });
    await page.getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(rows(page)).toHaveCount(50);
  });

  test('a Gestora não vê o item no menu e recebe acesso negado pelo endereço', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora);
    await page.goto('/painel');
    await expect(
      page
        .getByRole('navigation', { name: 'Menu' })
        .getByRole('link', { name: 'Trilha de auditoria' }),
    ).toHaveCount(0);
    await page.goto('/auditoria');
    await expect(page).toHaveURL(/\/acesso-negado$/);
  });
});

test.describe('verificação de integridade (US2)', () => {
  const verify = (page: Page) => page.getByRole('button', { name: 'Verificar integridade' });
  const result = (page: Page) => page.getByTestId('verification-result');

  test('progresso e cadeia íntegra', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.auditora, { verification: 'slow' });
    await openTrail(page);
    await verify(page).click();
    await expect(verify(page)).toBeDisabled();
    await expect(page.getByText('Verificando a integridade da cadeia…')).toBeVisible();
    await expect(result(page)).toContainText('Cadeia íntegra');
    await expect(result(page)).toContainText(/120 registros verificados em \d{2}\/\d{2}\/\d{4}/);
    await expect(verify(page)).toBeEnabled();
  });

  test('divergência em destaque, âncora e erro', async ({ page, request }) => {
    const mock = await signInByApi(page, request, STAFF.auditora, { verification: 'broken' });
    await openTrail(page);
    await verify(page).click();
    await expect(result(page)).toHaveAttribute('role', 'alert');
    await expect(result(page)).toContainText('Cadeia com divergência');
    await expect(result(page)).toContainText('Primeiro registro divergente: nº 42');
    await expect(result(page)).toContainText('41 registros verificados antes dele.');
    await expectNoBlocking(page, 'verificação com divergência');

    await mock.setScenario({ verification: 'anchored' });
    await verify(page).click();
    await expect(result(page)).toContainText(
      'A verificação partiu do registro nº 41, o primeiro depois do último expurgo.',
    );

    await mock.setScenario({ verification: 'error' });
    await verify(page).click();
    await expect(page.locator('mat-snack-bar-container')).toContainText(
      'Algo deu errado do nosso lado.',
    );
    await expect(result(page)).toHaveCount(0);
    await expect(verify(page)).toBeEnabled();
  });
});
