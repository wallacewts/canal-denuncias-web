import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { expectNoBlocking } from '../support/a11y';
import { COLOR_SCHEMES } from '../support/contrast';
import { STAFF, useMockSession } from '../support/mock-api';
import { signInByApi } from './auth-helpers';
import { BACKOFFICE_ROUTES } from './routes';
import { walkFirstAccessScreens, walkSignedInScreens, walkSignInScreens } from './screens';

/**
 * Acessibilidade do backoffice (FR-028, WCAG 2.1 AA; AA da 2.2 como prática da feature 006), com as guardas de
 * privacidade e de CSP ativas (sem bypassCSP). As verificações do axe rodam em claro e em escuro (DSYS-06).
 * Firefox: ver docs/validacoes/acesso-equipe.md (queda de página do Firefox durante o axe, rara e fora do app).
 */
for (const scheme of COLOR_SCHEMES) {
  test.describe(`esquema ${scheme}`, () => {
    test.use({ colorScheme: scheme });

    for (const route of BACKOFFICE_ROUTES) {
      test(`backoffice ${route}: sem violação séria ou crítica`, async ({ page, request }) => {
        if (route === '/login') await useMockSession(page, request);
        else await signInByApi(page, request);
        await page.goto(route);
        await expect(page.locator('h1').first()).toBeVisible();
        await expectNoBlocking(page, route);
      });
    }

    test('entrada: login com erro e desafio (erro no campo e código de recuperação)', async ({
      page,
      request,
    }) => {
      await walkSignInScreens(page, request, (screen) => expectNoBlocking(page, screen));
    });

    test('primeiro acesso: troca de senha com erro, cadastro do autenticador e códigos', async ({
      page,
      request,
    }) => {
      await walkFirstAccessScreens(page, request, (screen) => expectNoBlocking(page, screen));
    });

    test('acesso negado e meu perfil com erro no campo', async ({ page, request }) => {
      await walkSignedInScreens(page, request, (screen) => expectNoBlocking(page, screen));
    });

    test('aviso de expiração por inatividade', async ({ page, request }) => {
      await page.clock.install();
      const mock = await signInByApi(page, request);
      await page.goto('/painel');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Painel');
      await mock.advanceClock(13 * 60_000 + 5_000);
      await page.clock.fastForward(13 * 60_000 + 5_000);
      await expect(
        page.getByRole('alert').filter({ hasText: 'Sua sessão vai terminar' }),
      ).toBeVisible();
      await expectNoBlocking(page, 'aviso de inatividade');
    });

    /** Equipe (feature 005, T035): lista, diálogos, erros e recusas abertos, sem violação séria ou crítica. */
    test('equipe: lista, cadastro com erros, senha provisória, perfis da própria linha, confirmação e recusa', async ({
      page,
      request,
      privacyGuards,
    }) => {
      await signInByApi(page, request, STAFF.admin);
      await page.goto('/usuarios');
      await expect(page.getByTestId('user-card').first()).toBeVisible();
      await expectNoBlocking(page, 'lista da equipe');

      await page.getByRole('button', { name: 'Cadastrar pessoa' }).click();
      const create = page.getByRole('dialog', { name: 'Cadastrar pessoa' });
      await expect(create.getByLabel('Nome')).toBeFocused();
      await create.getByRole('button', { name: 'Cadastrar' }).click();
      await expect(create).toContainText('Marque ao menos um perfil.');
      await expectNoBlocking(page, 'cadastro com erros');
      await create.getByLabel('Nome').fill('Pessoa A11y SIMULADA');
      await create.getByLabel('E-mail').fill('a11y.e2e.SIMULADA@canal.test');
      await create.getByRole('checkbox', { name: /Auditor/ }).check();
      await create.getByRole('button', { name: 'Cadastrar' }).click();
      const shown = page.getByTestId('temporary-password');
      await expect(shown).toBeVisible();
      privacyGuards.trackSensitive(((await shown.textContent()) ?? '').trim());
      await expectNoBlocking(page, 'senha provisória');
      await page.getByRole('button', { name: 'Fechar' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);

      const card = (email: string) => page.getByTestId('user-card').filter({ hasText: email });
      await card(STAFF.admin).getByTestId('user-actions').click();
      await page.getByRole('menuitem', { name: 'Perfis' }).click();
      await expect(page.getByRole('dialog', { name: /^Perfis de / })).toContainText(
        'Seus perfis só podem ser alterados por outro administrador.',
      );
      await expectNoBlocking(page, 'perfis da própria linha');
      await page.getByRole('button', { name: 'Fechar' }).click();

      await card(STAFF.admin).getByTestId('user-actions').click();
      await page.getByRole('menuitem', { name: 'Corrigir nome' }).click();
      await expect(page.getByRole('dialog', { name: 'Corrigir nome' })).toBeVisible();
      await expectNoBlocking(page, 'corrigir nome');
      await page.getByRole('button', { name: 'Cancelar' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);

      await card(STAFF.analistaComDenuncias).getByTestId('user-actions').click();
      await page.getByRole('menuitem', { name: 'Desativar' }).click();
      await expect(page.getByRole('alertdialog')).toBeVisible();
      await expectNoBlocking(page, 'confirmação de desativação');
      await page.getByRole('alertdialog').getByRole('button', { name: 'Desativar' }).click();
      await expect(page.getByTestId('refusal')).toContainText('3 denúncias atribuídas');
      await expectNoBlocking(page, 'recusa por denúncias atribuídas');
    });
  });
}

/** Percursos só com teclado: Tab para chegar ao campo, digitação e Enter para enviar. */
async function tabTo(page: Page, name: RegExp) {
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab');
    const label = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      // Foco fora da página (Tab passou do último elemento) cai no body, cujo texto contém tudo: não conta.
      if (!el || el === document.body) return '';
      const labelled = el.id ? document.querySelector(`label[for="${el.id}"]`)?.textContent : '';
      return `${labelled ?? ''} ${el.getAttribute('aria-label') ?? ''} ${el.textContent ?? ''}`;
    });
    if (name.test(label)) return;
  }
  throw new Error(`não chegou com Tab em ${name}`);
}

test('entrada só com teclado: e-mail, senha, código e painel', async ({ page, request }) => {
  await useMockSession(page, request);
  await page.goto('/login');
  await expect(page.locator('h1')).toHaveText('Entrar');
  await tabTo(page, /E-mail/);
  await page.keyboard.type(STAFF.pronta);
  await tabTo(page, /Senha/);
  await page.keyboard.type(STAFF.password);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/login\/codigo$/);
  // Cada etapa leva o foco ao título ao abrir: Tab antes disso perderia o foco.
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await tabTo(page, /Código de seis dígitos/);
  await page.keyboard.type(STAFF.totp);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/painel$/);
});

test('primeiro acesso só com teclado: senha, autenticador, códigos e painel', async ({
  page,
  request,
}) => {
  await useMockSession(page, request);
  await page.goto('/login');
  await expect(page.locator('h1')).toHaveText('Entrar');
  await tabTo(page, /E-mail/);
  await page.keyboard.type(STAFF.primeiroAcesso);
  await tabTo(page, /Senha/);
  await page.keyboard.type(STAFF.provisionalPassword);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/primeiro-acesso\/senha$/);
  // Cada etapa leva o foco ao título ao abrir: Tab antes disso perderia o foco.
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await tabTo(page, /Senha atual/);
  await page.keyboard.type(STAFF.provisionalPassword);
  await tabTo(page, /^\s*Nova senha/);
  await page.keyboard.type('nova-senha-bem-longa-SIMULADA');
  await tabTo(page, /Confirme a nova senha/);
  await page.keyboard.type('nova-senha-bem-longa-SIMULADA');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/primeiro-acesso\/autenticador$/);
  // Cada etapa leva o foco ao título ao abrir: Tab antes disso perderia o foco.
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await tabTo(page, /Código de seis dígitos/);
  await page.keyboard.type(STAFF.totp);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/primeiro-acesso\/codigos$/);
  // Cada etapa leva o foco ao título ao abrir: Tab antes disso perderia o foco.
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await tabTo(page, /Guardei os códigos/);
  await page.keyboard.press('Space');
  await expect(page.getByLabel('Guardei os códigos de recuperação')).toBeChecked();
  await expect(page.getByRole('button', { name: 'Continuar' })).toBeEnabled();
  await tabTo(page, /Continuar/);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/painel$/);
});

/** T037: cadastrar, copiar e fechar a senha e bloquear outra pessoa só com teclado, com o foco de volta à origem. */
test('equipe só com teclado: cadastro, senha provisória e bloqueio, com o foco voltando ao botão de origem', async ({
  page,
  request,
  privacyGuards,
}) => {
  await signInByApi(page, request, STAFF.admin);
  await page.goto('/usuarios');
  await expect(page.getByTestId('user-card').first()).toBeVisible();
  const createButton = page.getByRole('button', { name: 'Cadastrar pessoa' });

  await tabTo(page, /Cadastrar pessoa/);
  await page.keyboard.press('Enter');
  const create = page.getByRole('dialog', { name: 'Cadastrar pessoa' });
  await expect(create.getByLabel('Nome')).toBeFocused();
  await page.keyboard.type('Pessoa Teclado SIMULADA');
  await tabTo(page, /E-mail/);
  await page.keyboard.type('teclado.e2e.SIMULADA@canal.test');
  await tabTo(page, /Analista/);
  await page.keyboard.press('Space');
  await expect(create.getByRole('checkbox', { name: /Analista/ })).toBeChecked();
  await tabTo(page, /^\s*Cadastrar\s*$/);
  await page.keyboard.press('Enter');

  const passwordDialog = page.getByRole('dialog', { name: /^Senha provisória de / });
  await expect(passwordDialog.getByRole('heading')).toBeFocused();
  privacyGuards.trackSensitive(
    ((await page.getByTestId('temporary-password').textContent()) ?? '').trim(),
  );
  await tabTo(page, /^\s*Copiar\s*$/);
  await page.keyboard.press('Enter');
  await expect(passwordDialog.getByRole('status')).toHaveText(/Senha copiada\.|copie manualmente/);
  await tabTo(page, /^\s*Fechar\s*$/);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(createButton).toBeFocused();

  const trigger = page.getByRole('button', { name: 'Ações para Pessoa Sem Acesso SIMULADA' });
  await tabTo(page, /Ações para Pessoa Sem Acesso SIMULADA/);
  await page.keyboard.press('Enter');
  const block = page.getByRole('menuitem', { name: 'Bloquear' });
  for (let i = 0; i < 6 && !(await block.evaluate((el) => el === document.activeElement)); i++)
    await page.keyboard.press('ArrowDown');
  await expect(block).toBeFocused();
  await page.keyboard.press('Enter');
  const confirmDialog = page.getByRole('alertdialog');
  await expect(confirmDialog.getByRole('button', { name: 'Manter acesso' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(confirmDialog.getByRole('button', { name: 'Bloquear' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(
    page.getByTestId('user-card').filter({ hasText: STAFF.semPermissoes }),
  ).toContainText('Bloqueada');
  await expect(trigger).toBeFocused();
});

/** Configurações e sessões (feature 010, T037): telas e diálogos abertos, em claro e escuro, e só com teclado. */
for (const scheme of COLOR_SCHEMES) {
  test.describe(`administração, esquema ${scheme}`, () => {
    test.use({ colorScheme: scheme });

    test('configurações da Administradora: prazos, retenção, categorias, diálogo com erros e confirmação', async ({
      page,
      request,
    }) => {
      await signInByApi(page, request, STAFF.admin);
      await page.goto('/configuracoes');
      await expect(page.getByTestId('category-row').first()).toBeVisible();
      await page.getByRole('spinbutton', { name: 'Prazo de triagem' }).fill('0');
      await page.getByRole('spinbutton', { name: 'Prazo de triagem' }).blur();
      await expect(page.getByText('Use um valor de 1 a 720 horas.')).toBeVisible();
      await expectNoBlocking(page, 'configurações com erro no campo');

      await page.getByRole('button', { name: 'Nova categoria', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Nova categoria' });
      await expect(dialog.getByLabel('Código')).toBeFocused();
      await dialog.getByRole('button', { name: 'Criar categoria' }).click();
      await expect(dialog).toContainText('Informe o código.');
      await expectNoBlocking(page, 'nova categoria com erros');
      await dialog.getByRole('button', { name: 'Cancelar' }).click();

      await page.getByRole('button', { name: 'Desativar Vazamento de dados' }).click();
      await expect(page.getByRole('alertdialog')).toBeVisible();
      await expectNoBlocking(page, 'confirmação de desativar categoria');
    });

    test('configurações do DPO e sessões abertas com confirmação', async ({ page, request }) => {
      await signInByApi(page, request, STAFF.dpo);
      await page.goto('/configuracoes');
      await expect(page.getByTestId('retention-notice')).toBeVisible();
      await expectNoBlocking(page, 'configurações do DPO');
      await page.goto('/perfil');
      await expect(page.getByTestId('session-row').first()).toBeVisible();
      await page.getByRole('button', { name: 'Sair desta sessão' }).click();
      await expect(page.getByRole('alertdialog')).toBeVisible();
      await expectNoBlocking(page, 'confirmação de sair desta sessão');
    });
  });
}

test('categorias só com teclado: abrir o diálogo, preencher, criar e voltar o foco (feature 010)', async ({
  page,
  request,
}) => {
  await signInByApi(page, request, STAFF.admin);
  await page.goto('/configuracoes');
  const trigger = page.getByRole('button', { name: 'Nova categoria', exact: true });
  await expect(page.getByTestId('category-row').first()).toBeVisible();
  await trigger.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Nova categoria' });
  await expect(dialog.getByLabel('Código')).toBeFocused();
  await page.keyboard.type('SIMULADA_TECLADO');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Pelo teclado');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('7');
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('settings-announcer')).toHaveText('Categoria criada.');
  await expect(trigger).toBeFocused();
});
