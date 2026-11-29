import { expect, test } from '../fixtures/privacy-guards';
import { expectNoBlocking } from '../support/a11y';
import { COLOR_SCHEMES } from '../support/contrast';
import { expectNoHorizontalScroll, NARROW_VIEWPORTS } from '../support/layout';
import { useMockSession } from '../support/mock-api';
import { DESCRIPTION } from './new-report-helpers';
import { PORTAL_ROUTES } from './routes';
import { openTracking, submitAccess } from './tracking-helpers';

/**
 * Acessibilidade do portal (FTRV-07, WCAG 2.1 AA da constituição e AA da 2.2 como prática da feature 006). As guardas de
 * privacidade e de CSP continuam ativas: o axe roda sem bypassCSP. Axe e rolagem rodam em claro e em escuro (DSYS-05).
 */

for (const scheme of COLOR_SCHEMES) {
  test.describe(`esquema ${scheme}`, () => {
    test.use({ colorScheme: scheme });

    for (const route of PORTAL_ROUTES) {
      test(`portal ${route}: sem violação séria ou crítica de acessibilidade`, async ({ page }) => {
        await page.goto(route);
        await expect(page.locator('h1').first()).toBeVisible();
        await expectNoBlocking(page, route);
      });

      for (const viewport of NARROW_VIEWPORTS) {
        test(`portal ${route}: sem rolagem horizontal em ${viewport.name}`, async ({ page }) => {
          await page.setViewportSize({ width: viewport.width, height: viewport.height });
          await page.goto(route);
          await expect(page.locator('h1').first()).toBeVisible();
          await expectNoHorizontalScroll(page);
        });
      }
    }

    /**
     * Telas do envio com o fluxo preenchido (feature 002): cada etapa, a revisão com o diálogo do aviso de privacidade
     * aberto e a tela do protocolo com o comprovante. Abrir essas rotas direto mostraria outra tela (etapas puladas
     * voltam para a pendente, e o protocolo sem envio mostra só um aviso).
     */
    test('envio de denúncia: axe em cada etapa, na revisão com o aviso aberto e no protocolo', async ({
      page,
      request,
    }) => {
      await useMockSession(page, request);
      // Espera as transições terminarem (expectNoBlocking): no meio delas, o contraste medido não é o final.
      const analyze = (where: string) => expectNoBlocking(page, where);
      await page.goto('/nova-denuncia/tipo');
      await analyze('tipo');
      await page.getByRole('radio', { name: 'Colaborador' }).check();
      await page.getByRole('button', { name: 'Continuar' }).click();
      await expect(page.getByRole('radio', { name: 'Vazamento de dados' })).toBeVisible();
      await analyze('categoria');
      await page.getByRole('radio', { name: 'Vazamento de dados' }).check();
      await page.getByRole('button', { name: 'Continuar' }).click();
      await expect(page.getByLabel('Descrição')).toBeVisible();
      await analyze('relato');
      await page.getByLabel('Descrição').fill(DESCRIPTION);
      await page.getByRole('button', { name: 'Continuar' }).click();
      await page.getByRole('button', { name: 'Adicionar envolvido' }).click();
      await analyze('envolvidos');
      await page.getByRole('button', { name: 'Continuar' }).click();
      await expect(page.locator('h1')).toHaveText('Anexos');
      await analyze('anexos');
      await page.getByRole('button', { name: 'Continuar' }).click();
      await page.getByRole('radio', { name: 'Quero me identificar', exact: true }).check();
      await page.getByRole('button', { name: 'Continuar' }).click();
      await expect(page.getByText('Informe o seu nome.')).toBeVisible();
      await analyze('identificação com erro');
      await page.getByRole('radio', { name: 'Não quero me identificar' }).check();
      await page.getByRole('button', { name: 'Continuar' }).click();
      await expect(page.locator('h1')).toHaveText('Revisão');
      await analyze('revisão');
      await page.getByRole('button', { name: 'Ler o aviso de privacidade' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await analyze('revisão com o aviso aberto');
      await page.getByRole('button', { name: 'Fechar' }).click();
      await page.getByRole('button', { name: 'Enviar denúncia' }).click();
      await expect(page.locator('h1')).toHaveText('Protocolo gerado');
      await analyze('protocolo');
    });

    // Acompanhamento (feature 003): só abre com acesso; o axe roda com a tela preenchida pelo simulador.
    for (const report of ['awaiting', 'concluded-substantiated'] as const) {
      test(`acompanhamento (${report}): sem violação séria ou crítica de acessibilidade`, async ({
        page,
        request,
      }) => {
        await openTracking(page, request, { report });
        await expect(page.getByTestId('messages')).toBeVisible();
        await expectNoBlocking(page, `acompanhamento (${report})`);
      });
    }

    test('consulta com a mensagem genérica de erro: sem violação séria ou crítica', async ({
      page,
      request,
    }) => {
      await useMockSession(page, request, { access: 'invalid' });
      await page.goto('/consultar');
      await submitAccess(page);
      await expect(page.getByRole('alert')).toBeVisible();
      await expectNoBlocking(page, 'consulta com erro');
    });

    test('saída do acompanhamento: consulta com o motivo do encerramento', async ({
      page,
      request,
    }) => {
      await openTracking(page, request);
      await page.getByRole('button', { name: 'Sair', exact: true }).first().click();
      await expect(page.getByTestId('end-reason')).toHaveText('Você saiu do acompanhamento.');
      await expectNoBlocking(page, 'saída');
    });
  });
}

test('portal: navegação só com teclado, com foco visível', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1').first()).toBeVisible();

  await page.keyboard.press('Tab');
  const focused = page.locator(':focus');
  await expect(focused).toBeVisible();
  const outline = await focused.evaluate((el) => {
    const style = getComputedStyle(el);
    return { width: parseFloat(style.outlineWidth), style: style.outlineStyle };
  });
  expect(outline.style).not.toBe('none');
  expect(outline.width).toBeGreaterThan(0);

  // Chega ao link "Consultar" só com Tab e abre com Enter.
  for (let i = 0; i < 10; i++) {
    if ((await page.locator(':focus').textContent())?.includes('Consultar')) break;
    await page.keyboard.press('Tab');
  }
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/consultar$/);
});
