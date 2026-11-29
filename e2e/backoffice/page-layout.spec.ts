import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { STAFF } from '../support/mock-api';
import {
  NAV_FIXED_MIN_WIDTH,
  expectNoHorizontalScroll,
  expectSingleVerticalScroll,
} from '../support/layout';
import { signInByApi } from './auth-helpers';

/**
 * Layout administrativo (feature 018, D2): quem rola é o documento; barra do topo e menu ficam fixos; nada do topo fica
 * escondido; cada tela abre no topo; a caixa não rola na horizontal fora da tabela; as abas do detalhe não paginam em
 * desktop (diagnóstico P1 a P4 e P2).
 */
const DETAIL = '/denuncias/0193a7b0-0000-7000-8000-000000000003';

const headerBottom = (page: Page) =>
  page.locator('app-shell .top').evaluate((el) => el.getBoundingClientRect().bottom);

test('o documento rola, a área de conteúdo não, e barra do topo e menu continuam visíveis (1440 px)', async ({
  page,
  request,
}) => {
  await signInByApi(page, request);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/denuncias');
  await expect(page.locator('table').first()).toBeVisible();
  await expectSingleVerticalScroll(page);
  const scrollable = await page.evaluate(
    () => document.documentElement.scrollHeight > window.innerHeight,
  );
  expect(scrollable, 'a caixa é mais alta que a janela').toBe(true);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect(page.locator('app-shell .top')).toBeInViewport();
  const menu = await page.locator('mat-sidenav').evaluate((el) => ({
    top: el.getBoundingClientRect().top,
    width: el.getBoundingClientRect().width,
  }));
  expect(menu.top).toBeCloseTo(await headerBottom(page), 0);
  expect(menu.width).toBe(256);
  await expect(page.getByRole('link', { name: 'Painel' })).toBeInViewport();
});

test('trocar de tela pelo menu abre a nova tela no topo, nas seis resoluções', async ({
  page,
  request,
}) => {
  await signInByApi(page, request);
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [768, 1024],
    [390, 844],
    [360, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/denuncias');
    await expect(page.locator('table').first()).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    if (width < NAV_FIXED_MIN_WIDTH) await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('link', { name: 'Configurações' }).click();
    await expect(page.locator('h1')).toHaveText('Configurações');
    await expect
      .poll(() => page.evaluate(() => window.scrollY), { message: `${width} px` })
      .toBe(0);
    await expect(page.locator('h1')).toBeInViewport();
  }
});

test('o foco até a última aba não esconde o topo do conteúdo nem do menu', async ({
  page,
  request,
}) => {
  await signInByApi(page, request, STAFF.gestora);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(DETAIL);
  await expect(page.getByRole('tab', { name: 'Relato' })).toBeVisible();
  await page.getByRole('tab', { name: 'Conflitos de interesse' }).focus();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectSingleVerticalScroll(page);
  const top = await headerBottom(page);
  const back = await page
    .getByRole('link', { name: 'Voltar para a caixa' })
    .evaluate((el) => el.getBoundingClientRect().top);
  expect(back).toBeGreaterThanOrEqual(top);
  const first = await page
    .getByRole('link', { name: 'Painel' })
    .evaluate((el) => el.getBoundingClientRect().top);
  expect(first).toBeGreaterThanOrEqual(top);
});

for (const width of [390, 768]) {
  test(`caixa em ${width} px: só a tabela rola na horizontal`, async ({ page, request }) => {
    await signInByApi(page, request);
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/denuncias');
    await expect(page.locator('table').first()).toBeVisible();
    await expectNoHorizontalScroll(page);
    const region = await page
      .getByRole('region', { name: /tabela/i })
      .first()
      .evaluate((el) => el.scrollWidth > el.clientWidth);
    expect(region, 'a tabela continua rolando dentro da região').toBe(true);
  });
}

for (const width of [1024, 1366, 1440, 1920]) {
  test(`detalhe em ${width} px: as sete abas aparecem sem paginação`, async ({ page, request }) => {
    await signInByApi(page, request, STAFF.gestora);
    await page.setViewportSize({ width, height: 900 });
    await page.goto(DETAIL);
    await expect(page.getByRole('tab', { name: 'Conflitos de interesse' })).toBeVisible();
    await expect(page.locator('mat-tab-header')).not.toHaveClass(
      /mat-mdc-tab-header-pagination-controls-enabled/,
    );
    for (const name of ['Relato', 'Identidade', 'Conflitos de interesse']) {
      await expect(page.getByRole('tab', { name, exact: true })).toBeInViewport();
    }
  });
}

test('detalhe em 1440 px: a tratativa fica numa coluna ao lado das abas; em 768 px, acima delas', async ({
  page,
  request,
}) => {
  await signInByApi(page, request, STAFF.gestora);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(DETAIL);
  await expect(page.getByRole('tab', { name: 'Relato' })).toBeVisible();
  const side = async () => {
    const aside = await page.locator('app-case-actions').boundingBox();
    const tabs = await page.locator('mat-tab-group').boundingBox();
    return { aside: aside!, tabs: tabs! };
  };
  const wide = await side();
  expect(wide.aside.x + wide.aside.width).toBeLessThanOrEqual(wide.tabs.x + 1);
  expect(Math.abs(wide.aside.y - wide.tabs.y)).toBeLessThan(40);
  await page.setViewportSize({ width: 768, height: 1024 });
  const narrow = await side();
  expect(narrow.aside.y + narrow.aside.height).toBeLessThanOrEqual(narrow.tabs.y + 1);
});

test('celular: a barra do topo fica numa linha, com o nome cortado e "Sair" visível', async ({
  page,
  request,
}) => {
  await signInByApi(page, request);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/painel');
  await expect(page.locator('h1')).toBeVisible();
  const toolbar = await page.locator('mat-toolbar').boundingBox();
  expect(toolbar!.height).toBeLessThanOrEqual(64);
  await expect(page.getByRole('button', { name: 'Sair' })).toBeInViewport();
  await expectNoHorizontalScroll(page);
});

test('gaveta: aberta com a página rolada, o menu aparece por cima do conteúdo', async ({
  page,
  request,
}) => {
  await signInByApi(page, request);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/denuncias');
  await expect(page.locator('table').first()).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 1200));
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('link', { name: 'Painel' })).toBeInViewport();
});

for (const width of [1366, 1440]) {
  test(`triagem em ${width} px: as tabelas cabem sem rolagem horizontal (menu de 256 px)`, async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora);
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/triagem');
    await expect(page.locator('table').first()).toBeVisible();
    const overflow = await page
      .locator('app-report-table [role="region"]')
      .evaluateAll((regions) => regions.map((r) => r.scrollWidth - r.clientWidth));
    expect(
      overflow.every((extra) => extra <= 1),
      `sobra horizontal: ${overflow}`,
    ).toBe(true);
  });
}

test('detalhe: o corpo das abas não rola por dentro (mensagens, notas e identidade)', async ({
  page,
  request,
}) => {
  await signInByApi(page, request, STAFF.gestora);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(DETAIL);
  for (const [tab, testid] of [
    ['Mensagens', 'messages'],
    ['Notas internas', 'notes'],
    ['Identidade', 'identity'],
  ]) {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    await expect(page.getByTestId(testid)).toBeVisible();
    await expect(page.getByTestId(testid).locator('button').last()).toBeVisible();
    await expectSingleVerticalScroll(page);
  }
});

test('a 1000 px o menu é gaveta e as abas do detalhe não paginam; a 1024 px o menu fica fixo', async ({
  page,
  request,
}) => {
  await signInByApi(page, request, STAFF.gestora);
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.goto(DETAIL);
  await expect(page.getByRole('tab', { name: 'Conflitos de interesse' })).toBeVisible();
  const menuButton = page.getByRole('button', { name: 'Menu' });
  await expect(menuButton).toBeVisible();
  await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('mat-sidenav')).not.toBeInViewport();
  await expect(page.locator('mat-tab-header')).not.toHaveClass(
    /mat-mdc-tab-header-pagination-controls-enabled/,
  );
  await menuButton.click();
  await expect(page.getByRole('link', { name: 'Painel' })).toBeInViewport();

  await page.setViewportSize({ width: NAV_FIXED_MIN_WIDTH, height: 900 });
  await expect(page.getByRole('button', { name: 'Menu' })).toHaveCount(0);
  // A troca de gaveta para menu fixo tem a transição do Material: vale a posição final.
  await expect.poll(async () => (await page.locator('mat-sidenav').boundingBox())?.x).toBe(0);
  expect((await page.locator('mat-sidenav').boundingBox())!.width).toBe(256);
  await expect
    .poll(async () => (await page.locator('mat-sidenav-content').boundingBox())?.x ?? 0)
    .toBeGreaterThanOrEqual(256);
});
