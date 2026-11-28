import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { STAFF } from '../support/mock-api';
import { reloadWhenSettled } from '../support/reload';
import { signInByApi, signInInPage } from './auth-helpers';

/** Gestão da equipe contra o simulador (feature 005). Contas e cenários em contracts/mock-users-api.md. */

test.describe('lista da equipe (US1)', () => {
  test('mostra a equipe, filtra e carrega mais sem repetir, sem levar nada para a URL', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.admin, { users: 'many' });
    await page.goto('/usuarios');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Usuários e perfis');
    const cards = page.getByTestId('user-card');
    await expect(cards).toHaveCount(50);
    await expect(cards.filter({ hasText: STAFF.admin })).toContainText('Você');

    while (await page.getByRole('button', { name: 'Carregar mais' }).isVisible()) {
      const before = await cards.count();
      await page.getByRole('button', { name: 'Carregar mais' }).click();
      await expect(cards).not.toHaveCount(before);
    }
    const emails = await cards.getByTestId('user-email').allTextContents();
    expect(emails.length).toBeGreaterThan(50);
    expect(new Set(emails).size).toBe(emails.length);
    await expect(page.getByRole('status').filter({ hasText: 'carregada' })).toBeVisible();

    await page.getByLabel('Status').selectOption('BLOCKED');
    await expect(cards).toHaveCount(1);
    await expect(cards).toContainText(STAFF.bloqueada);
    await expect(cards).toContainText('Bloqueada');
    await page.getByLabel('Perfil').selectOption('ADMIN');
    await expect(page.getByText('Ninguém com esses filtros.')).toBeVisible();
    await page.getByRole('button', { name: 'Limpar filtros' }).first().click();
    await expect(cards).toHaveCount(50);
    await expect(page).toHaveURL(/\/usuarios$/);
  });

  test('sem a permissão de gerir a equipe: sem o item no menu e acesso negado pelo endereço', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.semPermissoes);
    await page.goto('/painel');
    await expect(
      page
        .getByRole('navigation', { name: 'Menu' })
        .getByRole('link', { name: 'Usuários e perfis' }),
    ).toHaveCount(0);
    await page.goto('/usuarios');
    await expect(page).toHaveURL(/\/acesso-negado$/);
  });
});

test.describe('cadastro (US2)', () => {
  async function openCreate(page: Page, name: string, email: string) {
    await page.getByRole('button', { name: 'Cadastrar pessoa' }).click();
    const dialog = page.getByRole('dialog', { name: 'Cadastrar pessoa' });
    // Diálogo aberto por inteiro: o foco vai ao primeiro campo no fim da animação de entrada.
    await expect(dialog.getByLabel('Nome')).toBeFocused();
    await dialog.getByLabel('Nome').fill(name);
    await dialog.getByLabel('E-mail').fill(email);
    await dialog.getByRole('checkbox', { name: /Analista/ }).check();
    await dialog.getByRole('button', { name: 'Cadastrar' }).click();
    return dialog;
  }

  test('a senha provisória aparece uma vez, some ao fechar e não volta; e-mail repetido fica no campo', async ({
    page,
    request,
    privacyGuards,
  }) => {
    await signInByApi(page, request, STAFF.admin);
    await page.goto('/usuarios');
    await openCreate(page, 'Nova SIMULADA', 'nova.e2e.SIMULADA@canal.test');
    const shown = page.getByTestId('temporary-password');
    await expect(shown).toBeVisible();
    const password = ((await shown.textContent()) ?? '').trim();
    expect(password).toMatch(/^SIMULADA-.{11}$/);
    privacyGuards.trackSensitive(password);
    await expect(page.getByRole('dialog')).toContainText('canal seguro');

    await page.getByRole('button', { name: 'Fechar' }).click();
    await expect(page.getByText(password)).toHaveCount(0);
    const card = page.getByTestId('user-card').filter({ hasText: 'nova.e2e.SIMULADA@canal.test' });
    await expect(card).toContainText('Aguardando o primeiro acesso');
    await expect(page.getByRole('status').filter({ hasText: 'Pessoa cadastrada.' })).toBeVisible();

    await reloadWhenSettled(page);
    await expect(page.getByTestId('user-card').first()).toBeVisible();
    await expect(page.getByText(password)).toHaveCount(0);

    const again = await openCreate(page, 'Outra', 'NOVA.E2E.simulada@canal.test');
    await expect(again).toContainText('Já existe uma pessoa da equipe com este e-mail.');
    await expect(again.getByLabel('Nome')).toHaveValue('Outra');
  });

  test('encerramento da sessão com a senha aberta (saída em outra aba): a senha some e não volta', async ({
    page,
    request,
    context,
    privacyGuards,
  }) => {
    const mock = await signInByApi(page, request, STAFF.admin);
    await page.goto('/usuarios');
    await openCreate(page, 'Outra Nova SIMULADA', 'outra.e2e.SIMULADA@canal.test');
    const password = ((await page.getByTestId('temporary-password').textContent()) ?? '').trim();
    privacyGuards.trackSensitive(password);

    const other = await context.newPage();
    await other.setExtraHTTPHeaders({ 'x-mock-session': mock.session });
    await other.goto('/painel');
    await other.locator('mat-toolbar').getByRole('button', { name: 'Sair' }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText(password)).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.goBack();
    await expect(page.getByText(password)).toHaveCount(0);
    await other.close();
  });
});

test.describe('nome e status (US3)', () => {
  const card = (page: Page, email: string) =>
    page.getByTestId('user-card').filter({ hasText: email });
  async function act(page: Page, email: string, action: string) {
    await card(page, email).getByTestId('user-actions').click();
    await page.getByRole('menuitem', { name: action }).click();
  }

  test('bloquear encerra as sessões da pessoa na hora; reativar devolve o acesso; a própria linha não muda status', async ({
    page,
    request,
    browser,
  }) => {
    const mock = await signInByApi(page, request, STAFF.admin);
    const otherContext = await browser.newContext({
      baseURL: 'http://backoffice:8080',
      extraHTTPHeaders: { 'x-mock-session': mock.session },
    });
    const victim = await otherContext.newPage();
    await signInInPage(victim, STAFF.semPermissoes);
    await victim.goto('/perfil');
    await expect(victim.getByRole('heading', { level: 1 })).toHaveText('Meu perfil');
    expect(await mock.userSessions(STAFF.semPermissoes)).toBe(1);

    await page.goto('/usuarios');
    await act(page, STAFF.semPermissoes, 'Bloquear');
    const confirmDialog = page.getByRole('alertdialog');
    await expect(confirmDialog).toContainText('sessões abertas dela são encerradas agora');
    await confirmDialog.getByRole('button', { name: 'Bloquear' }).click();
    await expect(card(page, STAFF.semPermissoes)).toContainText('Bloqueada');
    await expect(page.getByTestId('announcer')).toContainText('foi bloqueada.');
    expect(await mock.userSessions(STAFF.semPermissoes)).toBe(0);
    await victim.goto('/perfil');
    await expect(victim).toHaveURL(/\/login$/);

    await act(page, STAFF.semPermissoes, 'Reativar');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Reativar' }).click();
    await expect(card(page, STAFF.semPermissoes)).toContainText('Ativa');

    await card(page, STAFF.admin).getByTestId('user-actions').click();
    await expect(page.getByRole('menuitem', { name: 'Corrigir nome' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: /Bloquear|Desativar|Reativar/ })).toHaveCount(
      0,
    );
    await page.keyboard.press('Escape');
    await otherContext.close();
  });

  test('desativar quem tem denúncias atribuídas é recusado com a quantidade; bloquear continua permitido', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.admin);
    await page.goto('/usuarios');
    await act(page, STAFF.analistaComDenuncias, 'Desativar');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Desativar' }).click();
    await expect(page.getByTestId('refusal')).toHaveText(
      'Essa pessoa tem 3 denúncias atribuídas. Peça ao gestor de compliance para reatribuí-las antes de desativar.',
    );
    await expect(card(page, STAFF.analistaComDenuncias)).toContainText('Ativa');
    await act(page, STAFF.analistaComDenuncias, 'Bloquear');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Bloquear' }).click();
    await expect(card(page, STAFF.analistaComDenuncias)).toContainText('Bloqueada');
  });

  test('a última administradora ativa não pode ser bloqueada (cenário only-admin)', async ({
    page,
    request,
  }) => {
    // `pronta` gere a equipe sem ser Administradora (só no simulador): é quem consegue mirar a última.
    await signInByApi(page, request, STAFF.pronta, { users: 'only-admin' });
    await page.goto('/usuarios');
    await act(page, STAFF.admin, 'Bloquear');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Bloquear' }).click();
    await expect(page.getByTestId('refusal')).toHaveText(
      'O sistema precisa ter ao menos um administrador ativo. Cadastre ou reative outro administrador antes.',
    );
    await expect(card(page, STAFF.admin)).toContainText('Ativa');
  });

  test('corrigir o nome, inclusive o próprio (refletido em "Meu perfil")', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.admin);
    await page.goto('/usuarios');
    await act(page, STAFF.semPermissoes, 'Corrigir nome');
    const dialog = page.getByRole('dialog', { name: 'Corrigir nome' });
    await expect(dialog).toContainText(STAFF.semPermissoes);
    await dialog.getByLabel('Nome').fill('Nome Corrigido SIMULADA');
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(card(page, STAFF.semPermissoes)).toContainText('Nome Corrigido SIMULADA');
    await expect(page.getByTestId('announcer')).toHaveText('Nome atualizado.');

    await act(page, STAFF.admin, 'Corrigir nome');
    await page
      .getByRole('dialog', { name: 'Corrigir nome' })
      .getByLabel('Nome')
      .fill('Admin Renomeada SIMULADA');
    await page
      .getByRole('dialog', { name: 'Corrigir nome' })
      .getByRole('button', { name: 'Salvar' })
      .click();
    await expect(card(page, STAFF.admin)).toContainText('Admin Renomeada SIMULADA');
    await page
      .getByRole('navigation', { name: 'Menu' })
      .getByRole('link', { name: 'Meu perfil' })
      .click();
    await expect(page.getByTestId('profile-data')).toContainText('Admin Renomeada SIMULADA');
  });
});

test.describe('perfis (US4)', () => {
  const card = (page: Page, email: string) =>
    page.getByTestId('user-card').filter({ hasText: email });
  async function openRoles(page: Page, email: string) {
    await card(page, email).getByTestId('user-actions').click();
    await page.getByRole('menuitem', { name: 'Perfis' }).click();
    return page.getByRole('dialog', { name: /^Perfis de / });
  }

  test('muda os perfis de outra pessoa, um administrador acumula perfis que leem denúncias, e a própria linha é só leitura', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.admin);
    await page.goto('/usuarios');

    let dialog = await openRoles(page, STAFF.semPermissoes);
    await expect(dialog).toContainText('Vê a trilha de auditoria e os indicadores.');
    await expect(dialog.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    await dialog.getByRole('checkbox', { name: /Gestor de compliance/ }).check();
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(card(page, STAFF.semPermissoes)).toContainText('Gestor de compliance, Auditor');
    await expect(page.getByTestId('announcer')).toHaveText('Perfis atualizados.');

    dialog = await openRoles(page, STAFF.admin2);
    await dialog.getByRole('checkbox', { name: /Encarregado de dados/ }).check();
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(card(page, STAFF.admin2)).toContainText(
      'Administrador, Encarregado de dados (DPO)',
    );

    dialog = await openRoles(page, STAFF.admin);
    await expect(dialog).toContainText(
      'Seus perfis só podem ser alterados por outro administrador.',
    );
    for (const box of await dialog.getByRole('checkbox').all()) await expect(box).toBeDisabled();
    await expect(dialog.getByRole('button', { name: 'Salvar' })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Fechar' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(card(page, STAFF.admin)).toContainText('Administrador');
  });

  test('tirar Analista de quem tem denúncias atribuídas é recusado com a quantidade', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.admin);
    await page.goto('/usuarios');
    const dialog = await openRoles(page, STAFF.analistaComDenuncias);
    await dialog.getByRole('checkbox', { name: /Auditor/ }).check();
    await dialog.getByRole('checkbox', { name: /Analista/ }).uncheck();
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'Essa pessoa tem 3 denúncias atribuídas. Peça ao gestor de compliance para reatribuí-las antes de tirar o perfil de Analista.',
    );
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    await expect(card(page, STAFF.analistaComDenuncias)).toContainText('Analista');
    await expect(card(page, STAFF.analistaComDenuncias)).not.toContainText('Auditor');
  });

  test('tirar o perfil de Administrador da última administradora ativa é recusado (cenário only-admin)', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.pronta, { users: 'only-admin' });
    await page.goto('/usuarios');
    const dialog = await openRoles(page, STAFF.admin);
    await dialog.getByRole('checkbox', { name: /Auditor/ }).check();
    await dialog.getByRole('checkbox', { name: /Administrador/ }).uncheck();
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'O sistema precisa ter ao menos um administrador ativo. Cadastre ou reative outro administrador antes.',
    );
  });
});

test.describe('segundo fator (US5)', () => {
  const card = (page: Page, email: string) =>
    page.getByTestId('user-card').filter({ hasText: email });

  test('redefinir o segundo fator de outra pessoa: confirmação, "Sem segundo fator" e sessões encerradas; a própria linha não tem a ação', async ({
    page,
    request,
    browser,
  }) => {
    const mock = await signInByApi(page, request, STAFF.admin);
    const otherContext = await browser.newContext({
      baseURL: 'http://backoffice:8080',
      extraHTTPHeaders: { 'x-mock-session': mock.session },
    });
    const victim = await otherContext.newPage();
    await signInInPage(victim, STAFF.semPermissoes);
    await victim.goto('/perfil');
    await expect(victim.getByRole('heading', { level: 1 })).toHaveText('Meu perfil');
    expect(await mock.userSessions(STAFF.semPermissoes)).toBe(1);

    await page.goto('/usuarios');
    await expect(card(page, STAFF.semPermissoes)).toContainText('Segundo fator cadastrado');
    await card(page, STAFF.semPermissoes).getByTestId('user-actions').click();
    await page.getByRole('menuitem', { name: 'Redefinir segundo fator' }).click();
    const confirmDialog = page.getByRole('alertdialog');
    await expect(confirmDialog).toContainText('vai cadastrar o autenticador de novo');
    await expect(confirmDialog).toContainText('códigos de recuperação atuais deixam de valer');
    await confirmDialog.getByRole('button', { name: 'Manter o atual' }).click();
    await expect(card(page, STAFF.semPermissoes)).toContainText('Segundo fator cadastrado');
    expect(await mock.userSessions(STAFF.semPermissoes)).toBe(1);

    await card(page, STAFF.semPermissoes).getByTestId('user-actions').click();
    await page.getByRole('menuitem', { name: 'Redefinir segundo fator' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Redefinir' }).click();
    await expect(card(page, STAFF.semPermissoes)).toContainText('Sem segundo fator');
    await expect(page.getByTestId('announcer')).toContainText('Segundo fator de');
    expect(await mock.userSessions(STAFF.semPermissoes)).toBe(0);
    await victim.goto('/perfil');
    await expect(victim).toHaveURL(/\/login$/);

    await card(page, STAFF.semPermissoes).getByTestId('user-actions').click();
    await expect(page.getByRole('menuitem', { name: 'Redefinir segundo fator' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await card(page, STAFF.admin).getByTestId('user-actions').click();
    await expect(page.getByRole('menuitem', { name: 'Corrigir nome' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Redefinir segundo fator' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await otherContext.close();
  });
});
