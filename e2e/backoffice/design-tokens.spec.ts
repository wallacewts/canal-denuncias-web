import { expect, test } from '../fixtures/privacy-guards';
import {
  COLOR_SCHEMES,
  contrast,
  effectiveBackground,
  elementColor,
  expectBorderToken,
  expectStatusTones,
  MIN_BORDER_CONTRAST,
  MIN_TEXT_CONTRAST,
  resolveColor,
  STATUS_PAIRS,
} from '../support/contrast';
import { STAFF } from '../support/mock-api';
import { signInByApi } from './auth-helpers';

/**
 * Tokens do design system medidos com as cores calculadas pelo navegador (feature 006, DSYS-02 e DSYS-04), em
 * backoffice-light e backoffice-dark.
 */
for (const scheme of COLOR_SCHEMES) {
  test.describe(`backoffice, esquema ${scheme}`, () => {
    test.use({ colorScheme: scheme });

    test('borda do canal com pelo menos 3:1 sobre a superfície e os contêineres', async ({
      page,
    }) => {
      await page.goto('/login');
      await expect(page.locator('h1')).toHaveText('Entrar');
      await expectBorderToken(page);
    });

    test('cartões do painel com borda de pelo menos 3:1 (feature 017)', async ({
      page,
      request,
    }) => {
      await signInByApi(page, request, STAFF.gestora);
      await page.goto('/painel');
      const card = page.locator('[data-card] .card').first();
      await expect(card).toBeVisible();
      const surface = await resolveColor(page, 'var(--mat-sys-surface)');
      expect(
        contrast(await elementColor(card, 'border-top-color'), surface),
        'borda do cartão do painel',
      ).toBeGreaterThanOrEqual(MIN_BORDER_CONTRAST);
    });

    test('tabela da equipe com borda de pelo menos 3:1 (tabela de dados desde a feature 018)', async ({
      page,
      request,
    }) => {
      await signInByApi(page, request, STAFF.admin);
      await page.goto('/usuarios');
      const region = page.getByRole('region', { name: 'Tabela da equipe' });
      await expect(region).toBeVisible();
      const border = await elementColor(region, 'border-top-color');
      expect(
        contrast(border, await effectiveBackground(region)),
        'borda da tabela da equipe',
      ).toBeGreaterThanOrEqual(MIN_BORDER_CONTRAST);
    });

    test('aviso das notas internas e cartões dos bloqueios com borda de pelo menos 3:1 (feature 008)', async ({
      page,
      request,
    }) => {
      await signInByApi(page, request, STAFF.gestora);
      await page.goto('/denuncias/0193a7b0-0000-7000-8000-000000000010');
      await page.getByRole('tab', { name: 'Notas internas' }).click();
      const notice = page.getByTestId('notes').locator('.notice');
      await expect(notice).toBeVisible();
      expect(
        contrast(await elementColor(notice, 'border-top-color'), await effectiveBackground(notice)),
        'borda do aviso das notas',
      ).toBeGreaterThanOrEqual(MIN_BORDER_CONTRAST);
      await page.getByRole('tab', { name: 'Linha do tempo' }).click();
      const timeline = page.getByTestId('history').locator('ol');
      await expect(timeline).toBeVisible();
      expect(
        contrast(
          await elementColor(timeline, 'border-left-color'),
          await resolveColor(page, 'var(--mat-sys-surface)'),
        ),
        'linha da linha do tempo',
      ).toBeGreaterThanOrEqual(MIN_BORDER_CONTRAST);
    });

    test('cinco tons de status distinguíveis e com texto de pelo menos 4,5:1', async ({ page }) => {
      await page.goto('/login');
      await expect(page.locator('h1')).toHaveText('Entrar');
      await expectStatusTones(page);
      // Texto do botão "Sair" (primary) sobre o aviso de expiração: 4,5:1 cobre também o anel de foco (3:1).
      const ratio = contrast(
        await resolveColor(page, 'var(--mat-sys-primary)'),
        await resolveColor(page, 'var(--canal-warning-container)'),
      );
      expect(
        ratio,
        `primary sobre o contêiner de atenção: ${ratio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    });

    test('chips reais da equipe com as cores de cada tom', async ({ page, request }) => {
      await signInByApi(page, request, STAFF.admin);
      await page.goto('/usuarios');
      await expect(page.getByTestId('user-row').first()).toBeVisible();
      for (const [label, tone] of [
        ['Ativa', 'success'],
        ['Bloqueada', 'warning'],
        ['Desativada', 'neutral'],
      ] as const) {
        const chip = page.locator('lib-status-chip').filter({ hasText: new RegExp(`^${label}$`) });
        await expect(chip.first()).toBeVisible();
        const [bg, fg] = STATUS_PAIRS[tone];
        expect(await elementColor(chip.first(), 'background-color'), `${label}: fundo`).toEqual(
          await resolveColor(page, bg),
        );
        expect(await elementColor(chip.first(), 'color'), `${label}: texto`).toEqual(
          await resolveColor(page, fg),
        );
      }
    });

    test('aviso de expiração da sessão no par de atenção', async ({ page, request }) => {
      await page.clock.install();
      const mock = await signInByApi(page, request);
      await page.goto('/painel');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Painel');
      await mock.advanceClock(13 * 60_000 + 5_000);
      await page.clock.fastForward(13 * 60_000 + 5_000);
      const banner = page.getByRole('alert').filter({ hasText: 'Sua sessão vai terminar' });
      await expect(banner).toBeVisible();
      const [bg, fg] = STATUS_PAIRS.warning;
      expect(await elementColor(banner, 'background-color')).toEqual(await resolveColor(page, bg));
      expect(await elementColor(banner, 'color')).toEqual(await resolveColor(page, fg));
      const signOut = banner.getByRole('button', { name: 'Sair' });
      expect(
        contrast(await elementColor(signOut, 'color'), await effectiveBackground(signOut)),
        'texto do botão "Sair" sobre o aviso',
      ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    });
  });
}
