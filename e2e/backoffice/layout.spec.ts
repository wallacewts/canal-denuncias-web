import { expect, test } from '../fixtures/privacy-guards';
import { COLOR_SCHEMES } from '../support/contrast';
import { expectNoHorizontalScroll, NARROW_VIEWPORTS } from '../support/layout';
import { signInByApi, signInInPage } from './auth-helpers';
import { STAFF } from '../support/mock-api';
import { BACKOFFICE_ROUTES } from './routes';
import { walkFirstAccessScreens, walkSignedInScreens, walkSignInScreens } from './screens';

for (const scheme of COLOR_SCHEMES) {
  test.describe(`esquema ${scheme}`, () => {
    test.use({ colorScheme: scheme });

    /** FR-025 no backoffice: funciona em 320 px e com zoom de 200%, sem rolagem horizontal, em claro e escuro (feature 006). */
    for (const route of BACKOFFICE_ROUTES) {
      for (const viewport of NARROW_VIEWPORTS) {
        test(`backoffice ${route}: sem rolagem horizontal em ${viewport.name}`, async ({
          page,
          request,
        }) => {
          if (route !== '/login') await signInByApi(page, request);
          await page.setViewportSize({ width: viewport.width, height: viewport.height });
          await page.goto(route);
          await expect(page.locator('h1').first()).toBeVisible();
          await expectNoHorizontalScroll(page);
        });
      }
    }

    /** Telas do acesso da equipe que só abrem com estado (feature 004, T050). */
    for (const viewport of NARROW_VIEWPORTS) {
      for (const [name, walk] of [
        ['entrada', walkSignInScreens],
        ['primeiro acesso', walkFirstAccessScreens],
        ['acesso negado e perfil', walkSignedInScreens],
      ] as const) {
        test(`backoffice ${name}: sem rolagem horizontal em ${viewport.name}`, async ({
          page,
          request,
        }) => {
          await page.setViewportSize({ width: viewport.width, height: viewport.height });
          await walk(page, request, () => expectNoHorizontalScroll(page));
        });
      }
    }

    /** Equipe (feature 005, T036): lista e diálogos abertos em 320 px e com zoom de 200%. */
    for (const viewport of NARROW_VIEWPORTS) {
      test(`backoffice equipe: lista e diálogos sem rolagem horizontal em ${viewport.name}`, async ({
        page,
        request,
        privacyGuards,
      }) => {
        await signInByApi(page, request, STAFF.admin, { users: 'many' });
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto('/usuarios');
        await expect(page.getByTestId('user-card').first()).toBeVisible();
        await expectNoHorizontalScroll(page);

        await page.getByRole('button', { name: 'Cadastrar pessoa' }).click();
        const create = page.getByRole('dialog', { name: 'Cadastrar pessoa' });
        // Diálogo aberto por inteiro: o foco vai ao primeiro campo no fim da animação de entrada.
        await expect(create.getByLabel('Nome')).toBeFocused();
        await create.getByRole('button', { name: 'Cadastrar' }).click();
        await expect(create).toContainText('Informe o nome.');
        await expectNoHorizontalScroll(page);
        await create.getByLabel('Nome').fill('Pessoa Estreita SIMULADA');
        await create.getByLabel('E-mail').fill('estreita.e2e.SIMULADA@canal.test');
        await create.getByRole('checkbox', { name: /Analista/ }).check();
        await create.getByRole('button', { name: 'Cadastrar' }).click();
        const shown = page.getByTestId('temporary-password');
        await expect(shown).toBeVisible();
        privacyGuards.trackSensitive(((await shown.textContent()) ?? '').trim());
        await expectNoHorizontalScroll(page);
        await page.getByRole('button', { name: 'Fechar' }).click();

        const card = page.getByTestId('user-card').filter({ hasText: STAFF.semPermissoes });
        await card.getByTestId('user-actions').click();
        await page.getByRole('menuitem', { name: 'Perfis' }).click();
        await expect(page.getByRole('dialog', { name: /^Perfis de / })).toBeVisible();
        await expectNoHorizontalScroll(page);
        await page.getByRole('button', { name: 'Cancelar' }).click();

        await card.getByTestId('user-actions').click();
        await page.getByRole('menuitem', { name: 'Redefinir segundo fator' }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
        await expectNoHorizontalScroll(page);
      });
    }
  });
}

/** Configurações e sessões em 320 px e com zoom de 200% (feature 010, T037). */
for (const viewport of NARROW_VIEWPORTS) {
  test(`backoffice configurações e sessões sem rolagem horizontal em ${viewport.name}`, async ({
    page,
    request,
    browser,
  }) => {
    const mock = await signInByApi(page, request, STAFF.admin);
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto('/configuracoes');
    await expect(page.getByTestId('category-row').first()).toBeVisible();
    await expectNoHorizontalScroll(page);
    await page.getByRole('button', { name: 'Nova categoria', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Nova categoria' });
    await expect(dialog.getByLabel('Código')).toBeFocused();
    await dialog.getByRole('button', { name: 'Criar categoria' }).click();
    await expect(dialog).toContainText('Informe o código.');
    await expectNoHorizontalScroll(page);
    await dialog.getByRole('button', { name: 'Cancelar' }).click();

    const other = await browser.newContext({
      baseURL: 'http://backoffice:8080',
      extraHTTPHeaders: { 'x-mock-session': mock.session },
    });
    await signInInPage(await other.newPage(), STAFF.admin);
    await page.goto('/perfil');
    await expect(page.getByTestId('session-row')).toHaveCount(2);
    await expectNoHorizontalScroll(page);
    await other.close();
  });
}
