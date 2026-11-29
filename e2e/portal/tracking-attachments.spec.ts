import { readFile } from 'node:fs/promises';
import { expect, test } from '../fixtures/privacy-guards';
import { expectNoHorizontalScroll } from '../support/layout';
import { expectNoBlocking } from '../support/a11y';
import { MOCK_RECEIPT, MOCK_TOKEN_SENTINEL } from '../support/mock-api';
import { openTracking } from './tracking-helpers';

/**
 * Complementos com anexos no acompanhamento (PTRK-03, feature 014) contra o simulador: lista e download, anexo da
 * equipe junto da mensagem dela, envio sozinho e ligado a uma mensagem, recusas, "aguardando sua resposta" e denúncia
 * encerrada. O nome escolhido e o conteúdo nunca vão para URL, título, armazenamento ou console.
 */
const SECRET_NAME = 'comprovante-fulana-SECRETO.pdf';
const PDF = { name: SECRET_NAME, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n') };
const TEAM_MESSAGE = 'Pode informar qual sistema foi afetado? (SIMULADA)';

test.beforeEach(({ privacyGuards }) => {
  privacyGuards.trackSensitive(MOCK_RECEIPT.protocol);
  privacyGuards.trackSensitive(MOCK_RECEIPT.accessKey);
  privacyGuards.trackSensitive(MOCK_TOKEN_SENTINEL);
  privacyGuards.trackSensitive(SECRET_NAME);
});

test('lista os anexos, mostra o da equipe junto da mensagem e baixa com o nome da API', async ({
  page,
  request,
}) => {
  await openTracking(page, request);
  const list = page.getByTestId('attachments');
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await expect(list).toContainText('orientacoes-SIMULADA.pdf');
  await expect(list).toContainText('Equipe de apuração');
  const teamMessage = page
    .getByTestId('messages')
    .getByRole('listitem')
    .filter({ hasText: TEAM_MESSAGE });
  await expect(teamMessage.getByRole('group', { name: 'Anexos da mensagem' })).toContainText(
    'orientacoes-SIMULADA.pdf',
  );

  const download = page.waitForEvent('download');
  await list.getByRole('button', { name: 'Baixar orientacoes-SIMULADA.pdf' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('orientacoes-SIMULADA.pdf');
  expect((await readFile((await file.path())!)).toString()).toBe('%PDF-1.4\n');
});

test('anexo sozinho: enviado sem mensagem, aparece como anexo-1.pdf; o nome escolhido não sai da tela', async ({
  page,
  request,
  privacyGuards,
}) => {
  const mock = await openTracking(page, request);
  await expect(page.getByTestId('metadata-notice')).toBeVisible();
  await page.getByTestId('file-input').setInputFiles([PDF]);
  await page.getByRole('button', { name: 'Enviar anexos' }).click();
  await expect(page.getByTestId('attachments')).toContainText('anexo-1.pdf');
  await expect(page.getByTestId('attachments')).toContainText('Você');
  await expect(page.getByRole('list', { name: 'Arquivos escolhidos' })).toHaveCount(0);
  const stats = await mock.stats();
  expect(stats.uploadMessageIds).toEqual([null]);
  expect(stats.messages).toBe(0);
  await privacyGuards.checkStorage();
});

test('mensagem e anexo: a mensagem vai primeiro e o anexo fica ligado a ela', async ({
  page,
  request,
}) => {
  const mock = await openTracking(page, request);
  await page.getByLabel('Sua mensagem').fill('Segue o comprovante.');
  await page.getByTestId('file-input').setInputFiles([PDF]);
  await page.getByRole('button', { name: 'Enviar mensagem' }).click();
  const mine = page
    .getByTestId('messages')
    .getByRole('listitem')
    .filter({ hasText: 'Segue o comprovante.' });
  await expect(mine.getByRole('group', { name: 'Anexos da mensagem' })).toContainText(
    'anexo-1.pdf',
  );
  const stats = await mock.stats();
  expect(stats.messages).toBe(1);
  expect(stats.uploadMessageIds).toHaveLength(1);
  expect(stats.uploadMessageIds[0]).toMatch(/^[A-Za-z0-9_-]{22}$/);
});

test('recusas: muitas tentativas com a espera; o arquivo fica para tentar de novo', async ({
  page,
  request,
}) => {
  const mock = await openTracking(page, request, { attachments: 'rate-limited' });
  await page.getByTestId('file-input').setInputFiles([PDF]);
  await page.getByRole('button', { name: 'Enviar anexos' }).click();
  const chosen = page.getByRole('list', { name: 'Arquivos escolhidos' });
  await expect(chosen).toContainText(
    'Não enviado: Muitos anexos em pouco tempo. Aguarde 10 minutos e tente de novo.',
  );
  await mock.setScenario({ attachments: 'ok' });
  await page.getByRole('button', { name: 'Enviar anexos' }).click();
  await expect(chosen).toHaveCount(0);
  await expect(page.getByTestId('attachments')).toContainText('anexo-1.pdf');
  await expect(page.locator('.mat-mdc-snack-bar-container')).toHaveCount(0);
});

test('aguardando sua resposta: o anexo sozinho não muda o status e a tela avisa', async ({
  page,
  request,
}) => {
  await openTracking(page, request, { report: 'awaiting' });
  await page.getByTestId('file-input').setInputFiles([PDF]);
  await expect(page.getByTestId('attachment-only-note')).toContainText(
    'O anexo sozinho não conta como resposta.',
  );
  await page.getByRole('button', { name: 'Enviar anexos' }).click();
  await expect(page.getByTestId('attachments')).toContainText('anexo-1.pdf');
  await expect(page.getByTestId('status')).toHaveText('Aguardando sua resposta');
});

test('denúncia encerrada: lista e download continuam, sem envio de anexo', async ({
  page,
  request,
}) => {
  await openTracking(page, request, { report: 'closed' });
  await expect(page.getByTestId('attachments')).toContainText('orientacoes-SIMULADA.pdf');
  await expect(page.getByTestId('file-input')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Anexos' })).toBeVisible();
});

test('acessibilidade e 320 px com arquivos escolhidos e recusados', async ({ page, request }) => {
  await openTracking(page, request, { attachments: 'antivirus-down' });
  await page
    .getByTestId('file-input')
    .setInputFiles([
      PDF,
      { name: 'programa.exe', mimeType: 'application/x-msdownload', buffer: Buffer.from('MZ') },
    ]);
  await page.getByRole('button', { name: 'Enviar anexos' }).click();
  await expect(page.getByText('A verificação de vírus está indisponível agora.')).toBeVisible();
  await expectNoBlocking(page, 'acompanhamento com anexos');
  await page.setViewportSize({ width: 320, height: 800 });
  await expectNoHorizontalScroll(page);
});
