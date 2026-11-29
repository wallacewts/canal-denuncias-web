import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { expectNoBlocking } from '../support/a11y';
import { COLOR_SCHEMES } from '../support/contrast';
import { expectNoHorizontalScroll, NARROW_VIEWPORTS } from '../support/layout';
import { STAFF } from '../support/mock-api';
import { signInByApi, signInInPage } from './auth-helpers';

/**
 * Revelação da identidade contra o simulador (feature 015, US2 e US3; contracts/screens.md e mock-api.md). As guardas
 * de privacidade estão ativas: a identidade revelada e a justificativa nunca vão para a URL, o título, o armazenamento
 * ou o console. Denúncias com identificação: 3 (sem pedidos), 6 (pendente de outra Analista) e 10 (pedido da Gestora
 * aprovado em vigor).
 */

const NAME = 'Pessoa Identificada SIMULADA';
const JUSTIFICATION =
  'Justificativa sigilosa XQZ: precisamos confirmar o vínculo de quem denunciou com o setor citado.';
const reportUrl = (n: number) =>
  `/denuncias/0193a7b0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const panel = (page: Page) => page.getByTestId('identity');
const queueItems = (page: Page) => page.getByTestId('reveal-queue-item');

async function openIdentity(page: Page, n: number) {
  await page.goto(reportUrl(n));
  await expect(page.locator('h1')).toHaveText(`Denúncia DV-SIMUL-${String(n).padStart(5, '0')}`);
  await page.getByRole('tab', { name: 'Identidade' }).click();
  await expect(page.getByRole('tab', { name: 'Identidade' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
}

async function openQueue(page: Page) {
  await page.goto('/painel');
  await page
    .getByRole('navigation', { name: 'Menu' })
    .getByRole('link', { name: 'Pedidos de identidade' })
    .click();
  await expect(page).toHaveURL(/\/identidade\/pedidos$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pedidos de identidade');
}

test.describe('revelação da identidade (US2 e US3)', () => {
  test('Gestora pede, o DPO aprova pela fila e a Gestora vê a identidade, que some ao trocar de aba', async ({
    page,
    request,
    privacyGuards,
  }) => {
    test.setTimeout(120_000);
    privacyGuards.trackSensitive(NAME);
    privacyGuards.trackSensitive('Justificativa sigilosa XQZ');
    await signInByApi(page, request, STAFF.gestora);
    await openIdentity(page, 3);
    await expect(panel(page)).toContainText(
      'O pedido e cada visualização ficam registrados na trilha de auditoria.',
    );
    await page.getByLabel('Justificativa').fill('curta');
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(panel(page)).toContainText(
      'A justificativa precisa ter pelo menos 50 caracteres.',
    );
    await page.getByLabel('Justificativa').fill(JUSTIFICATION);
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(panel(page)).toContainText('Aguardando a decisão do DPO.');
    await expect(panel(page)).toContainText('Você pediu em');
    await expect(page.getByLabel('Justificativa')).toHaveCount(0);
    await expect(page.getByTestId('identity-announcer')).toHaveText(
      'Pedido enviado. Aguarde a decisão do DPO.',
    );

    // A Gestora não tem a fila.
    await expect(
      page
        .getByRole('navigation', { name: 'Menu' })
        .getByRole('link', { name: 'Pedidos de identidade' }),
    ).toHaveCount(0);
    await page.goto('/identidade/pedidos');
    await expect(page).toHaveURL(/\/acesso-negado$/);

    await signInInPage(page, STAFF.dpo);
    await openQueue(page);
    await page.getByLabel('Status').selectOption('PENDING');
    await expect(page).toHaveURL(/\/identidade\/pedidos\?status=PENDING$/);
    await expect(queueItems(page)).toHaveCount(2);
    const mine = queueItems(page).filter({ hasText: 'DV-SIMUL-00003' });
    await expect(mine).toContainText('Pedido por Gestora SIMULADA em');
    await mine.getByRole('button', { name: 'Ver justificativa' }).click();
    await expect(mine).toContainText(JUSTIFICATION);
    await expect(mine.getByRole('link', { name: 'Abrir denúncia' })).toHaveAttribute(
      'href',
      reportUrl(3),
    );
    await mine.getByRole('button', { name: 'Aprovar' }).click();
    const approve = page.getByRole('alertdialog', { name: 'Aprovar pedido de identidade' });
    await expect(approve).toContainText(
      'A pessoa que pediu poderá ver a identidade por 30 minutos a partir da aprovação.',
    );
    await approve.getByRole('button', { name: 'Aprovar' }).click();
    await expect(approve).toHaveCount(0);
    await expect(mine).toContainText('Aprovado');
    await expect(mine.getByRole('button', { name: 'Aprovar' })).toHaveCount(0);
    await expect(page.getByTestId('announcer')).toHaveText('Pedido aprovado.');

    const other = queueItems(page).filter({ hasText: 'DV-SIMUL-00006' });
    await other.getByRole('button', { name: 'Rejeitar' }).click();
    await page
      .getByRole('alertdialog', { name: 'Rejeitar pedido de identidade' })
      .getByRole('button', { name: 'Rejeitar' })
      .click();
    await expect(other).toContainText('Rejeitado');
    expect(await page.title()).toBe('Pedidos de identidade | Backoffice');

    // O DPO nunca vê a identidade: no detalhe não há aba "Identidade", só o aviso do relato.
    await page.goto(reportUrl(3));
    await expect(page.getByTestId('identity-notice')).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Identidade' })).toHaveCount(0);

    await signInInPage(page, STAFF.gestora);
    await openIdentity(page, 3);
    await expect(page.getByTestId('reveal-countdown')).toContainText('A janela termina em');
    await expect(page.getByTestId('revealed-identity')).toHaveCount(0);
    await page.getByRole('button', { name: 'Mostrar identidade' }).click();
    await expect(page.getByTestId('revealed-identity')).toContainText(NAME);
    await expect(page.getByTestId('revealed-identity')).toContainText(
      'contato.SIMULADA@exemplo.test',
    );
    await expect(page.getByTestId('identity-announcer')).toHaveText('Identidade exibida.');
    expect(await page.title()).toBe('Denúncia | Backoffice');
    await privacyGuards.checkStorage();

    // Com sete abas, o cabeçalho pagina e "Relato" sai da área visível: a troca é feita pelo teclado (Home e Enter).
    await page.getByRole('tab', { name: 'Identidade' }).press('Home');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('tab', { name: 'Relato' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByText(NAME)).toHaveCount(0);
    await page.getByRole('tab', { name: 'Identidade' }).click();
    await expect(page.getByTestId('revealed-identity')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Mostrar identidade' })).toBeVisible();
  });

  test('fim da janela: a identidade some sozinha e o pedido aparece como expirado', async ({
    page,
    request,
    privacyGuards,
  }) => {
    privacyGuards.trackSensitive(NAME);
    await signInByApi(page, request, STAFF.gestora, { revealWindowSeconds: 6 });
    await openIdentity(page, 10);
    await page.getByRole('button', { name: 'Mostrar identidade' }).click();
    await expect(page.getByTestId('revealed-identity')).toContainText(NAME);
    await expect(page.getByTestId('identity-announcer')).toHaveText(
      'A janela de visualização terminou. A identidade foi retirada da tela.',
      { timeout: 10_000 },
    );
    await expect(page.getByText(NAME)).toHaveCount(0);
    await expect(page.getByTestId('reveal-request').first()).toContainText('Expirado');
    await expect(page.getByLabel('Justificativa')).toBeVisible();
  });

  test('pedido pendente de outra pessoa: status sem formulário; serviço indisponível', async ({
    page,
    request,
  }) => {
    const mock = await signInByApi(page, request, STAFF.gestora);
    await openIdentity(page, 6);
    await expect(panel(page)).toContainText('Outra pessoa da equipe pediu em');
    await expect(page.getByLabel('Justificativa')).toHaveCount(0);
    await mock.setScenario({ identityService: 'unavailable' });
    await openIdentity(page, 10);
    await page.getByRole('button', { name: 'Mostrar identidade' }).click();
    await expect(page.getByTestId('identity-refusal')).toHaveText(
      'O serviço de identidade está indisponível. Tente de novo em alguns minutos.',
    );
    await expect(page.getByTestId('revealed-identity')).toHaveCount(0);
  });

  test('fila com "Carregar mais"', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.dpo, { revealQueue: 'many' });
    await openQueue(page);
    await expect(queueItems(page)).toHaveCount(20);
    await page.getByRole('button', { name: 'Carregar mais' }).click();
    await expect(queueItems(page)).toHaveCount(40);
    await page.getByRole('button', { name: 'Carregar mais' }).click();
    await expect(queueItems(page)).toHaveCount(48);
    await expect(page.getByRole('button', { name: 'Carregar mais' })).toHaveCount(0);
  });

  for (const viewport of NARROW_VIEWPORTS) {
    test(`aba e fila sem rolagem horizontal em ${viewport.name}`, async ({ page, request }) => {
      await signInByApi(page, request, STAFF.gestora);
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await openIdentity(page, 10);
      await page.getByRole('button', { name: 'Mostrar identidade' }).click();
      await expect(page.getByTestId('revealed-identity')).toBeVisible();
      await expectNoHorizontalScroll(page);
      await signInInPage(page, STAFF.dpo);
      // Em tela estreita o menu fica recolhido: a fila é aberta pelo endereço.
      await page.goto('/identidade/pedidos');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pedidos de identidade');
      await queueItems(page).first().getByRole('button', { name: 'Ver justificativa' }).click();
      await expectNoHorizontalScroll(page);
    });
  }
});

for (const scheme of COLOR_SCHEMES) {
  test.describe(`acessibilidade da identidade (${scheme})`, () => {
    test.use({ colorScheme: scheme });
    test('aba com o formulário e o erro; identidade com a contagem; fila com o diálogo', async ({
      page,
      request,
    }) => {
      test.setTimeout(90_000);
      await signInByApi(page, request, STAFF.gestora);
      await openIdentity(page, 3);
      await page.getByRole('button', { name: 'Enviar pedido' }).click();
      await expect(panel(page)).toContainText('Escreva a justificativa.');
      await expectNoBlocking(page, 'aba de identidade com o formulário');
      await openIdentity(page, 10);
      await page.getByRole('button', { name: 'Mostrar identidade' }).click();
      await expect(page.getByTestId('revealed-identity')).toBeVisible();
      await expectNoBlocking(page, 'identidade revelada');
      await signInInPage(page, STAFF.dpo);
      await openQueue(page);
      await queueItems(page).first().getByRole('button', { name: 'Ver justificativa' }).click();
      await expectNoBlocking(page, 'fila de pedidos');
      await queueItems(page)
        .filter({ hasText: 'DV-SIMUL-00006' })
        .getByRole('button', { name: 'Aprovar' })
        .click();
      await expect(page.getByRole('alertdialog')).toContainText('30 minutos');
      await expectNoBlocking(page, 'diálogo de aprovação');
    });
  });
}
