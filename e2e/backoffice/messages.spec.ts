import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { expectNoBlocking } from '../support/a11y';
import { COLOR_SCHEMES } from '../support/contrast';
import { expectNoHorizontalScroll, NARROW_VIEWPORTS } from '../support/layout';
import { STAFF } from '../support/mock-api';
import { signInByApi, signInInPage } from './auth-helpers';

/**
 * Mensagens com o denunciante no detalhe contra o simulador (feature 012; contracts/message-screens.md e
 * mock-messages-api.md). As guardas de privacidade estão ativas: o texto das mensagens nunca vai para a URL, o título,
 * o armazenamento ou o console. Denúncias simuladas: 2 em apuração com pergunta da equipe, 5 em apuração sem ela (as
 * duas da Analista), 6 concluída e 10 recebida (sem conversa).
 */

const reportUrl = (n: number) =>
  `/denuncias/0193a7b0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const panel = (page: Page) => page.getByTestId('messages');
const items = (page: Page) => page.getByTestId('message-item');

async function openMessages(page: Page, n: number) {
  await page.goto(reportUrl(n));
  await expect(page.locator('h1')).toHaveText(`Denúncia DV-SIMUL-${String(n).padStart(5, '0')}`);
  await page.getByRole('tab', { name: 'Mensagens' }).click();
  await expect(page.getByRole('tab', { name: 'Mensagens' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
}

test.describe('mensagens no detalhe (US1)', () => {
  test('Analista responsável lê, envia e libera "Aguardar o denunciante"; o texto não vaza', async ({
    page,
    request,
    privacyGuards,
  }) => {
    privacyGuards.trackSensitive('Pergunta sigilosa XQZ');
    await signInByApi(page, request, STAFF.analistaComDenuncias);
    await openMessages(page, 5);
    const wait = page
      .getByTestId('case-actions')
      .getByRole('button', { name: 'Aguardar o denunciante' });
    await expect(wait).toBeDisabled();
    await expect(items(page)).toHaveCount(1);
    await expect(items(page).first()).toContainText('Denunciante');
    await expect(items(page).first()).toContainText('Mensagem do denunciante SIMULADA');
    await expect(panel(page)).toContainText(
      'O denunciante vê a mensagem como "Equipe de apuração", sem o seu nome.',
    );

    const field = page.getByLabel('Nova mensagem');
    await page.getByRole('button', { name: 'Enviar mensagem' }).click();
    await expect(panel(page)).toContainText('Escreva a mensagem.');
    await field.fill('Pergunta sigilosa XQZ');
    await expect(panel(page)).toContainText('21 de 5.000 caracteres');
    await page.getByRole('button', { name: 'Enviar mensagem' }).click();
    await expect(items(page)).toHaveCount(2);
    await expect(items(page).last()).toContainText('Analista Ocupada SIMULADA');
    await expect(items(page).last()).toContainText('Ainda não lida pelo denunciante');
    await expect(items(page).last()).toContainText('Pergunta sigilosa XQZ');
    await expect(field).toHaveValue('');
    await expect(page.getByTestId('announcer')).toHaveText('Mensagem enviada.');
    await expect(wait).toBeEnabled();
    await expect(page.getByRole('tab', { name: 'Mensagens' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(await page.title()).toBe('Denúncia | Backoffice');
    await privacyGuards.checkStorage();

    await page.getByRole('button', { name: 'Atualizar' }).click();
    await expect(page.getByTestId('messages-announcer')).toHaveText('Nenhuma mensagem nova.');
  });

  test('DPO lê sem o campo de envio; encerrada sem campo para quem trata; recebida vazia', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.dpo);
    await openMessages(page, 2);
    await expect(items(page)).toHaveCount(2);
    await expect(items(page).last()).toContainText('Lida pelo denunciante');
    await expect(page.getByLabel('Nova mensagem')).toHaveCount(0);
    await expect(panel(page).getByRole('button', { name: 'Enviar mensagem' })).toHaveCount(0);

    await signInInPage(page, STAFF.gestora);
    await openMessages(page, 6);
    await expect(items(page).first()).toBeVisible();
    await expect(page.getByLabel('Nova mensagem')).toHaveCount(0);
    await expect(panel(page)).toContainText(
      'Esta denúncia foi encerrada. A conversa fica disponível para leitura.',
    );
    await openMessages(page, 10);
    await expect(panel(page)).toContainText('Nenhuma mensagem ainda.');
  });

  test('muitas mensagens: "Carregar mais" até o fim', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.gestora, { staffMessages: 'many' });
    await openMessages(page, 2);
    await expect(items(page)).toHaveCount(100);
    const more = panel(page).getByRole('button', { name: 'Carregar mais' });
    await more.click();
    await expect(items(page)).toHaveCount(132);
    await expect(more).toHaveCount(0);
    await expect(page.getByTestId('messages-announcer')).toHaveText('32 mensagens carregadas.');
  });

  test('erro na leitura com "Tentar de novo"; cofre indisponível no envio mantém o texto', async ({
    page,
    request,
    privacyGuards,
  }) => {
    privacyGuards.trackSensitive('Texto mantido XQZ');
    const mock = await signInByApi(page, request, STAFF.gestora, { staffMessages: 'error' });
    await openMessages(page, 5);
    await expect(panel(page)).toContainText('Não foi possível carregar as mensagens.');
    await mock.setScenario({ staffMessages: 'some', caseWrite: 'unavailable' });
    await panel(page).getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(items(page)).toHaveCount(1);
    await page.getByLabel('Nova mensagem').fill('Texto mantido XQZ');
    await page.getByRole('button', { name: 'Enviar mensagem' }).click();
    await expect(page.getByLabel('Nova mensagem')).toHaveValue('Texto mantido XQZ');
    await expect(items(page)).toHaveCount(1);
  });

  for (const viewport of NARROW_VIEWPORTS) {
    test(`mensagem longa legível sem rolagem horizontal em ${viewport.name}`, async ({
      page,
      request,
    }) => {
      await signInByApi(page, request, STAFF.gestora);
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await openMessages(page, 5);
      await page.getByLabel('Nova mensagem').fill(`Pergunta longa ${'p'.repeat(4_900)}`);
      await page.getByRole('button', { name: 'Enviar mensagem' }).click();
      await expect(items(page)).toHaveCount(2);
      await expectNoHorizontalScroll(page);
    });
  }
});

for (const scheme of COLOR_SCHEMES) {
  test.describe(`acessibilidade das mensagens (${scheme})`, () => {
    test.use({ colorScheme: scheme });
    test('aba com a conversa, o campo com erro e a recusa', async ({ page, request }) => {
      await signInByApi(page, request, STAFF.gestora);
      await openMessages(page, 2);
      await expect(items(page)).toHaveCount(2);
      await page.getByRole('button', { name: 'Enviar mensagem' }).click();
      await expect(panel(page)).toContainText('Escreva a mensagem.');
      await expectNoBlocking(page, 'aba de mensagens');
    });
  });
}
