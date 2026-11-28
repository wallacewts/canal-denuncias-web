import { expect, test } from '../fixtures/privacy-guards';
import {
  COLOR_SCHEMES,
  contrast,
  effectiveBackground,
  elementColor,
  expectBorderToken,
  expectStatusTones,
  MIN_BORDER_CONTRAST,
  resolveColor,
  STATUS_PAIRS,
} from '../support/contrast';
import { openTracking } from './tracking-helpers';

/**
 * Tokens do design system medidos com as cores calculadas pelo navegador (feature 006, DSYS-02 e DSYS-04): borda do
 * canal com 3:1 e status distinguíveis com texto de 4,5:1, em claro e escuro (portal-light e portal-dark).
 */
for (const scheme of COLOR_SCHEMES) {
  test.describe(`portal, esquema ${scheme}`, () => {
    test.use({ colorScheme: scheme });

    test('borda do canal com pelo menos 3:1 sobre a superfície e os contêineres', async ({
      page,
    }) => {
      await page.goto('/');
      await expect(page.locator('h1').first()).toBeVisible();
      await expectBorderToken(page);
    });

    test('cartões de mensagem com borda de pelo menos 3:1 sobre o próprio fundo e a página', async ({
      page,
      request,
    }) => {
      await openTracking(page, request, { report: 'awaiting' });
      const list = page.getByTestId('messages');
      const team = list.locator('li.team').first();
      const reporter = list.locator('li:not(.team)').first();
      await expect(team).toBeVisible();
      await expect(reporter).toBeVisible();
      const pageBackground = await resolveColor(page, 'var(--mat-sys-surface)');
      for (const card of [team, reporter]) {
        const border = await elementColor(card, 'border-top-color');
        const own = await effectiveBackground(card);
        expect(contrast(border, own), 'borda sobre o fundo do cartão').toBeGreaterThanOrEqual(
          MIN_BORDER_CONTRAST,
        );
        expect(contrast(border, pageBackground), 'borda sobre a página').toBeGreaterThanOrEqual(
          MIN_BORDER_CONTRAST,
        );
      }
    });

    test('cinco tons de status distinguíveis e com texto de pelo menos 4,5:1', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('h1').first()).toBeVisible();
      await expectStatusTones(page);
    });

    test('status real "Aguardando sua resposta" no par de atenção', async ({ page, request }) => {
      await openTracking(page, request, { report: 'awaiting' });
      const chip = page.getByTestId('status');
      await expect(chip).toHaveText('Aguardando sua resposta');
      const [bg, fg] = STATUS_PAIRS.warning;
      expect(await elementColor(chip, 'background-color')).toEqual(await resolveColor(page, bg));
      expect(await elementColor(chip, 'color')).toEqual(await resolveColor(page, fg));
    });
  });
}
