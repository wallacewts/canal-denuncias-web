import { randomBytes } from 'node:crypto';
import type { Browser, Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { reloadWhenSettled } from '../support/reload';
import { freshTotp } from '../support/totp';

/**
 * Gestão da equipe contra a API real (T033 da feature 005, research R8). Uma única entrada da conta de teste
 * (Administradora com o autenticador cadastrado, só por variável de ambiente) e um único teste em série, porque o mesmo
 * código do autenticador não vale duas vezes. A pessoa criada leva um marcador por execução no e-mail e fica desativada
 * no fim, também em caso de falha (ninguém é apagado). Senha provisória, senha nova e segredo do autenticador ficam só
 * na memória do teste e são marcados como sensíveis.
 * `LAST_ACTIVE_ADMIN` e `USER_HAS_ASSIGNED_REPORTS` ficam no simulador: dependem de estado que o teste não monta aqui.
 *
 * Caixa e detalhe de denúncias (feature 007, research R11): a pessoa criada é Gestora de compliance e, depois do
 * primeiro acesso, abre a caixa e o detalhe de uma denúncia enviada pela rota pública do portal no mesmo teste. Equipe e
 * caixa dividem a única entrada da Administradora (limite de entradas por conta da API; contagem em
 * docs/validacoes/caixa-detalhe.md).
 */

const BASE = 'https://backoffice-tls:8443';
/** Portal com o proxy /api apontando para a API real (docker-compose.e2e-api.yml). */
const PORTAL_API = 'http://portal:8080/api/public/v1';
const email = process.env['E2E_API_EMAIL'] ?? '';
const password = process.env['E2E_API_PASSWORD'] ?? '';
const totpSecret = process.env['E2E_API_TOTP_SECRET'] ?? '';

async function signIn(page: Page, userEmail: string, userPassword: string) {
  await page.goto('/login');
  await expect(page.locator('h1')).toHaveText('Entrar');
  await page.getByLabel('E-mail').fill(userEmail);
  await page.getByLabel('Senha').fill(userPassword);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

async function verify(page: Page, secret: string) {
  await expect(page).toHaveURL(/\/login\/codigo$/);
  await page.getByLabel('Código de seis dígitos').fill(await freshTotp(secret));
  await page.getByRole('button', { name: 'Verificar' }).click();
  // Espera a verificação terminar: navegar antes cancela a chamada e a sessão fica pendente.
  await expect(page).not.toHaveURL(/\/login\/codigo$/);
}

/** Cartão da pessoa, carregando mais páginas se for preciso (a lista vem na ordem de criação). */
async function findCard(page: Page, personEmail: string) {
  const card = page.getByTestId('user-card').filter({ hasText: personEmail });
  await expect(page.getByTestId('user-card').first()).toBeVisible();
  const more = page.getByRole('button', { name: 'Carregar mais' });
  while ((await card.count()) === 0 && (await more.isVisible())) {
    const before = await page.getByTestId('user-card').count();
    await more.click();
    await expect(page.getByTestId('user-card')).not.toHaveCount(before);
  }
  await expect(card).toHaveCount(1);
  return card;
}

async function act(page: Page, personEmail: string, action: string) {
  await (await findCard(page, personEmail)).getByTestId('user-actions').click();
  await page.getByRole('menuitem', { name: action }).click();
}

async function confirm(page: Page, label: string) {
  await page.getByRole('alertdialog').getByRole('button', { name: label, exact: true }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
}

async function secondContext(browser: Browser) {
  const context = await browser.newContext({ baseURL: BASE, ignoreHTTPSErrors: true });
  return { context, page: await context.newPage() };
}

test.describe('equipe com usuário de teste', () => {
  test.skip(
    !email || !password || !totpSecret,
    'sem conta de teste com autenticador (E2E_API_EMAIL, E2E_API_PASSWORD e E2E_API_TOTP_SECRET)',
  );

  test('lista, cadastro com a senha uma vez, nome, perfis, caixa e detalhe de denúncias, bloqueio com a sessão da pessoa recusada, reativação, redefinição do segundo fator e desativação', async ({
    page,
    browser,
    request,
    privacyGuards,
  }) => {
    test.setTimeout(300_000);
    privacyGuards.trackSensitive(password);
    const stamp = `${Date.now()}`;
    const personEmail = `e2e-equipe-${stamp}@exemplo.test`;
    const personName = `Pessoa E2E ${stamp}`;
    let personId = '';
    let disabled = false;
    const victim = await secondContext(browser);

    try {
      await test.step('entrada da administradora e lista com filtros', async () => {
        await signIn(page, email, password);
        await verify(page, totpSecret);
        await expect(page).toHaveURL(/\/painel$/);
        await page.goto('/usuarios');
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Usuários e perfis');
        await page.getByLabel('Status').selectOption('ACTIVE');
        await page.getByLabel('Perfil').selectOption('ADMIN');
        await expect(await findCard(page, email)).toContainText('Você');
        await expect(page.getByTestId('user-card').filter({ hasText: 'Desativada' })).toHaveCount(
          0,
        );
        await page.getByLabel('Perfil').selectOption('COMPLIANCE_MANAGER');
      });

      let temporary = '';
      await test.step('cadastro: a senha provisória aparece uma vez e some ao fechar', async () => {
        const created = page.waitForResponse(
          (r) => r.url().endsWith('/api/admin/v1/users') && r.request().method() === 'POST',
        );
        await page.getByRole('button', { name: 'Cadastrar pessoa' }).click();
        const dialog = page.getByRole('dialog', { name: 'Cadastrar pessoa' });
        // Diálogo aberto por inteiro: o foco vai ao primeiro campo no fim da animação de entrada.
        await expect(dialog.getByLabel('Nome')).toBeFocused();
        await dialog.getByLabel('Nome').fill(personName);
        await dialog.getByLabel('E-mail').fill(personEmail);
        await dialog.getByRole('checkbox', { name: /Gestor de compliance/ }).check();
        await dialog.getByRole('button', { name: 'Cadastrar' }).click();
        const response = await created;
        expect(response.status()).toBe(201);
        personId = ((await response.json()) as { user: { id: string } }).user.id;
        const shown = page.getByTestId('temporary-password');
        await expect(shown).toBeVisible();
        temporary = ((await shown.textContent()) ?? '').trim();
        expect(temporary.length).toBeGreaterThanOrEqual(12);
        privacyGuards.trackSensitive(temporary);
        await page.getByRole('button', { name: 'Fechar' }).click();
        await expect(page.getByText(temporary)).toHaveCount(0);
        const card = await findCard(page, personEmail);
        await expect(card).toContainText('Aguardando o primeiro acesso');
        await expect(card).toContainText('Sem segundo fator');
        await reloadWhenSettled(page);
        await expect(page.getByTestId('user-card').first()).toBeVisible();
        await expect(page.getByText(temporary)).toHaveCount(0);
      });

      await test.step('nome e perfis', async () => {
        await act(page, personEmail, 'Corrigir nome');
        const nameDialog = page.getByRole('dialog', { name: 'Corrigir nome' });
        await nameDialog.getByLabel('Nome').fill(`${personName} Renomeada`);
        await nameDialog.getByRole('button', { name: 'Salvar' }).click();
        await expect(await findCard(page, personEmail)).toContainText(`${personName} Renomeada`);

        await act(page, personEmail, 'Perfis');
        const roles = page.getByRole('dialog', { name: /^Perfis de / });
        await roles.getByRole('checkbox', { name: /Auditor/ }).check();
        await roles.getByRole('button', { name: 'Salvar' }).click();
        await expect(roles).toHaveCount(0);
        await expect(await findCard(page, personEmail)).toContainText(
          'Gestor de compliance, Auditor',
        );
        await expect(page.getByTestId('announcer')).toHaveText('Perfis atualizados.');
      });

      const newPassword = `E2e-${randomBytes(12).toString('base64url')}-nova`;
      privacyGuards.trackSensitive(newPassword);
      let secret = '';
      await test.step('primeiro acesso da pessoa num segundo contexto: troca de senha e autenticador', async () => {
        await signIn(victim.page, personEmail, temporary);
        await expect(victim.page).toHaveURL(/\/primeiro-acesso\/senha$/);
        await victim.page.getByLabel('Senha atual').fill(temporary);
        await victim.page.getByLabel('Nova senha', { exact: true }).fill(newPassword);
        await victim.page.getByLabel('Confirme a nova senha').fill(newPassword);
        await victim.page.getByRole('button', { name: 'Trocar senha' }).click();
        await expect(victim.page).toHaveURL(/\/primeiro-acesso\/autenticador$/);
        secret = ((await victim.page.getByTestId('secret').textContent()) ?? '').replace(/\s/g, '');
        privacyGuards.trackSensitive(secret);
        await victim.page.getByLabel('Código de seis dígitos').fill(await freshTotp(secret));
        await victim.page.getByRole('button', { name: 'Ativar' }).click();
        await expect(victim.page).toHaveURL(/\/primeiro-acesso\/codigos$/);
        await victim.page.getByLabel('Guardei os códigos de recuperação').check();
        await victim.page.getByRole('button', { name: 'Continuar' }).click();
        await victim.page.goto('/perfil');
        await expect(victim.page.getByTestId('profile-data')).toContainText(personEmail);
      });

      await test.step('caixa e detalhe pela Gestora: denúncia enviada pelo portal, filtrada e aberta', async () => {
        const categories = await request.get(`${PORTAL_API}/categories`);
        expect(categories.status()).toBe(200);
        const [category] = (await categories.json()) as { code: string }[];
        const description = `Relato fictício do e2e da caixa ${stamp}. `.padEnd(120, 'x');
        privacyGuards.trackSensitive(`caixa ${stamp}`);
        const sent = await request.post(`${PORTAL_API}/reports`, {
          data: { reporterType: 'EMPLOYEE', categoryCode: category.code, description },
        });
        expect(sent.status()).toBe(201);
        const { protocol } = (await sent.json()) as { protocol: string };
        privacyGuards.trackSensitive(protocol);

        const inbox = victim.page;
        await inbox.goto('/denuncias');
        await expect(inbox.getByRole('heading', { level: 1 })).toHaveText('Caixa de denúncias');
        await inbox.getByLabel('Status').selectOption('RECEIVED');
        await expect(inbox).toHaveURL(/\/denuncias\?status=RECEIVED$/);
        const link = inbox.getByRole('link', { name: protocol, exact: true });
        const more = inbox.getByRole('button', { name: 'Carregar mais' });
        await expect(inbox.getByTestId('report-row').first()).toBeVisible();
        while ((await link.count()) === 0 && (await more.isVisible())) {
          const before = await inbox.getByTestId('report-row').count();
          await more.click();
          await expect(inbox.getByTestId('report-row')).not.toHaveCount(before);
        }
        await link.click();
        await expect(inbox.getByRole('heading', { level: 1 })).toHaveText(`Denúncia ${protocol}`);
        await expect(inbox.getByTestId('report-content')).toContainText(
          `Relato fictício do e2e da caixa ${stamp}.`,
        );
        expect(await inbox.title()).not.toContain(protocol);
        await inbox.getByRole('link', { name: 'Voltar para a caixa' }).click();
        await expect(inbox).toHaveURL(/\/denuncias\?status=RECEIVED$/);
        await expect(inbox.getByText(`caixa ${stamp}`)).toHaveCount(0);
      });

      await test.step('bloqueio: a sessão da pessoa é recusada na ação seguinte; reativação', async () => {
        await reloadWhenSettled(page);
        const card = await findCard(page, personEmail);
        await expect(card).toContainText('Segundo fator cadastrado');
        await expect(card).not.toContainText('Aguardando o primeiro acesso');
        await act(page, personEmail, 'Bloquear');
        await confirm(page, 'Bloquear');
        await expect(card).toContainText('Bloqueada');
        await victim.page.goto('/perfil');
        await expect(victim.page).toHaveURL(/\/login$/);

        await act(page, personEmail, 'Reativar');
        await confirm(page, 'Reativar');
        await expect(card).toContainText('Ativa');
        await signIn(victim.page, personEmail, newPassword);
        await verify(victim.page, secret);
        await victim.page.goto('/perfil');
        await expect(victim.page.getByTestId('profile-data')).toContainText(personEmail);
      });

      await test.step('redefinição do segundo fator: sessão encerrada e cadastro do autenticador pedido de novo', async () => {
        await act(page, personEmail, 'Redefinir segundo fator');
        await confirm(page, 'Redefinir');
        const card = await findCard(page, personEmail);
        await expect(card).toContainText('Sem segundo fator');
        await expect(page.getByTestId('announcer')).toContainText('Segundo fator de');
        await victim.page.goto('/perfil');
        await expect(victim.page).toHaveURL(/\/login$/);
        await signIn(victim.page, personEmail, newPassword);
        await expect(victim.page).toHaveURL(/\/primeiro-acesso\/autenticador$/);
      });

      await test.step('desativação: a própria linha não tem ações de status', async () => {
        await act(page, personEmail, 'Desativar');
        await confirm(page, 'Desativar');
        await expect(await findCard(page, personEmail)).toContainText('Desativada');
        disabled = true;
        await page.getByLabel('Status').selectOption('ACTIVE');
        await page.getByLabel('Perfil').selectOption('ADMIN');
        await (await findCard(page, email)).getByTestId('user-actions').click();
        await expect(page.getByRole('menuitem', { name: 'Corrigir nome' })).toBeVisible();
        await expect(
          page.getByRole('menuitem', { name: /Bloquear|Desativar|Reativar|segundo fator/ }),
        ).toHaveCount(0);
        await page.keyboard.press('Escape');
      });
    } finally {
      await victim.context.close();
      if (personId && !disabled) {
        // Falha no meio: a pessoa criada não pode ficar ativa (ninguém é apagado).
        await page.evaluate(async (id) => {
          await fetch(`/api/admin/v1/users/${id}/status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'DISABLED' }),
          });
        }, personId);
      }
    }
  });
});
