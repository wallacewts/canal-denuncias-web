import { expect, test } from '../fixtures/privacy-guards';
import { useMockSession } from '../support/mock-api';
import { COLOR_SCHEMES } from '../support/contrast';
import { expectNoHorizontalScroll, NARROW_VIEWPORTS } from '../support/layout';
import { DESCRIPTION } from './new-report-helpers';
import { openTracking } from './tracking-helpers';

/**
 * FR-042: as telas do envio funcionam em 320 px e com zoom de 200%, sem rolagem horizontal, inclusive com textos
 * longos e com envolvidos adicionados, em claro e em escuro (feature 006). As rotas soltas do portal já são cobertas em
 * a11y.spec.ts.
 */
for (const scheme of COLOR_SCHEMES) {
  test.describe(`esquema ${scheme}`, () => {
    test.use({ colorScheme: scheme });

    for (const viewport of NARROW_VIEWPORTS) {
      test(`envio de denúncia: sem rolagem horizontal em ${viewport.name}`, async ({
        page,
        request,
      }) => {
        await useMockSession(page, request);
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto('/nova-denuncia/tipo');
        await expectNoHorizontalScroll(page);
        await page.getByRole('radio', { name: 'Colaborador' }).check();
        await page.getByRole('button', { name: 'Continuar' }).click();
        await expect(page.getByRole('radio', { name: 'Vazamento de dados' })).toBeVisible();
        await expectNoHorizontalScroll(page);
        await page.getByRole('radio', { name: 'Vazamento de dados' }).check();
        await page.getByRole('button', { name: 'Continuar' }).click();
        await page.getByLabel('Descrição').fill(DESCRIPTION + 'palavra'.repeat(200));
        await page.getByRole('radio', { name: 'Só mês e ano' }).check();
        await page.getByLabel('Mês', { exact: true }).selectOption('01');
        await page.getByLabel('Ano', { exact: true }).selectOption({ index: 1 });
        await expectNoHorizontalScroll(page);
        await page.getByRole('button', { name: 'Continuar' }).click();
        await page.getByRole('button', { name: 'Adicionar envolvido' }).click();
        await expectNoHorizontalScroll(page);
        await page.getByRole('button', { name: 'Continuar' }).click();
        // Anexos com nome longo e uma recusa (feature 014).
        await page.getByTestId('file-input').setInputFiles([
          {
            name: `${'nome-longo-'.repeat(20)}.pdf`,
            mimeType: 'application/pdf',
            buffer: Buffer.from('%PDF-1.4'),
          },
          { name: 'programa.exe', mimeType: 'application/x-msdownload', buffer: Buffer.from('MZ') },
        ]);
        await expectNoHorizontalScroll(page);
        await page.getByRole('button', { name: 'Continuar' }).click();
        await page.getByRole('radio', { name: 'Quero me identificar', exact: true }).check();
        await page.getByLabel('Nome').fill('Fulana');
        await expectNoHorizontalScroll(page);
        await page.getByRole('button', { name: 'Continuar' }).click();
        await expect(page.locator('h1')).toHaveText('Revisão');
        await expectNoHorizontalScroll(page);
        await page.getByRole('button', { name: 'Enviar denúncia' }).click();
        await expect(page.locator('h1')).toHaveText('Protocolo gerado');
        await expectNoHorizontalScroll(page);
      });
    }

    for (const viewport of NARROW_VIEWPORTS) {
      test(`acompanhamento: sem rolagem horizontal em ${viewport.name}`, async ({
        page,
        request,
      }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await openTracking(page, request, { report: 'awaiting' });
        await expectNoHorizontalScroll(page);
        await page.getByLabel('Sua mensagem').fill('palavra'.repeat(300));
        await expectNoHorizontalScroll(page);
      });
    }
  });
}
