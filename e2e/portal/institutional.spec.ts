import { expect, test } from '../fixtures/privacy-guards';
import { expectNoBlocking } from '../support/a11y';
import { COLOR_SCHEMES } from '../support/contrast';
import { expectNoHorizontalScroll, NARROW_VIEWPORTS } from '../support/layout';
import { useMockSession } from '../support/mock-api';
import { reloadWhenSettled } from '../support/reload';
import { DESCRIPTION, fillMinimalReport } from './new-report-helpers';

/**
 * Páginas institucionais do portal (feature 009): aviso de privacidade (PINF-02), ajuda (PINF-03) e página não
 * encontrada (PINF-04). Axe e rolagem horizontal das rotas ficam em a11y.spec.ts (PORTAL_ROUTES).
 */

test.describe('aviso de privacidade', () => {
  const SECTIONS = [
    'Para que usamos os dados',
    'Base legal',
    'O que coletamos e o que não coletamos',
    'Quem pode ler',
    'Por quanto tempo guardamos',
    'Cópias de segurança',
    'Seus direitos',
    'Controlador e encarregado',
  ];

  test('o rodapé abre o aviso com versão, data e as seções obrigatórias, sem a faixa de validação', async ({
    page,
  }) => {
    await page.goto('/ajuda');
    await page.getByRole('contentinfo').getByRole('link', { name: 'Aviso de privacidade' }).click();
    await expect(page.locator('h1')).toHaveText('Aviso de privacidade');
    await expect(page.getByTestId('notice-version')).toHaveText(
      /Versão \S+ · atualizada em \d{2}\/\d{2}\/\d{4}/,
    );
    await expect(page.getByTestId('notice-review-banner')).toHaveCount(0);
    for (const title of SECTIONS) {
      await expect(page.getByRole('heading', { level: 2, name: title })).toBeVisible();
    }
    // Dados de demonstração (feature 013): empresa de exemplo e prazos atuais da API, sem espaço reservado.
    await expect(page.getByTestId('placeholder')).toHaveCount(0);
    await expect(
      page.getByText('denúncia procedente ou parcialmente procedente: 1.825 dias.'),
    ).toBeVisible();
    await expect(
      page.getByText(/Controlador: Empresa Exemplo Ltda\., CNPJ 00\.000\.000\/0001-00/),
    ).toBeVisible();
  });

  test('o índice leva o foco ao título da seção, sem mudar a URL', async ({ page }) => {
    await page.goto('/privacidade');
    const toc = page.getByRole('navigation', { name: 'Seções do aviso' });
    await toc.getByRole('button', { name: 'Seus direitos' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 2, name: 'Seus direitos' })).toBeFocused();
    await expect(page.getByRole('heading', { level: 2, name: 'Seus direitos' })).toBeInViewport();
    expect(new URL(page.url()).pathname + new URL(page.url()).hash).toBe('/privacidade');
  });

  test('na revisão, o diálogo mostra a mesma versão e, ao fechar, o rascunho continua', async ({
    page,
    request,
  }) => {
    await useMockSession(page, request);
    await page.goto('/privacidade');
    const version = page.getByTestId('notice-version');
    await expect(version).toHaveText(/Versão \S+ · atualizada em/);
    const text = (await version.textContent())!.trim();
    await fillMinimalReport(page);
    await page.getByRole('button', { name: 'Ler o aviso de privacidade' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByTestId('notice-version')).toHaveText(text);
    await expect(dialog.getByRole('navigation', { name: 'Seções do aviso' })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Fechar' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('link', { name: 'Editar relato' }).click();
    await expect(page.getByLabel('Descrição')).toHaveValue(DESCRIPTION);
  });
});

test.describe('ajuda', () => {
  test('perguntas fechadas; Enter abre e Espaço fecha, com o estado anunciado', async ({
    page,
  }) => {
    await page.goto('/ajuda');
    await expect(page.locator('h1')).toHaveText('Ajuda');
    const first = page.getByRole('button', { name: 'O que acontece depois que eu envio?' });
    await expect(first).toHaveAttribute('aria-expanded', 'false');
    await first.focus();
    await page.keyboard.press('Enter');
    await expect(first).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText('A denúncia chega à equipe de apuração')).toBeVisible();
    await page.keyboard.press('Space');
    await expect(first).toHaveAttribute('aria-expanded', 'false');
    for (const question of [
      'Quanto tempo leva?',
      'E se eu perder a chave?',
      'A equipe sabe quem eu sou?',
      'Como respondo a uma pergunta da equipe?',
    ]) {
      await expect(page.getByRole('button', { name: question })).toBeVisible();
    }
  });

  test('o link de uma resposta abre a consulta', async ({ page }) => {
    await page.goto('/ajuda');
    await page.getByRole('button', { name: 'Como respondo a uma pergunta da equipe?' }).click();
    await page
      .getByRole('link', { name: 'Consultar uma denúncia' })
      .filter({ visible: true })
      .click();
    await expect(page.locator('h1')).toHaveText('Consultar denúncia');
  });

  for (const scheme of COLOR_SCHEMES) {
    test(`todas as respostas abertas: sem violação de acessibilidade nem rolagem horizontal (${scheme})`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto('/ajuda');
      for (const header of await page.locator('main h2 > button').all()) {
        await header.click();
        await expect(header).toHaveAttribute('aria-expanded', 'true');
      }
      await expectNoBlocking(page, `ajuda aberta (${scheme})`);
      for (const viewport of NARROW_VIEWPORTS) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await expectNoHorizontalScroll(page);
      }
    });
  }
});

test.describe('página não encontrada', () => {
  const SENTINEL = 'sentinela-DV-404';

  test('endereço desconhecido mostra a página sem repetir o endereço; o início abre pelo link', async ({
    page,
  }) => {
    await page.goto(`/${SENTINEL}`);
    await expect(page.locator('h1')).toHaveText('Página não encontrada');
    expect(await page.title()).toBe('Página não encontrada | Canal de Denúncias');
    await expect(page.locator('body')).not.toContainText(SENTINEL);
    expect(await page.title()).not.toContain(SENTINEL);
    await reloadWhenSettled(page);
    await expect(page.locator('h1')).toHaveText('Página não encontrada');
    await expect(page.locator('body')).not.toContainText(SENTINEL);
    await page.getByRole('link', { name: 'Ir para o início' }).click();
    await expect(page.locator('h1')).toHaveText('Canal de Denúncias');
  });

  test('endereço desconhecido dentro do envio também mostra a página', async ({ page }) => {
    await page.goto('/nova-denuncia/inexistente');
    await expect(page.locator('h1')).toHaveText('Página não encontrada');
    await page.getByRole('link', { name: 'Fazer uma denúncia' }).click();
    await expect(page.locator('h1')).toHaveText('Tipo de denunciante');
  });
});
