import type { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { expect, test } from '../fixtures/privacy-guards';
import { expectNoBlocking } from '../support/a11y';
import { COLOR_SCHEMES } from '../support/contrast';
import { expectNoHorizontalScroll, NARROW_VIEWPORTS } from '../support/layout';
import { STAFF } from '../support/mock-api';
import { signInByApi } from './auth-helpers';

/** Relatórios agregados contra o simulador (feature 017, US2 a US4; contracts/reporting-screens.md). */

const summary = (page: Page) => page.getByTestId('summary');
const monthly = (page: Page) => page.getByTestId('monthly');
const rows = (page: Page, group: string) => page.getByTestId(`group-${group}`).locator('tbody tr');

test.describe('indicadores (US2)', () => {
  test('Gestora: período padrão, destaques e tabelas com "Menos de 3"', async ({
    page,
    request,
  }) => {
    const mock = await signInByApi(page, request, STAFF.gestora);
    await page.goto('/relatorios');
    await expect(page.locator('h1')).toHaveText('Relatórios');
    await expect(summary(page).getByTestId('total')).toHaveText('42');
    await expect(summary(page).getByTestId('overdue')).toHaveText('Menos de 3');
    await expect(summary(page).getByTestId('time-to-triage')).toContainText('2 horas e 30 minutos');
    await expect(rows(page, 'status').first()).toHaveText(/Recebida\s*5/);
    await expect(rows(page, 'category').last()).toHaveText(
      /Categoria desativada SIMULADA \(desativada\)\s*Menos de 3/,
    );
    await expect(summary(page)).not.toContainText('%');
    const [call] = (await mock.stats()).reportingCalls.filter((c) => c.route === 'summary');
    expect(Object.keys(call.params).sort()).toEqual(['from', 'to']);
  });

  test('período na URL: aplicar, voltar e recarregar repetem a consulta', async ({
    page,
    request,
  }) => {
    const mock = await signInByApi(page, request, STAFF.gestora);
    await page.goto('/relatorios');
    await expect(summary(page).getByTestId('total')).toBeVisible();
    await page.getByLabel('Data inicial').fill('2026-01-01');
    await page.getByLabel('Data final').fill('2026-01-31');
    await page.getByRole('button', { name: 'Aplicar período' }).click();
    await expect(page).toHaveURL(/\/relatorios\?from=2026-01-01&to=2026-01-31$/);
    await expect(summary(page).locator('h2')).toHaveText('Indicadores de 01/01/2026 a 31/01/2026');
    await page.reload();
    await expect(summary(page).locator('h2')).toHaveText('Indicadores de 01/01/2026 a 31/01/2026');
    const calls = (await mock.stats()).reportingCalls.filter((c) => c.route === 'summary');
    expect(calls.at(-1)?.params).toEqual({ from: '2026-01-01', to: '2026-01-31' });
  });

  test('validação do período antes de enviar', async ({ page, request }) => {
    const mock = await signInByApi(page, request, STAFF.gestora);
    await page.goto('/relatorios');
    await expect(summary(page).getByTestId('total')).toBeVisible();
    const before = (await mock.stats()).reportingCalls.length;
    await page.getByLabel('Data inicial').fill('2026-02-01');
    await page.getByLabel('Data final').fill('2026-01-01');
    await page.getByRole('button', { name: 'Aplicar período' }).click();
    await expect(
      page.getByText('A data inicial precisa ser igual ou anterior à final.'),
    ).toBeVisible();
    await page.getByLabel('Data inicial').fill('2025-01-01');
    await page.getByLabel('Data final').fill('2026-01-02');
    await page.getByRole('button', { name: 'Aplicar período' }).click();
    await expect(page.getByText('Escolha um período de até 366 dias.')).toBeVisible();
    expect((await mock.stats()).reportingCalls.length).toBe(before);
  });

  test('suprimido, vazio e falha', async ({ page, request }) => {
    const mock = await signInByApi(page, request, STAFF.dpo, { reporting: 'suppressed' });
    await page.goto('/relatorios');
    await expect(rows(page, 'status').first()).toHaveText(/Recebida\s*Menos de 3/);
    await mock.setScenario({ reporting: 'empty' });
    await page.reload();
    await expect(page.getByText('Nenhuma denúncia recebida neste período')).toBeVisible();
    await mock.setScenario({ reporting: 'error' });
    await page.reload();
    await expect(summary(page)).toContainText('Não foi possível carregar os indicadores.');
    await mock.setScenario({ reporting: 'default' });
    await summary(page).getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(summary(page).getByTestId('total')).toHaveText('42');
  });

  test('Auditora entra; Analista e Administradora não têm o item nem a tela', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.auditora);
    await page.goto('/relatorios');
    await expect(summary(page).getByTestId('total')).toBeVisible();
    for (const account of [STAFF.analistaComDenuncias, STAFF.admin]) {
      await signInByApi(page, request, account);
      await page.goto('/painel');
      await expect(page.getByRole('link', { name: 'Relatórios' })).toHaveCount(0);
      await page.goto('/relatorios');
      await expect(page.locator('h1')).toHaveText('Acesso negado');
    }
  });
});

test.describe('série mensal (US3)', () => {
  test('gráfico e tabela com os mesmos números; mês suprimido sem barra', async ({
    page,
    request,
  }) => {
    const mock = await signInByApi(page, request, STAFF.gestora, { monthly: 'suppressed' });
    await page.goto('/relatorios');
    const chart = monthly(page).getByTestId('monthly-chart');
    await expect(chart).toBeVisible();
    await expect(chart.locator('g[data-month]')).toHaveCount(12);
    const table = monthly(page).getByTestId('monthly-table');
    await expect(table.locator('tbody tr')).toHaveCount(12);
    const first = chart.locator('g[data-month]').first();
    await expect(first.locator('rect')).toHaveCount(0);
    await expect(first.locator('text[data-series="received"]')).toHaveText('<3');
    await expect(table.locator('tbody tr').first().locator('td').first()).toHaveText('Menos de 3');
    const second = chart.locator('g[data-month]').nth(1);
    const month = await second.getAttribute('data-month');
    const value = (await second.locator('text[data-series="received"]').textContent())?.trim();
    await expect(table.locator(`tr[data-month="${month}"] td[data-series="received"]`)).toHaveText(
      value ?? '',
    );
    // Trocar o período não consulta a série de novo.
    await page.getByLabel('Data inicial').fill('2026-01-01');
    await page.getByLabel('Data final').fill('2026-01-31');
    await page.getByRole('button', { name: 'Aplicar período' }).click();
    await expect(summary(page).locator('h2')).toHaveText('Indicadores de 01/01/2026 a 31/01/2026');
    const calls = (await mock.stats()).reportingCalls.filter((c) => c.route === 'monthly');
    expect(calls).toEqual([{ route: 'monthly', params: { months: '12' } }]);
  });

  test('falha da série não derruba os indicadores', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.gestora, { monthly: 'error' });
    await page.goto('/relatorios');
    await expect(monthly(page)).toContainText('Não foi possível carregar a série mensal.');
    await expect(summary(page).getByTestId('total')).toHaveText('42');
  });
});

test.describe('exportação (US4)', () => {
  test('baixa o CSV do período aplicado, com o nome e o corpo da API', async ({
    page,
    request,
  }) => {
    const mock = await signInByApi(page, request, STAFF.gestora);
    await page.goto('/relatorios?from=2026-01-01&to=2026-01-03');
    await expect(summary(page).getByTestId('total')).toBeVisible();
    // Rascunho nos campos, sem aplicar: a exportação usa o período aplicado.
    await page.getByLabel('Data inicial').fill('2025-06-01');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar CSV' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('indicadores-2026-01-01-a-2026-01-03.csv');
    const bytes = await readFile((await file.path())!);
    expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(bytes.subarray(3).toString('utf8')).toMatch(/^date,metric,group,count\r\n2026-01-01,/);
    await expect(page.getByTestId('announcer')).toHaveText('Arquivo exportado.');
    const calls = (await mock.stats()).reportingCalls.filter((c) => c.route === 'export');
    expect(calls).toEqual([{ route: 'export', params: { from: '2026-01-01', to: '2026-01-03' } }]);
  });

  test('falha da exportação: mensagem perto do botão', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.gestora, { reportingExport: 'error' });
    await page.goto('/relatorios');
    await expect(summary(page).getByTestId('total')).toBeVisible();
    await page.getByRole('button', { name: 'Exportar CSV' }).click();
    await expect(
      page.getByText('Não foi possível exportar. Tente de novo em alguns minutos.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Exportar CSV' })).toBeEnabled();
  });
});

for (const scheme of COLOR_SCHEMES) {
  test.describe(`relatórios (${scheme})`, () => {
    test.use({ colorScheme: scheme });
    test('sem violação séria ou crítica', async ({ page, request }) => {
      await signInByApi(page, request, STAFF.gestora);
      await page.goto('/relatorios');
      await expect(summary(page).getByTestId('total')).toBeVisible();
      await expect(monthly(page).getByTestId('monthly-chart')).toBeVisible();
      await expectNoBlocking(page, 'relatórios');
    });
    for (const viewport of NARROW_VIEWPORTS) {
      test(`sem rolagem horizontal em ${viewport.name}`, async ({ page, request }) => {
        await signInByApi(page, request, STAFF.gestora);
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto('/relatorios');
        await expect(monthly(page).getByTestId('monthly-chart')).toBeVisible();
        await expectNoHorizontalScroll(page);
      });
    }
  });
}
