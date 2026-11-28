import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { expectNoBlocking } from '../support/a11y';
import { COLOR_SCHEMES } from '../support/contrast';
import { STAFF } from '../support/mock-api';
import { signInByApi, signInInPage } from './auth-helpers';

/**
 * Tratativa do caso contra o simulador (feature 008; contracts/case-screens.md e mock-case-api.md). As guardas de
 * privacidade estão ativas: justificativa, nota e motivo nunca na URL, no título, no armazenamento ou no console.
 * Denúncias simuladas: 10 recebida, 21 em triagem sem responsável, 2 e 5 em apuração da Analista.
 */

const reportUrl = (n: number) =>
  `/denuncias/0193a7b0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const actions = (page: Page) => page.getByTestId('case-actions');
const field = (page: Page, label: string) =>
  actions(page)
    .locator('dt', { hasText: new RegExp(`^${label}$`) })
    .locator('xpath=following-sibling::dd[1]');

async function open(page: Page, n: number) {
  await page.goto(reportUrl(n));
  await expect(page.locator('h1')).toHaveText(`Denúncia DV-SIMUL-${String(n).padStart(5, '0')}`);
}

async function transition(
  page: Page,
  action: string,
  fill?: (dialog: ReturnType<Page['getByRole']>) => Promise<void>,
) {
  await actions(page).getByRole('button', { name: action, exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  if (fill) await fill(dialog);
  await dialog.getByRole('button', { name: action, exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

test.describe('mudança de status (US1)', () => {
  test('Gestora percorre o caso: triagem, apuração, aguardar, retomar, concluir e arquivar', async ({
    page,
    request,
    privacyGuards,
  }) => {
    privacyGuards.trackSensitive('Justificativa e2e XQZ');
    await signInByApi(page, request, STAFF.gestora);
    await open(page, 10);
    await expect(field(page, 'Status')).toHaveText('Recebida');

    await transition(page, 'Iniciar triagem');
    await expect(field(page, 'Status')).toHaveText('Em triagem');
    await expect(page.getByTestId('announcer')).toHaveText('Status alterado para Em triagem.');
    await expect(actions(page).getByRole('heading', { name: 'Tratativa' })).toBeFocused();

    await transition(page, 'Encaminhar para apuração');
    await expect(field(page, 'Status')).toHaveText('Em apuração');

    await transition(page, 'Aguardar o denunciante');
    await expect(field(page, 'Prazo')).toContainText('Suspenso');
    await expect(field(page, 'Prazo de resposta do denunciante')).toBeVisible();

    await transition(page, 'Retomar apuração');
    await expect(field(page, 'Status')).toHaveText('Em apuração');

    await actions(page).getByRole('button', { name: 'Concluir', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Mudar para Concluída?' });
    await expect(dialog).toContainText('O denunciante verá o desfecho no acompanhamento.');
    await dialog.getByRole('button', { name: 'Concluir' }).click();
    await expect(dialog).toContainText('Escolha o desfecho.');
    await expect(dialog).toContainText('Escreva a justificativa.');
    await dialog.getByRole('radio', { name: 'Procedente', exact: true }).check();
    await dialog.getByLabel('Justificativa').fill('Justificativa e2e XQZ');
    await expect(dialog).toContainText('21 de 2.000 caracteres');
    await dialog.getByRole('button', { name: 'Concluir' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(field(page, 'Desfecho')).toHaveText('Procedente');
    await expect(field(page, 'Expurgo previsto em')).toBeVisible();

    await transition(page, 'Arquivar');
    await expect(field(page, 'Status')).toHaveText('Arquivada');
    await expect(actions(page).getByTestId('status-actions')).toHaveCount(0);
  });

  test('condição pendente em texto; código desconhecido com o texto genérico', async ({
    page,
    request,
  }) => {
    const mock = await signInByApi(page, request, STAFF.gestora);
    await open(page, 21);
    const forward = actions(page).getByRole('button', { name: 'Encaminhar para apuração' });
    await expect(forward).toBeDisabled();
    await expect(forward).toHaveAccessibleDescription('Defina o responsável antes.');
    await mock.setScenario({ unmet: 'unknown' });
    await page.reload();
    await expect(actions(page).getByTestId('transition-unmet')).toHaveText(
      'Defina o responsável antes. Falta cumprir uma condição antes desta mudança.',
    );
  });

  test('Analista atribuída só com as ações de tratamento', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.analistaComDenuncias);
    await open(page, 2);
    await expect(actions(page).getByTestId('status-actions').getByRole('button')).toHaveText([
      'Aguardar o denunciante',
      'Concluir',
    ]);
    await expect(actions(page).getByRole('button', { name: 'Alterar responsável' })).toHaveCount(0);
  });

  test('DPO: nenhum botão no detalhe (D20)', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.dpo);
    await open(page, 2);
    await expect(actions(page).getByRole('button')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Declarar conflito de interesse' })).toHaveCount(
      0,
    );
  });

  test('denúncia mudou: explica e mostra o estado novo; cofre indisponível mantém o diálogo com o texto', async ({
    page,
    request,
    privacyGuards,
  }) => {
    privacyGuards.trackSensitive('Texto mantido XQZ');
    const mock = await signInByApi(page, request, STAFF.gestora, { caseWrite: 'changed' });
    await open(page, 10);
    await transition(page, 'Iniciar triagem');
    await expect(page.getByTestId('announcer')).toHaveText(
      'Essa denúncia mudou enquanto você trabalhava. A tela foi atualizada.',
    );
    await expect(field(page, 'Status')).toHaveText('Em triagem');

    await mock.setScenario({ caseWrite: 'unavailable' });
    await actions(page).getByRole('button', { name: 'Marcar como inválida' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Justificativa').fill('Texto mantido XQZ');
    await dialog.getByRole('button', { name: 'Marcar como inválida' }).click();
    await expect(dialog.getByLabel('Justificativa')).toHaveValue('Texto mantido XQZ');
    await expect(dialog.getByRole('button', { name: 'Marcar como inválida' })).toBeEnabled();
  });
});

test.describe('responsável (US3)', () => {
  test('Gestora atribui, troca e retira (com confirmação); a Analista retirada perde o acesso', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora);
    await open(page, 21);
    await expect(field(page, 'Responsável')).toHaveText('Sem responsável');
    await actions(page).getByRole('button', { name: 'Alterar responsável' }).click();
    const dialog = page.getByRole('dialog', { name: 'Alterar responsável' });
    await dialog.getByRole('radio', { name: 'Beatriz Analista SIMULADA' }).check();
    await dialog.getByRole('button', { name: 'Atribuir' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(field(page, 'Responsável')).toHaveText('Beatriz Analista SIMULADA');
    await expect(page.getByTestId('announcer')).toHaveText('Responsável alterado.');
    await expect(
      actions(page).getByRole('button', { name: 'Encaminhar para apuração' }),
    ).toBeEnabled();

    await open(page, 5);
    await expect(field(page, 'Responsável')).toHaveText('Analista Ocupada SIMULADA');
    await actions(page).getByRole('button', { name: 'Remover responsável' }).click();
    const confirm = page.getByRole('alertdialog');
    await expect(confirm).toContainText('Analista Ocupada SIMULADA deixa de ser responsável.');
    await confirm.getByRole('button', { name: 'Remover' }).click();
    await expect(field(page, 'Responsável')).toHaveText('Sem responsável');

    await signInInPage(page, STAFF.analistaComDenuncias);
    await page.goto(reportUrl(5));
    await expect(page.getByTestId('report-unavailable')).toHaveText(
      'Denúncia não encontrada ou sem acesso.',
    );
  });

  test('encerrada sem controles; Analista e DPO veem o responsável sem controles', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora);
    await open(page, 6);
    await expect(field(page, 'Status')).toHaveText('Concluída');
    await expect(actions(page).getByRole('button', { name: 'Alterar responsável' })).toHaveCount(0);
    for (const account of [STAFF.analistaComDenuncias, STAFF.dpo]) {
      await signInInPage(page, account);
      await open(page, 2);
      await expect(field(page, 'Responsável')).toHaveText('Analista Ocupada SIMULADA');
      await expect(actions(page).getByRole('button', { name: 'Alterar responsável' })).toHaveCount(
        0,
      );
    }
  });
});

for (const scheme of COLOR_SCHEMES) {
  test.describe(`acessibilidade da tratativa (${scheme})`, () => {
    test.use({ colorScheme: scheme });
    test('bloco da tratativa e diálogo de conclusão com erros', async ({ page, request }) => {
      await signInByApi(page, request, STAFF.analistaComDenuncias);
      await open(page, 2);
      await expectNoBlocking(page, 'detalhe com a tratativa');
      await actions(page).getByRole('button', { name: 'Concluir', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Concluir' }).click();
      await expect(dialog).toContainText('Escolha o desfecho.');
      await expectNoBlocking(page, 'diálogo de conclusão com erros');
    });
  });
}
