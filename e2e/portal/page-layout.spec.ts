import { expect, test } from '../fixtures/privacy-guards';
import { useMockSession } from '../support/mock-api';
import { expectNoHorizontalScroll, expectSingleVerticalScroll } from '../support/layout';

/**
 * Layout do portal (feature 018): toda página numa coluna centralizada de 72ch (`--canal-content-max-width`), alinhada
 * com a barra do topo e o rodapé, e nenhum campo mais largo que a coluna (diagnóstico P5 e P6).
 */
const ROUTES = [
  '/',
  '/consultar',
  '/ajuda',
  '/privacidade',
  '/nova-denuncia/tipo',
  '/qualquer-coisa',
];

/** Coluna de conteúdo: posição na janela e a largura máxima do token, em px. */
async function column(page: import('@playwright/test').Page, selector: string) {
  return page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return {
        left: rect.left,
        right: window.innerWidth - rect.right,
        width: rect.width,
        max: parseFloat(getComputedStyle(el).maxInlineSize),
      };
    });
}

for (const route of ROUTES) {
  test(`${route}: conteúdo centralizado em 72ch, alinhado com a barra do topo e o rodapé (1440 px)`, async ({
    page,
    request,
  }) => {
    await useMockSession(page, request);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(route);
    await expect(page.locator('h1').first()).toBeVisible();
    const main = await column(page, 'main lib-page');
    expect(main.width).toBeLessThanOrEqual(main.max + 1);
    expect(Math.abs(main.left - main.right), 'vazio igual dos dois lados').toBeLessThanOrEqual(2);
    for (const other of ['mat-toolbar lib-page', 'footer lib-page']) {
      const box = await column(page, other);
      expect(Math.abs(box.left - main.left), `${other} alinhado à coluna`).toBeLessThanOrEqual(1);
    }
    await expectNoHorizontalScroll(page);
    await expectSingleVerticalScroll(page);
  });
}

test('relato: nenhum campo passa da coluna, e o contador fica no formato "N / limite" (1920 px)', async ({
  page,
  request,
}) => {
  await useMockSession(page, request);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/nova-denuncia/tipo');
  await page.getByRole('radio', { name: 'Colaborador' }).check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('radio', { name: 'Vazamento de dados' }).check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByLabel('Descrição')).toBeVisible();
  const main = await column(page, 'main lib-page');
  const widest = await page
    .locator('mat-form-field')
    .evaluateAll((fields) => Math.max(...fields.map((f) => f.getBoundingClientRect().width)));
  expect(widest).toBeLessThanOrEqual(main.width + 1);
  await expect(page.getByText('0 / 10.000 (mínimo 100)')).toBeVisible();
});

test('barra de ações: botão principal com largura automática acima de 600 px e na largura toda no celular', async ({
  page,
  request,
}) => {
  await useMockSession(page, request);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/consultar');
  const button = page.getByRole('button', { name: 'Consultar', exact: true });
  const wide = await button.evaluate((b) => b.getBoundingClientRect().width);
  expect(wide).toBeLessThan(240);
  await page.setViewportSize({ width: 390, height: 844 });
  const narrow = await button.evaluate((b) => ({
    button: b.getBoundingClientRect().width,
    bar: b.parentElement!.getBoundingClientRect().width,
  }));
  expect(narrow.button).toBeGreaterThanOrEqual(narrow.bar - 1);
});
