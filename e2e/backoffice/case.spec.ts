import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { expectNoBlocking } from '../support/a11y';
import { COLOR_SCHEMES } from '../support/contrast';
import { expectNoHorizontalScroll, NARROW_VIEWPORTS } from '../support/layout';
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
    privacyGuards.trackSensitive('Pergunta e2e XQZ');
    await signInByApi(page, request, STAFF.gestora);
    await open(page, 10);
    await expect(field(page, 'Status')).toHaveText('Recebida');

    await transition(page, 'Iniciar triagem');
    await expect(field(page, 'Status')).toHaveText('Em triagem');
    await expect(page.getByTestId('announcer')).toHaveText('Status alterado para Em triagem.');
    await expect(actions(page).getByRole('heading', { name: 'Tratativa' })).toBeFocused();

    await transition(page, 'Encaminhar para apuração');
    await expect(field(page, 'Status')).toHaveText('Em apuração');

    // Feature 012: aguardar o denunciante pede uma mensagem da equipe, enviada pela aba "Mensagens".
    const wait = actions(page).getByRole('button', { name: 'Aguardar o denunciante' });
    await expect(wait).toBeDisabled();
    await expect(wait).toHaveAccessibleDescription('Envie uma mensagem ao denunciante antes.');
    await page.getByRole('tab', { name: 'Mensagens' }).click();
    await page.getByLabel('Nova mensagem').fill('Pergunta e2e XQZ');
    await page.getByRole('button', { name: 'Enviar mensagem' }).click();
    await expect(page.getByTestId('message-item').last()).toContainText('Pergunta e2e XQZ');
    await expect(wait).toBeEnabled();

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

test.describe('conflito de interesse (US4)', () => {
  test('Analista declara conflito: volta para a caixa com o aviso, sem a denúncia e sem o relato', async ({
    page,
    request,
    privacyGuards,
  }) => {
    privacyGuards.trackSensitive('Motivo pessoal XQZ');
    await signInByApi(page, request, STAFF.analistaComDenuncias);
    await page.goto('/denuncias');
    await page.getByRole('link', { name: 'DV-SIMUL-00002', exact: true }).click();
    await expect(page.locator('h1')).toHaveText('Denúncia DV-SIMUL-00002');
    await actions(page).getByRole('button', { name: 'Declarar conflito de interesse' }).click();
    const dialog = page.getByRole('dialog', { name: 'Declarar conflito de interesse?' });
    await expect(dialog).toContainText('Você perde o acesso a esta denúncia na hora.');
    await dialog.getByLabel('Motivo (opcional)').fill('Motivo pessoal XQZ');
    await dialog.getByRole('button', { name: 'Declarar conflito' }).click();
    await expect(page).toHaveURL(/\/denuncias$/);
    await expect(page.getByTestId('announcer')).toHaveText(
      'Conflito declarado. Você não tem mais acesso a essa denúncia.',
    );
    await expect(page.locator('h1')).toBeFocused();
    await expect(page.getByTestId('report-row').first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'DV-SIMUL-00002', exact: true })).toHaveCount(0);
    await expect(page.getByText('Relato SIMULADO da denúncia 2.')).toHaveCount(0);
    await page.goto(reportUrl(2));
    await expect(page.getByTestId('report-unavailable')).toHaveText(
      'Denúncia não encontrada ou sem acesso.',
    );
  });

  test('Gestora bloqueia a responsável (com aviso), vê o motivo e remove o bloqueio', async ({
    page,
    request,
    privacyGuards,
  }) => {
    privacyGuards.trackSensitive('Citada no relato XQZ');
    await signInByApi(page, request, STAFF.gestora);
    await open(page, 5);
    await page.getByRole('tab', { name: 'Conflitos de interesse' }).click();
    const panel = page.getByTestId('conflicts');
    await expect(panel).toContainText('Nenhum bloqueio ativo nesta denúncia.');
    await panel.getByRole('button', { name: 'Bloquear pessoa' }).click();
    const dialog = page.getByRole('dialog', { name: 'Bloquear pessoa' });
    await dialog.getByRole('radio', { name: 'Analista Ocupada SIMULADA · Analista' }).check();
    await expect(dialog).toContainText(
      'Analista Ocupada SIMULADA é a responsável. A atribuição será desfeita.',
    );
    await dialog.getByLabel('Motivo').fill('Citada no relato XQZ');
    await dialog.getByRole('button', { name: 'Bloquear' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(field(page, 'Responsável')).toHaveText('Sem responsável');
    await expect(page.getByTestId('announcer')).toHaveText('Bloqueio registrado.');
    const item = panel.getByTestId('block-item');
    await expect(item).toContainText('Bloqueado por Gestora SIMULADA');
    await expect(item).toContainText('Citada no relato XQZ');

    await item
      .getByRole('button', { name: 'Remover bloqueio de Analista Ocupada SIMULADA' })
      .click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remover bloqueio' }).click();
    await expect(panel).toContainText('Nenhum bloqueio ativo nesta denúncia.');
    await expect(page.getByTestId('announcer')).toHaveText('Bloqueio removido.');
  });
});

test.describe('bloqueio de toda a equipe (feature 012, US3)', () => {
  test('Gestora bloqueia o DPO pela lista de bloqueáveis; escolher a si mesma avisa a perda do acesso', async ({
    page,
    request,
    privacyGuards,
  }) => {
    privacyGuards.trackSensitive('Conflito do DPO XQZ');
    await signInByApi(page, request, STAFF.gestora);
    await open(page, 21);
    await page.getByRole('tab', { name: 'Conflitos de interesse' }).click();
    const panel = page.getByTestId('conflicts');
    await panel.getByRole('button', { name: 'Bloquear pessoa' }).click();
    const dialog = page.getByRole('dialog', { name: 'Bloquear pessoa' });
    await expect(
      dialog.getByRole('radio', { name: 'Gestora SIMULADA · Gestor de compliance' }),
    ).toBeVisible();
    await dialog.getByRole('radio', { name: /^Gestora SIMULADA/ }).check();
    await expect(dialog).toContainText('Você perde o acesso a esta denúncia na hora.');
    await dialog.getByRole('radio', { name: /· Encarregado de dados \(DPO\)$/ }).check();
    await expect(dialog).not.toContainText('Você perde o acesso');
    await dialog.getByLabel('Motivo').fill('Conflito do DPO XQZ');
    await dialog.getByRole('button', { name: 'Bloquear' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId('announcer')).toHaveText('Bloqueio registrado.');
    await expect(panel.getByTestId('block-item')).toContainText('Conflito do DPO XQZ');

    await signInInPage(page, STAFF.dpo);
    await page.goto(reportUrl(21));
    await expect(page.getByTestId('report-unavailable')).toHaveText(
      'Denúncia não encontrada ou sem acesso.',
    );
  });
});

test.describe('prioridade (US5)', () => {
  test('Gestora define e troca a prioridade; Analista e DPO sem o controle', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora);
    await open(page, 10);
    const save = actions(page).getByRole('button', { name: 'Salvar prioridade' });
    await expect(save).toBeDisabled();
    await page.locator('select#case-priority').selectOption('CRITICAL');
    await save.click();
    await expect(field(page, 'Prioridade')).toHaveText('Crítica');
    await expect(page.getByTestId('announcer')).toHaveText('Prioridade alterada.');
    await expect(save).toBeDisabled();
    for (const account of [STAFF.analistaComDenuncias, STAFF.dpo]) {
      await signInInPage(page, account);
      await open(page, 2);
      await expect(page.locator('select#case-priority')).toHaveCount(0);
    }
  });
});

test.describe('notas internas (US6)', () => {
  test('Gestora registra; DPO lê sem o campo', async ({ page, request, privacyGuards }) => {
    privacyGuards.trackSensitive('Nota e2e XQZ');
    await signInByApi(page, request, STAFF.gestora);
    await open(page, 10);
    await page.getByRole('tab', { name: 'Notas internas' }).click();
    const notes = page.getByTestId('notes');
    await expect(notes).toContainText('Notas internas não são vistas pelo denunciante.');
    await expect(notes).toContainText('Nenhuma nota registrada.');
    await notes.getByLabel('Nova nota').fill('Nota e2e XQZ');
    await notes.getByRole('button', { name: 'Registrar nota' }).click();
    await expect(notes.getByTestId('note-item')).toContainText('Nota e2e XQZ');
    await expect(notes.getByTestId('note-item')).toContainText('Gestora SIMULADA');
    await expect(notes.getByTestId('notes-announcer')).toHaveText('Nota registrada.');
    await expect(notes.getByLabel('Nova nota')).toHaveValue('');

    await signInInPage(page, STAFF.dpo);
    await open(page, 10);
    await page.getByRole('tab', { name: 'Notas internas' }).click();
    await expect(page.getByTestId('note-item')).toContainText('Nota e2e XQZ');
    await expect(page.getByLabel('Nova nota')).toHaveCount(0);
  });

  test('muitas notas: "Carregar mais" até o fim', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.gestora, { notes: 'many' });
    await open(page, 1);
    await page.getByRole('tab', { name: 'Notas internas' }).click();
    const items = page.getByTestId('note-item');
    await expect(items).toHaveCount(50);
    const more = page.getByRole('button', { name: 'Carregar mais' });
    await more.click();
    await expect(items).toHaveCount(100);
    await more.click();
    await expect(items).toHaveCount(120);
    await expect(more).toHaveCount(0);
  });

  for (const viewport of NARROW_VIEWPORTS) {
    test(`nota longa legível sem rolagem horizontal em ${viewport.name}`, async ({
      page,
      request,
    }) => {
      await signInByApi(page, request, STAFF.gestora);
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await open(page, 10);
      await page.getByRole('tab', { name: 'Notas internas' }).click();
      await page.getByLabel('Nova nota').fill('n'.repeat(5000));
      await page.getByRole('button', { name: 'Registrar nota' }).click();
      await expect(page.getByTestId('note-item')).toHaveCount(1);
      await expectNoHorizontalScroll(page);
    });
  }
});

test.describe('linha do tempo (US7)', () => {
  test('transição com justificativa, atribuição e bloqueio aparecem em ordem, sem o motivo do bloqueio', async ({
    page,
    request,
    privacyGuards,
  }) => {
    privacyGuards.trackSensitive('Justificativa da linha XQZ');
    privacyGuards.trackSensitive('Motivo da linha XQZ');
    await signInByApi(page, request, STAFF.gestora);
    await open(page, 21);
    await page.getByRole('tab', { name: 'Linha do tempo' }).click();
    const history = page.getByTestId('history');
    await expect(history.getByTestId('history-item').first()).toContainText('Status: Recebida');
    await expect(history.getByTestId('history-item').first()).toContainText('Denunciante');

    await actions(page).getByRole('button', { name: 'Alterar responsável' }).click();
    const assign = page.getByRole('dialog', { name: 'Alterar responsável' });
    await assign.getByRole('radio', { name: 'Beatriz Analista SIMULADA' }).check();
    await assign.getByRole('button', { name: 'Atribuir' }).click();
    await expect(history.getByTestId('history-item').last()).toContainText(
      'Beatriz Analista SIMULADA passou a ser responsável',
    );

    await page.getByRole('tab', { name: 'Conflitos de interesse' }).click();
    await page.getByRole('button', { name: 'Bloquear pessoa' }).click();
    const block = page.getByRole('dialog', { name: 'Bloquear pessoa' });
    await block.getByRole('radio', { name: 'Beatriz Analista SIMULADA' }).check();
    await block.getByLabel('Motivo').fill('Motivo da linha XQZ');
    await block.getByRole('button', { name: 'Bloquear' }).click();
    await expect(block).toHaveCount(0);

    await actions(page).getByRole('button', { name: 'Marcar como inválida' }).click();
    const invalid = page.getByRole('dialog');
    await invalid.getByLabel('Justificativa').fill('Justificativa da linha XQZ');
    await invalid.getByRole('button', { name: 'Marcar como inválida' }).click();
    await expect(invalid).toHaveCount(0);

    await page.getByRole('tab', { name: 'Linha do tempo' }).click();
    const items = history.getByTestId('history-item');
    await expect(items.last()).toContainText('Status: Em triagem → Inválida');
    await expect(items.last()).toContainText('Justificativa: Justificativa da linha XQZ');
    await expect(items.nth(-2)).toContainText(
      'Beatriz Analista SIMULADA foi bloqueada por conflito de interesse',
    );
    await expect(items.nth(-3)).toContainText(
      'Beatriz Analista SIMULADA deixou de ser responsável',
    );
    await expect(history).not.toContainText('Motivo da linha XQZ');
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

    test('abas, diálogos de responsável, bloqueio e conflito', async ({ page, request }) => {
      await signInByApi(page, request, STAFF.gestora);
      await open(page, 5);
      for (const tab of ['Notas internas', 'Linha do tempo', 'Conflitos de interesse']) {
        await page.getByRole('tab', { name: tab }).click();
        await expect(page.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true');
        await expect(page.getByRole('tabpanel').locator('lib-loading-state')).toHaveCount(0);
        await expectNoBlocking(page, `aba ${tab}`);
      }
      await page.getByRole('button', { name: 'Bloquear pessoa' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Bloquear' }).click();
      await expect(page.getByRole('dialog')).toContainText('Escreva o motivo.');
      await expectNoBlocking(page, 'diálogo de bloqueio com erros');
      await page.getByRole('dialog').getByRole('button', { name: 'Voltar' }).click();
      await actions(page).getByRole('button', { name: 'Alterar responsável' }).click();
      await expect(page.getByRole('dialog').getByRole('radio').first()).toBeVisible();
      await expectNoBlocking(page, 'diálogo de responsável');
      await page.getByRole('dialog').getByRole('button', { name: 'Voltar' }).click();
      await actions(page).getByRole('button', { name: 'Declarar conflito de interesse' }).click();
      await expect(page.getByRole('dialog')).toContainText('Você perde o acesso');
      await expectNoBlocking(page, 'diálogo de conflito');
    });

    for (const viewport of NARROW_VIEWPORTS) {
      test(`detalhe com as abas e o diálogo de conclusão sem rolagem horizontal em ${viewport.name}`, async ({
        page,
        request,
      }) => {
        await signInByApi(page, request, STAFF.gestora);
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await open(page, 5);
        await expectNoHorizontalScroll(page);
        for (const tab of ['Notas internas', 'Linha do tempo', 'Conflitos de interesse']) {
          await page.getByRole('tab', { name: tab }).click();
          await expectNoHorizontalScroll(page);
        }
        await actions(page).getByRole('button', { name: 'Concluir', exact: true }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await expectNoHorizontalScroll(page);
      });
    }
  });
}
