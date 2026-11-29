import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { expectNoBlocking } from '../support/a11y';
import { COLOR_SCHEMES } from '../support/contrast';
import { expectNoHorizontalScroll, NARROW_VIEWPORTS } from '../support/layout';
import { STAFF } from '../support/mock-api';
import { signInByApi, signInInPage } from './auth-helpers';

/**
 * Anexos no detalhe contra o simulador (feature 015, US1 e US4; contracts/screens.md e mock-api.md). O envio passa pelo
 * nginx de produção do backoffice (limite de 11 MB só na rota de anexos). Denúncias simuladas: 1 em triagem (PNG da
 * Gestora), 2 em apuração (texto com mensagem e PDF do denunciante), 6 concluída e 4 sem anexos.
 */

const reportUrl = (n: number) =>
  `/denuncias/0193a7b0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const panel = (page: Page) => page.getByTestId('attachments');
const items = (page: Page) => page.getByTestId('attachment-item');
const refusal = (page: Page) => page.getByTestId('attachment-refusal');
const PDF = (size = 64) =>
  Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(Math.max(0, size - 9), 0x20)]);

async function openAttachments(page: Page, n: number) {
  await page.goto(reportUrl(n));
  await expect(page.locator('h1')).toHaveText(`Denúncia DV-SIMUL-${String(n).padStart(5, '0')}`);
  await page.getByRole('tab', { name: 'Anexos' }).click();
  await expect(page.getByRole('tab', { name: 'Anexos' })).toHaveAttribute('aria-selected', 'true');
}

async function choose(page: Page, name: string, buffer: Buffer, mimeType = 'application/pdf') {
  await panel(page).locator('input[type="file"]').setInputFiles({ name, mimeType, buffer });
}

test.describe('anexos no detalhe (US1)', () => {
  test('lista com quem enviou e o aviso do antivírus; download salva com o nome da lista', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora);
    await openAttachments(page, 2);
    await expect(page.getByTestId('scan-notice')).toContainText(
      'Só ficam guardados os arquivos aprovados pelo antivírus.',
    );
    await expect(items(page)).toHaveCount(2);
    await expect(items(page).first()).toContainText('anexo-1.txt');
    await expect(items(page).first()).toContainText('Texto ·');
    await expect(items(page).first()).toContainText('Enviado por Denunciante em');
    await expect(items(page).first()).toContainText('Veio com uma mensagem');
    await expect(items(page).last()).toContainText('PDF ·');

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Baixar anexo-2.pdf' }).click();
    expect((await download).suggestedFilename()).toBe('anexo-2.pdf');
    await expect(page.getByTestId('attachments-announcer')).toHaveText(
      'Download de anexo-2.pdf iniciado.',
    );
    // Nada abre dentro do app: a tela continua no detalhe.
    await expect(page).toHaveURL(new RegExp(`${reportUrl(2)}$`));
  });

  test('envio de um PDF de 1,5 MB pelo nginx; validação antes do envio', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora);
    await openAttachments(page, 1);
    await expect(items(page)).toHaveCount(1);
    await expect(panel(page)).toContainText(
      'O arquivo fica só para a equipe; o denunciante não o vê.',
    );
    await choose(page, 'planilha.xlsx', Buffer.from('x'), 'application/vnd.ms-excel');
    await expect(refusal(page)).toHaveText(
      'Este tipo de arquivo não é aceito. Envie PDF, PNG, JPEG ou texto (.txt).',
    );
    await choose(page, 'vazio.pdf', Buffer.alloc(0));
    await expect(refusal(page)).toHaveText('O arquivo está vazio. Escolha outro arquivo.');

    await choose(page, 'relatório da equipe.pdf', PDF(1_536 * 1024));
    await expect(items(page)).toHaveCount(2);
    await expect(items(page).last()).toContainText('relatório da equipe.pdf');
    await expect(items(page).last()).toContainText('PDF · 1,5 MB');
    await expect(items(page).last()).toContainText('Enviado por Gestora SIMULADA em');
    await expect(page.getByTestId('attachments-announcer')).toHaveText(
      'Arquivo relatório da equipe.pdf enviado.',
    );
    await expect(refusal(page)).toHaveCount(0);
  });

  test('recusas do envio com mensagem própria', async ({ page, request }) => {
    const mock = await signInByApi(page, request, STAFF.gestora, { staffUpload: 'infected' });
    await openAttachments(page, 1);
    await expect(items(page)).toHaveCount(1);
    const cases = [
      ['infected', 'O antivírus encontrou uma ameaça neste arquivo. Ele não foi guardado.'],
      [
        'type',
        'O arquivo não é um PDF, PNG, JPEG ou texto aceito. PDF protegido por senha também é recusado.',
      ],
      ['limit', 'Esta denúncia já tem o máximo de 50 anexos da equipe.'],
      [
        'antivirus-down',
        'A verificação de antivírus está indisponível. Tente de novo em alguns minutos.',
      ],
      ['busy', 'Há muitos arquivos sendo verificados agora. Tente de novo em alguns instantes.'],
    ] as const;
    for (const [scenario, text] of cases) {
      await mock.setScenario({ staffUpload: scenario });
      await choose(page, 'arquivo.pdf', PDF());
      await expect(refusal(page)).toHaveText(text);
      await expect(items(page)).toHaveCount(1);
    }
  });

  test('DPO lê e baixa sem envio; encerrada sem envio para quem trata; sem anexos', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.dpo);
    await openAttachments(page, 2);
    await expect(items(page)).toHaveCount(2);
    await expect(panel(page).getByRole('button', { name: 'Enviar arquivo' })).toHaveCount(0);
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Baixar anexo-1.txt' }).click();
    expect((await download).suggestedFilename()).toBe('anexo-1.txt');

    await signInInPage(page, STAFF.gestora);
    await openAttachments(page, 6);
    await expect(panel(page).getByRole('button', { name: 'Enviar arquivo' })).toHaveCount(0);
    await expect(panel(page)).toContainText(
      'Esta denúncia foi encerrada e não aceita novos arquivos.',
    );
    await openAttachments(page, 4);
    await expect(panel(page)).toContainText('Nenhum anexo ainda.');
  });

  for (const viewport of NARROW_VIEWPORTS) {
    test(`lista legível sem rolagem horizontal em ${viewport.name}`, async ({ page, request }) => {
      await signInByApi(page, request, STAFF.gestora);
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await openAttachments(page, 1);
      await choose(page, `${'nome-muito-longo-'.repeat(8)}.pdf`, PDF());
      await expect(items(page)).toHaveCount(2);
      await expectNoHorizontalScroll(page);
    });
  }
});

for (const scheme of COLOR_SCHEMES) {
  test.describe(`acessibilidade dos anexos (${scheme})`, () => {
    test.use({ colorScheme: scheme });
    test('aba com a lista, o envio e uma recusa', async ({ page, request }) => {
      await signInByApi(page, request, STAFF.gestora, { staffUpload: 'infected' });
      await openAttachments(page, 2);
      await expect(items(page)).toHaveCount(2);
      await choose(page, 'arquivo.pdf', PDF());
      await expect(refusal(page)).toBeVisible();
      await expectNoBlocking(page, 'aba de anexos');
    });
  });
}
