import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { MOCK_RECEIPT, useMockSession } from '../support/mock-api';
import { DESCRIPTION, expectStep, fillMinimalReport } from './new-report-helpers';
import { TRACKING_TITLE, submitAccess } from './tracking-helpers';

/**
 * Anexos no wizard (PNEW-07, feature 014): escolha e recusas no navegador, revisão, envio depois do 201 com a credencial
 * aberta pelo próprio portal, andamento na tela do protocolo, recusas da API e a credencial encerrada no fim. O nome
 * do arquivo nunca vai para URL, título, armazenamento ou console (guardas de privacidade).
 */
const SECRET_NAME = 'planilha-salarios-fulana.pdf';
const PDF = { name: SECRET_NAME, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n') };
const PNG = {
  name: 'foto.png',
  mimeType: 'image/png',
  buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
};
const EICAR = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

/** Da revisão (com o mínimo preenchido) volta aos anexos, escolhe os arquivos e chega de novo à revisão. */
async function attach(page: Page, files: Parameters<Page['setInputFiles']>[1]) {
  await page.getByRole('link', { name: 'Editar anexos' }).click();
  await expectStep(page, 'Anexos', 5);
  await page.getByTestId('file-input').setInputFiles(files);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expectStep(page, 'Identificação', 6);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expectStep(page, 'Revisão', 7);
}

const uploadList = (page: Page) => page.getByRole('list', { name: 'Envio dos anexos' });

test.describe('anexos no wizard', () => {
  test('escolhe, recusa no navegador, revisa, envia e vê o andamento; a credencial é encerrada no fim', async ({
    page,
    request,
    privacyGuards,
  }) => {
    privacyGuards.trackSensitive(SECRET_NAME);
    privacyGuards.trackSensitive('salarios');
    const mock = await useMockSession(page, request);
    await fillMinimalReport(page);
    await page.getByRole('link', { name: 'Editar anexos' }).click();
    await expectStep(page, 'Anexos', 5);
    await expect(page.getByTestId('metadata-notice')).toContainText('metadados');

    await page
      .getByTestId('file-input')
      .setInputFiles([
        PDF,
        PNG,
        { name: 'programa.exe', mimeType: 'application/x-msdownload', buffer: Buffer.from('MZ') },
        { name: 'vazio.txt', mimeType: 'text/plain', buffer: Buffer.alloc(0) },
      ]);
    await expect(page.getByRole('status').filter({ hasText: 'arquivos adicionados' })).toHaveText(
      '2 arquivos adicionados.',
    );
    const rejected = page.getByTestId('rejected-files');
    await expect(rejected).toContainText('programa.exe: tipo não aceito');
    await expect(rejected).toContainText('vazio.txt: o arquivo está vazio.');
    const chosen = page.getByRole('list', { name: 'Arquivos escolhidos' });
    await expect(chosen.getByRole('listitem')).toHaveCount(2);

    // Remover por teclado leva o foco ao próximo "Remover".
    await page.getByRole('button', { name: `Remover ${SECRET_NAME}` }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Remover foto.png' })).toBeFocused();
    await page.getByTestId('file-input').setInputFiles([PDF]);
    await expect(chosen.getByRole('listitem')).toHaveCount(2);

    await page.getByRole('button', { name: 'Continuar' }).click();
    await expectStep(page, 'Identificação', 6);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expectStep(page, 'Revisão', 7);
    await expect(
      page.getByText('2 arquivos. Os arquivos são enviados logo depois da denúncia.'),
    ).toBeVisible();
    await expect(page.getByText(SECRET_NAME, { exact: false })).toBeVisible();

    await page.getByRole('button', { name: 'Enviar denúncia' }).click();
    await expect(page.locator('h1')).toHaveText('Protocolo gerado');
    await expect(page.getByTestId('protocol')).toHaveText(MOCK_RECEIPT.protocol);
    await expect(uploadList(page).getByRole('listitem')).toHaveCount(2);
    await expect(page.getByTestId('uploads-status')).toHaveText('Todos os anexos foram enviados.');
    await expect(uploadList(page).getByText('Enviado', { exact: true })).toHaveCount(2);
    expect(await page.title()).not.toContain(SECRET_NAME);

    const stats = await mock.stats();
    expect(stats.submissions).toBe(1);
    expect(stats.sessions).toBe(1);
    expect(stats.uploads).toBe(2);
    expect(stats.uploadMessageIds).toEqual([null, null]);
    await expect.poll(async () => (await mock.stats()).closes).toBe(1);
    await privacyGuards.checkStorage();
  });

  test('recusas da API: tipo detectado, vírus e antivírus fora do ar, com a orientação do acompanhamento', async ({
    page,
    request,
  }) => {
    const mock = await useMockSession(page, request);
    await fillMinimalReport(page);
    await attach(page, [
      { name: 'disfarcado.pdf', mimeType: 'application/pdf', buffer: Buffer.from([0x4d, 0x5a, 0]) },
      { name: 'teste.txt', mimeType: 'text/plain', buffer: Buffer.from(EICAR) },
      PDF,
    ]);
    await mock.setScenario({ attachments: 'ok' });
    await page.getByRole('button', { name: 'Enviar denúncia' }).click();
    await expect(page.getByTestId('uploads-status')).toHaveText('2 anexos não foram enviados.');
    const list = uploadList(page);
    await expect(list).toContainText(
      'Não enviado: O conteúdo do arquivo não é PDF, PNG, JPEG ou texto (ou é um PDF protegido por senha).',
    );
    await expect(list).toContainText(
      'Não enviado: O antivírus encontrou uma ameaça neste arquivo, e ele não foi guardado.',
    );
    await expect(list.getByText('Enviado', { exact: true })).toHaveCount(1);
    await expect(page.getByTestId('uploads-failed')).toContainText(
      'podem ser enviados pelo acompanhamento',
    );
  });

  test('antivírus indisponível: o motivo aparece no anexo', async ({ page, request }) => {
    await useMockSession(page, request, { attachments: 'antivirus-down' });
    await fillMinimalReport(page);
    await attach(page, [PDF]);
    await page.getByRole('button', { name: 'Enviar denúncia' }).click();
    await expect(uploadList(page)).toContainText(
      'A verificação de vírus está indisponível agora. Tente de novo mais tarde.',
    );
  });

  test('falha ao abrir o acesso: todos não enviados, protocolo e chave continuam na tela', async ({
    page,
    request,
  }) => {
    await useMockSession(page, request, { access: 'unavailable' });
    await fillMinimalReport(page);
    await attach(page, [PDF, PNG]);
    await page.getByRole('button', { name: 'Enviar denúncia' }).click();
    await expect(page.getByTestId('access-key')).toBeVisible();
    await expect(page.getByTestId('uploads-status')).toHaveText('2 anexos não foram enviados.');
    await expect(
      uploadList(page).getByText('Não enviado: Não foi possível enviar o arquivo agora.'),
    ).toHaveCount(2);
    // Nenhuma mensagem padrão por cima da tela do protocolo.
    await expect(page.locator('.mat-mdc-snack-bar-container')).toHaveCount(0);
  });

  test('concluir durante o envio pede confirmação', async ({ page, request }) => {
    await useMockSession(page, request, { attachments: 'slow' });
    await fillMinimalReport(page);
    await attach(page, [PDF]);
    await page.getByRole('button', { name: 'Enviar denúncia' }).click();
    await expect(uploadList(page).getByText('Enviando…')).toBeVisible();
    await page.getByRole('checkbox', { name: 'Guardei o protocolo e a chave' }).check();
    await page.getByRole('button', { name: 'Concluir' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('Sair antes de terminar o envio dos anexos?');
    await dialog.getByRole('button', { name: 'Ficar' }).click();
    await expect(page.getByTestId('uploads-status')).toHaveText('Todos os anexos foram enviados.');
  });

  test('com um acompanhamento aberto na mesma aba, os anexos vão com a credencial nova e o acompanhamento continua', async ({
    page,
    request,
    privacyGuards,
  }) => {
    const tokens: string[] = [];
    const uploadAuth: string[] = [];
    page.on('response', async (response) => {
      if (response.url().endsWith('/tracking/sessions') && response.status() === 200)
        tokens.push(((await response.json()) as { token: string }).token);
    });
    page.on('request', (req) => {
      if (req.url().endsWith('/me/attachments') && req.method() === 'POST')
        uploadAuth.push(req.headers()['authorization'] ?? '');
    });
    const mock = await useMockSession(page, request);
    await page.goto('/consultar');
    await submitAccess(page);
    await expect(page.locator('h1')).toHaveText(TRACKING_TITLE);

    // Navegação dentro do app: o acompanhamento continua na memória.
    await page
      .getByRole('navigation', { name: 'Principal' })
      .getByRole('link', { name: 'Nova denúncia' })
      .click();
    await expectStep(page, 'Tipo de denunciante', 1);
    await page.getByRole('radio', { name: 'Colaborador' }).check();
    await page.getByRole('button', { name: 'Continuar' }).click();
    await page.getByRole('radio', { name: 'Vazamento de dados' }).check();
    await page.getByRole('button', { name: 'Continuar' }).click();
    await page.getByLabel('Descrição').fill(DESCRIPTION);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expectStep(page, 'Envolvidos', 4);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expectStep(page, 'Anexos', 5);
    await page.getByTestId('file-input').setInputFiles([PDF]);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expectStep(page, 'Revisão', 7);
    await page.getByRole('button', { name: 'Enviar denúncia' }).click();
    await expect(page.getByTestId('uploads-status')).toHaveText('Todos os anexos foram enviados.');
    await expect.poll(async () => (await mock.stats()).closes).toBe(1);

    expect(tokens).toHaveLength(2);
    tokens.forEach((t) => privacyGuards.trackSensitive(t));
    expect(uploadAuth).toEqual([`Bearer ${tokens[1]}`]);
    // A credencial do wizard foi encerrada; a do acompanhamento continua valendo.
    expect(await mock.reportStatusWith(`Bearer ${tokens[1]}`)).toBe(401);
    expect(await mock.reportStatusWith(`Bearer ${tokens[0]}`)).toBe(200);
  });
});

test('o título da etapa e o andamento não levam o nome do arquivo', async ({ page, request }) => {
  await useMockSession(page, request);
  await fillMinimalReport(page);
  await attach(page, [PDF]);
  expect(await page.title()).toBe('Revisão | Canal de Denúncias');
  await page.getByRole('button', { name: 'Enviar denúncia' }).click();
  await expect(page.getByTestId('uploads-status')).toHaveText('Todos os anexos foram enviados.');
  await expect(page).toHaveURL(/\/nova-denuncia\/protocolo$/);
  expect(await page.title()).toBe('Protocolo gerado | Canal de Denúncias');
  await expect(page.getByText(TRACKING_TITLE)).toHaveCount(0);
});
