import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { expectNoBlocking } from '../support/a11y';
import { COLOR_SCHEMES } from '../support/contrast';
import { expectNoHorizontalScroll, NARROW_VIEWPORTS } from '../support/layout';
import { STAFF } from '../support/mock-api';
import { signInByApi } from './auth-helpers';

/** Fila de triagem contra o simulador (feature 008, US2; contracts/case-screens.md). */

const section = (page: Page, testid: 'triage-received' | 'triage-in-triage') =>
  page.getByTestId(testid);

test.describe('fila de triagem (US2)', () => {
  test('Gestora vê as duas listas e inicia a triagem de uma recebida', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora);
    await page.goto('/triagem');
    await expect(page.locator('h1')).toHaveText('Triagem e atribuição');
    const received = section(page, 'triage-received');
    const inTriage = section(page, 'triage-in-triage');
    await expect(received.getByTestId('report-row').first()).toBeVisible();
    await expect(inTriage.getByTestId('report-row').first()).toBeVisible();
    await expect(inTriage.getByRole('button', { name: /Iniciar triagem/ })).toHaveCount(0);

    const first = received.getByTestId('report-row').first();
    const protocol = ((await first.locator('a').textContent()) ?? '').trim();
    await first.getByRole('button', { name: `Iniciar triagem da denúncia ${protocol}` }).click();
    await expect(page.getByTestId('announcer')).toHaveText('Triagem iniciada.');
    await expect(received.getByRole('link', { name: protocol, exact: true })).toHaveCount(0);
    await expect(inTriage.getByRole('link', { name: protocol, exact: true })).toBeVisible();
    await expect(received.getByRole('button', { name: /Iniciar triagem/ }).first()).toBeFocused();
  });

  test('denúncia que já mudou: explica e recarrega', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.gestora, { caseWrite: 'changed' });
    await page.goto('/triagem');
    const received = section(page, 'triage-received');
    const first = received.getByTestId('report-row').first();
    const protocol = ((await first.locator('a').textContent()) ?? '').trim();
    await first.getByRole('button', { name: /Iniciar triagem/ }).click();
    await expect(page.getByTestId('announcer')).toHaveText(
      'Essa denúncia mudou enquanto você trabalhava. A lista foi atualizada.',
    );
    await expect(
      section(page, 'triage-in-triage').getByRole('link', { name: protocol, exact: true }),
    ).toBeVisible();
  });

  for (const account of [STAFF.analistaComDenuncias, STAFF.dpo]) {
    test(`sem permissão de triagem (${account.split('.')[0]}): sem item no menu e acesso negado`, async ({
      page,
      request,
    }) => {
      await signInByApi(page, request, account);
      await page.goto('/painel');
      await expect(page.getByRole('link', { name: 'Triagem e atribuição' })).toHaveCount(0);
      await page.goto('/triagem');
      await expect(page.locator('h1')).toHaveText('Acesso negado');
    });
  }
});

for (const scheme of COLOR_SCHEMES) {
  test.describe(`fila de triagem (${scheme})`, () => {
    test.use({ colorScheme: scheme });
    test('sem violação séria ou crítica', async ({ page, request }) => {
      await signInByApi(page, request, STAFF.gestora);
      await page.goto('/triagem');
      await expect(
        section(page, 'triage-received').getByTestId('report-row').first(),
      ).toBeVisible();
      await expectNoBlocking(page, 'fila de triagem');
    });
    for (const viewport of NARROW_VIEWPORTS) {
      test(`sem rolagem horizontal em ${viewport.name}`, async ({ page, request }) => {
        await signInByApi(page, request, STAFF.gestora);
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto('/triagem');
        await expect(
          section(page, 'triage-received').getByTestId('report-row').first(),
        ).toBeVisible();
        await expectNoHorizontalScroll(page);
      });
    }
  });
}
