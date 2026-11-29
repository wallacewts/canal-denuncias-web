import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { STAFF } from '../support/mock-api';
import { expectNoHorizontalScroll } from '../support/layout';
import { signInByApi } from './auth-helpers';

/**
 * Caixa e detalhe de denúncias contra o simulador (feature 007; contracts/mock-reports-api.md). As guardas de
 * privacidade estão ativas: protocolo e relato nunca na URL, no título, no armazenamento ou no console.
 */

const rows = (page: Page) => page.getByTestId('report-row');

/** Carrega a caixa inteira com "Carregar mais" e devolve os protocolos na ordem da tela. */
async function loadAll(page: Page): Promise<string[]> {
  await expect(rows(page).first()).toBeVisible();
  const more = page.getByRole('button', { name: 'Carregar mais' });
  while (await more.isVisible()) {
    const before = await rows(page).count();
    await more.click();
    await expect(rows(page)).not.toHaveCount(before);
  }
  return rows(page).locator('a').allTextContents();
}

test.describe('caixa de denúncias (US1)', () => {
  test.beforeEach(({ privacyGuards }) => {
    privacyGuards.trackSensitive('DV-SIMUL-00001');
    privacyGuards.trackSensitive('Relato máximo SIMULADO');
  });

  test('Gestora: tabela na ordem do simulador, vencidas e suspensas em texto, "Carregar mais" sem repetição', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora);
    await page.goto('/denuncias');
    await expect(page.locator('h1')).toHaveText('Caixa de denúncias');
    const table = page.getByRole('region', { name: 'Tabela de denúncias' });
    await expect(table.getByRole('columnheader')).toHaveText([
      'Protocolo',
      'Categoria',
      'Tipo de denunciante',
      'Status',
      'Prioridade',
      'Responsável',
      'Recebida em',
      'Prazo',
    ]);
    await expect(rows(page).first().getByTestId('report-due')).toContainText('Vencida');
    const protocols = await loadAll(page);
    expect(protocols.length).toBe(60);
    expect(new Set(protocols).size).toBe(60);
    await expect(
      rows(page).filter({ hasText: 'Suspenso (aguardando o denunciante)' }).first(),
    ).toBeVisible();
    await expect(page.getByTestId('announcer')).toContainText('denúncias carregadas');
    await expect(rows(page).filter({ hasText: 'Categoria desativada SIMULADA' })).toHaveCount(1);
  });

  test('Analista vê só as três atribuídas a ela', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.analistaComDenuncias);
    await page.goto('/denuncias');
    await expect(rows(page)).toHaveCount(3);
    await expect(page.getByRole('button', { name: 'Carregar mais' })).toHaveCount(0);
  });

  test('Administradora: sem item no menu e acesso negado no endereço', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.admin);
    await page.goto('/painel');
    await expect(page.getByRole('navigation', { name: 'Menu' })).not.toContainText(
      'Caixa de denúncias',
    );
    await page.goto('/denuncias');
    await expect(page).toHaveURL(/\/acesso-negado$/);
  });

  test('caixa vazia e erro com "Tentar de novo"', async ({ page, request }) => {
    const mock = await signInByApi(page, request, STAFF.gestora, { reports: 'empty' });
    await page.goto('/denuncias');
    await expect(page.getByText('Nenhuma denúncia por aqui.')).toBeVisible();
    await mock.setScenario({ reports: 'error' });
    await page.reload();
    await expect(page.getByText('Não foi possível carregar as denúncias.')).toBeVisible();
    await mock.setScenario({ reports: 'default' });
    await page.getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(rows(page).first()).toBeVisible();
  });

  test('320 px: só a tabela rola na horizontal, nunca a página', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.gestora);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/denuncias');
    await expect(rows(page).first()).toBeVisible();
    await expectNoHorizontalScroll(page);
    const region = page.getByRole('region', { name: 'Tabela de denúncias' });
    expect(await region.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  });
});

test.describe('filtros da caixa (US2)', () => {
  test('combinados, na URL, mantidos ao recarregar, desfeitos pelo voltar e limpáveis', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora);
    await page.goto('/denuncias');
    await expect(rows(page).first()).toBeVisible();

    await page.getByLabel('Status').selectOption('RECEIVED');
    await expect(page).toHaveURL(/\/denuncias\?status=RECEIVED$/);
    await page.getByLabel('Prioridade').selectOption('HIGH');
    await expect(page).toHaveURL(/status=RECEIVED&priority=HIGH$/);
    await expect(rows(page).first()).toBeVisible();
    for (const row of await rows(page).all()) {
      await expect(row).toContainText('Recebida');
      await expect(row).toContainText('Alta');
    }

    await page.reload();
    await expect(page.getByLabel('Status')).toHaveValue('RECEIVED');
    await expect(page.getByLabel('Prioridade')).toHaveValue('HIGH');

    await page.goBack();
    await expect(page).toHaveURL(/\/denuncias\?status=RECEIVED$/);
    await expect(page.getByLabel('Prioridade')).toHaveValue('');

    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await expect(page).toHaveURL(/\/denuncias$/);
    await page.getByRole('checkbox', { name: 'Atribuídas a mim' }).check();
    await expect(page).toHaveURL(/assignedTo=me$/);
    await expect(rows(page)).toHaveCount(2);
    await page.getByRole('checkbox', { name: 'Atribuídas a mim' }).uncheck();
    await page.getByRole('checkbox', { name: 'Vencidas' }).check();
    await expect(page).toHaveURL(/overdue=true$/);
    await expect(rows(page).first()).toBeVisible();
    for (const row of await rows(page).all())
      await expect(row.getByTestId('report-due')).toContainText('Vencida');
  });

  test('categoria (feature 012): desativada marcada, na URL, mantida na volta do detalhe e limpável', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora);
    await page.goto('/denuncias');
    const category = page.getByLabel('Categoria');
    await expect(category).toBeEnabled();
    await expect(category.locator('option')).toHaveText([
      'Todas',
      'Vazamento de dados',
      'Prática inadequada de segurança',
      'Atividade suspeita',
      'Categoria desativada SIMULADA (desativada)',
    ]);
    await category.selectOption({ label: 'Categoria desativada SIMULADA (desativada)' });
    await expect(page).toHaveURL(/\/denuncias\?categoryId=0193a7b0-0000-7000-8000-000000000904$/);
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText('Categoria desativada SIMULADA');

    await category.selectOption({ label: 'Vazamento de dados' });
    await page.getByLabel('Status').selectOption('UNDER_INVESTIGATION');
    await expect(rows(page).first()).toBeVisible();
    for (const row of await rows(page).all()) {
      await expect(row).toContainText('Vazamento de dados');
      await expect(row).toContainText('Em apuração');
    }
    const url = page.url();
    await rows(page).first().locator('a').click();
    await page.getByRole('link', { name: 'Voltar para a caixa' }).click();
    await expect(page).toHaveURL(url);
    await expect(category.locator('option:checked')).toHaveText('Vazamento de dados');

    await page.goto('/denuncias?categoryId=0193a7b0-0000-7000-8000-000000000999');
    await expect(category.locator('option:checked')).toHaveText('Categoria não encontrada');
    await expect(page.getByText('Nenhuma denúncia com esses filtros.')).toBeVisible();
    await page.getByRole('button', { name: 'Limpar filtros' }).first().click();
    await expect(page).toHaveURL(/\/denuncias$/);
  });

  test('categorias indisponíveis: filtro desligado com aviso, a caixa continua', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora, { reportCategories: 'error' });
    await page.goto('/denuncias');
    await expect(rows(page).first()).toBeVisible();
    await expect(page.getByLabel('Categoria')).toBeDisabled();
    await expect(page.getByTestId('report-filters')).toContainText(
      'Não foi possível carregar as categorias.',
    );
  });

  test('filtro desconhecido no endereço é ignorado; lista vazia oferece limpar', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.analistaComDenuncias);
    await page.goto('/denuncias?status=QUALQUER');
    await expect(rows(page)).toHaveCount(3);
    await expect(page.getByLabel('Status')).toHaveValue('');
    await page.goto('/denuncias?status=ARCHIVED&priority=CRITICAL');
    await expect(page.getByText('Nenhuma denúncia com esses filtros.')).toBeVisible();
    await page.getByRole('button', { name: 'Limpar filtros' }).last().click();
    await expect(rows(page)).toHaveCount(3);
  });
});

test.describe('detalhe da denúncia (US3)', () => {
  test.beforeEach(({ privacyGuards }) => {
    privacyGuards.trackSensitive('DV-SIMUL-00002');
    privacyGuards.trackSensitive('marcação');
  });

  test('abre pela caixa, mostra o relato como texto, volta com os filtros e o foco no protocolo', async ({
    page,
    request,
    privacyGuards,
  }) => {
    await signInByApi(page, request, STAFF.gestora);
    await page.goto('/denuncias?assignedTo=me');
    await expect(rows(page)).toHaveCount(2);
    await page.goto('/denuncias?status=UNDER_INVESTIGATION');
    const link = page.getByRole('link', { name: 'DV-SIMUL-00005' });
    await link.click();
    await expect(page).toHaveURL(/\/denuncias\/0193a7b0-0000-7000-8000-000000000005$/);
    await expect(page.locator('h1')).toHaveText('Denúncia DV-SIMUL-00005');
    await expect(page.locator('h1')).toBeFocused();
    expect(await page.title()).toBe('Denúncia | Backoffice');
    await expect(page.getByTestId('report-content')).toContainText(
      'Relato SIMULADO da denúncia 5.',
    );
    // Desde a feature 008 a Gestora tem as ações da tratativa (o DPO segue sem botões, teste abaixo).
    await expect(page.getByTestId('case-actions')).toBeVisible();

    await page.getByRole('link', { name: 'Voltar para a caixa' }).click();
    await expect(page).toHaveURL(/\/denuncias\?status=UNDER_INVESTIGATION$/);
    await expect(page.getByRole('link', { name: 'DV-SIMUL-00005' })).toBeFocused();
    await expect(page.getByText('Relato SIMULADO da denúncia 5.')).toHaveCount(0);
    await privacyGuards.checkStorage();
  });

  test('marcação como texto, identificação lacrada e relato máximo legível em 320 px', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora);
    await page.goto('/denuncias/0193a7b0-0000-7000-8000-000000000002');
    await expect(page.getByTestId('report-content')).toContainText('Relato com <b>marcação</b>');
    await expect(page.getByTestId('report-content').locator('b')).toHaveCount(0);
    await page.goto('/denuncias/0193a7b0-0000-7000-8000-000000000003');
    await expect(page.getByTestId('identity-notice')).toContainText('identidade fica lacrada');
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/denuncias/0193a7b0-0000-7000-8000-000000000001');
    await expect(page.getByTestId('report-content')).toContainText('Relato máximo SIMULADO');
    await expect(page.getByTestId('report-content').locator('li')).toHaveCount(20);
    await expectNoHorizontalScroll(page);
  });

  test('DPO: só leitura, sem nenhum botão de ação', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.dpo);
    await page.goto('/denuncias/0193a7b0-0000-7000-8000-000000000004');
    await expect(page.getByTestId('report-content')).toBeVisible();
    await expect(page.getByTestId('report-content')).toContainText('Não informado');
    await expect(page.locator('app-report-detail-page').getByRole('button')).toHaveCount(0);
  });
});

test.describe('denúncia inexistente, fora do alcance ou expurgada (US4)', () => {
  const unavailable = (page: Page) => page.getByTestId('report-unavailable');

  test('inexistente e fora do escopo com a mesma mensagem; id malformado também', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.analistaComDenuncias);
    await page.goto('/denuncias/0193a7b0-0000-7000-8000-00000000ffff');
    await expect(unavailable(page)).toBeVisible();
    const missing = await page.locator('app-report-detail-page').innerText();
    // Denúncia 1 é da Gestora: fora do escopo da Analista.
    await page.goto('/denuncias/0193a7b0-0000-7000-8000-000000000001');
    await expect(unavailable(page)).toBeVisible();
    expect(await page.locator('app-report-detail-page').innerText()).toBe(missing);
    await expect(unavailable(page)).toHaveText('Denúncia não encontrada ou sem acesso.');
    await page.goto('/denuncias/nao-e-um-id');
    await expect(unavailable(page)).toHaveText('Denúncia não encontrada ou sem acesso.');
    await page.getByRole('link', { name: 'Voltar para a caixa' }).click();
    await expect(rows(page)).toHaveCount(3);
  });

  test('expurgada e cofre indisponível', async ({ page, request }) => {
    const mock = await signInByApi(page, request, STAFF.gestora);
    await page.goto('/denuncias/0193a7b0-0000-7000-8000-000000000009');
    await expect(unavailable(page)).toHaveText('Denúncia expurgada pela política de retenção.');
    await mock.setScenario({ reportDetail: 'unavailable' });
    await page.goto('/denuncias/0193a7b0-0000-7000-8000-000000000005');
    await expect(page.getByText('Não foi possível abrir a denúncia.')).toBeVisible();
    await expect(page.getByTestId('report-content')).toHaveCount(0);
    await mock.setScenario({ reportDetail: 'ok' });
    await page.getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(page.getByTestId('report-content')).toBeVisible();
  });
});
