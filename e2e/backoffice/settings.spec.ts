import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { STAFF } from '../support/mock-api';
import { reloadWhenSettled } from '../support/reload';
import { signInByApi } from './auth-helpers';

/** Configurações contra o simulador (feature 010): prazos, retenção e categorias (contracts/mock-admin-api.md). */

const section = (page: Page, name: string) =>
  page
    .locator('section')
    .filter({ has: page.getByRole('heading', { level: 2, name, exact: true }) });

test.describe('prazos de atendimento (US1)', () => {
  test('a Administradora muda o prazo de triagem; fora do limite é recusado sem requisição', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.admin);
    await page.goto('/configuracoes');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Configurações');
    const field = page.getByRole('spinbutton', { name: 'Prazo de triagem' });
    await expect(field).toHaveValue('72');
    await expect(section(page, 'Prazos de atendimento')).toContainText('De 1 a 720 horas.');

    const puts: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'PUT') puts.push(r.url());
    });
    await field.fill('0');
    await field.blur();
    await expect(page.getByText('Use um valor de 1 a 720 horas.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Salvar Prazo de triagem' })).toBeDisabled();
    expect(puts).toEqual([]);

    await field.fill('48');
    await page.getByRole('button', { name: 'Salvar Prazo de triagem' }).click();
    await expect(page.getByTestId('settings-announcer')).toHaveText('Prazo salvo.');
    await expect(page.getByRole('button', { name: 'Salvar Prazo de triagem' })).toBeDisabled();
    expect(puts).toHaveLength(1);
    await reloadWhenSettled(page);
    await expect(page.getByRole('spinbutton', { name: 'Prazo de triagem' })).toHaveValue('48');
    await expect(page).toHaveURL(/\/configuracoes$/);
  });

  test('o DPO vê os prazos de atendimento só para leitura', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.dpo);
    await page.goto('/configuracoes');
    const service = section(page, 'Prazos de atendimento');
    await expect(service).toContainText('Prazo de triagem');
    await expect(service).toContainText('72 horas');
    await expect(service.getByRole('spinbutton')).toHaveCount(0);
    await expect(service.getByRole('button')).toHaveCount(0);
  });

  test('a Gestora não vê o item no menu e recebe acesso negado pelo endereço', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.gestora);
    await page.goto('/painel');
    await expect(
      page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: 'Configurações' }),
    ).toHaveCount(0);
    await page.goto('/configuracoes');
    await expect(page).toHaveURL(/\/acesso-negado$/);
  });
});

test.describe('retenção (US2)', () => {
  test('o DPO muda a retenção de inválidas e vê o aviso do efeito e dos backups', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.dpo);
    await page.goto('/configuracoes');
    const retention = section(page, 'Retenção');
    await expect(retention.getByTestId('retention-notice')).toHaveText(
      'Mudar um prazo de retenção vale só para denúncias encerradas depois da mudança. As datas de expurgo já calculadas não mudam. Os backups são mantidos por tempo indeterminado e não são alcançados pelo expurgo.',
    );
    const field = retention.getByRole('spinbutton', { name: 'Retenção de denúncias inválidas' });
    await expect(field).toHaveValue('180');
    await expect(retention).toContainText('De 30 a 3.650 dias.');
    await field.fill('90');
    await retention.getByRole('button', { name: 'Salvar Retenção de denúncias inválidas' }).click();
    await expect(page.getByTestId('settings-announcer')).toHaveText('Prazo salvo.');
    await expect(field).toHaveValue('90');
  });

  test('a Administradora vê a retenção só para leitura, com o aviso', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.admin);
    await page.goto('/configuracoes');
    const retention = section(page, 'Retenção');
    await expect(retention.getByTestId('retention-notice')).toBeVisible();
    await expect(retention).toContainText('1.825 dias');
    await expect(retention.getByRole('spinbutton')).toHaveCount(0);
  });
});

test.describe('categorias (US3)', () => {
  test('a Administradora cria, recusa código repetido, reordena e desativa; a lista pública acompanha', async ({
    page,
    request,
  }) => {
    await signInByApi(page, request, STAFF.admin);
    await page.goto('/configuracoes');
    const categories = section(page, 'Categorias');
    const rows = categories.getByTestId('category-row');
    await expect(rows).toHaveCount(4);
    await expect(rows.last()).toContainText('Inativa');

    await categories.getByRole('button', { name: 'Nova categoria', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Código').fill('SIMULADA_NOVA');
    await dialog.getByLabel('Nome').fill('Nova categoria SIMULADA');
    await dialog.getByLabel('Ordem').fill('5');
    const created = page.waitForResponse(
      (r) => r.url().endsWith('/api/admin/v1/categories') && r.request().method() === 'POST',
    );
    await dialog.getByRole('button', { name: 'Criar categoria' }).click();
    expect((await created).status()).toBe(201);
    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId('settings-announcer')).toHaveText('Categoria criada.');
    await expect(rows.first()).toContainText('SIMULADA_NOVA');

    await categories.getByRole('button', { name: 'Nova categoria', exact: true }).click();
    await dialog.getByLabel('Código').fill('SIMULADA_NOVA');
    await dialog.getByLabel('Nome').fill('Repetida');
    await dialog.getByLabel('Ordem').fill('6');
    await dialog.getByRole('button', { name: 'Criar categoria' }).click();
    await expect(dialog.getByText('Este código já está em uso.')).toBeVisible();
    await expect(dialog.getByLabel('Nome')).toHaveValue('Repetida');
    await dialog.getByRole('button', { name: 'Cancelar' }).click();

    await categories.getByRole('button', { name: 'Editar Nova categoria SIMULADA' }).click();
    await dialog.getByLabel('Ordem').fill('95');
    await dialog.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByTestId('settings-announcer')).toHaveText('Categoria salva.');
    await expect(rows.last()).toContainText('SIMULADA_NOVA');

    await categories.getByRole('button', { name: 'Desativar Vazamento de dados' }).click();
    const confirm = page.getByRole('alertdialog');
    await expect(confirm).toContainText('continua nas denúncias que já a usam');
    await confirm.getByRole('button', { name: 'Desativar' }).click();
    await expect(page.getByTestId('settings-announcer')).toHaveText('Categoria desativada.');
    await expect(rows.filter({ hasText: 'SIMULADA_VAZAMENTO' })).toContainText('Inativa');

    const pub = await page.evaluate(
      async () => (await (await fetch('/api/public/v1/categories')).json()) as { code: string }[],
    );
    expect(pub.map((c) => c.code)).not.toContain('SIMULADA_VAZAMENTO');
    expect(pub.at(-1)?.code).toBe('SIMULADA_NOVA');
  });

  test('o DPO não vê a seção de categorias', async ({ page, request }) => {
    await signInByApi(page, request, STAFF.dpo);
    await page.goto('/configuracoes');
    await expect(page.getByRole('heading', { level: 2, name: 'Retenção' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Categorias' })).toHaveCount(0);
  });
});
