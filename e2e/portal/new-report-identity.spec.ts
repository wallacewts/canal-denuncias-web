import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { useMockSession } from '../support/mock-api';
import { expectStep, fillMinimalReport } from './new-report-helpers';

/**
 * Identificação opcional (PNEW-08, feature 014): anônima por padrão (o corpo do envio não tem `identity`), nome
 * obrigatório quando a pessoa se identifica (contrato da API), limites, revisão e o 503 do serviço de identidade. Nome e
 * contato nunca vão para URL, título, armazenamento ou console.
 */
const NAME = 'Fulana Identificada de Tal';
const CONTACT = 'fulana.identificada@exemplo.test';

function captureSubmissions(page: Page) {
  const bodies: Record<string, unknown>[] = [];
  page.on('request', (req) => {
    if (req.url().endsWith('/api/public/v1/reports') && req.method() === 'POST')
      bodies.push(req.postDataJSON() as Record<string, unknown>);
  });
  return bodies;
}

async function openIdentity(page: Page) {
  await page.getByRole('link', { name: 'Editar identificação' }).click();
  await expectStep(page, 'Identificação', 6);
}

test('anônima por padrão: a etapa explica o lacre e o envio não leva identificação', async ({
  page,
  request,
}) => {
  await useMockSession(page, request);
  const bodies = captureSubmissions(page);
  await fillMinimalReport(page);
  await expect(page.getByText('Você não quer se identificar.')).toBeVisible();
  await openIdentity(page);
  await expect(page.getByRole('radio', { name: 'Não quero me identificar' })).toBeChecked();
  await expect(page.getByText('outra pessoa aprova')).toBeVisible();
  await expect(page.getByLabel('Nome')).toHaveCount(0);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Enviar denúncia' }).click();
  await expect(page.locator('h1')).toHaveText('Protocolo gerado');
  expect(bodies).toHaveLength(1);
  expect(bodies[0]).not.toHaveProperty('identity');
});

test('identificada: nome obrigatório, limite de 200, revisão e corpo só com o preenchido', async ({
  page,
  request,
  privacyGuards,
}) => {
  privacyGuards.trackSensitive(NAME);
  privacyGuards.trackSensitive(CONTACT);
  await useMockSession(page, request);
  const bodies = captureSubmissions(page);
  await fillMinimalReport(page);
  await openIdentity(page);
  await page.getByRole('radio', { name: 'Quero me identificar', exact: true }).check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByText('Informe o seu nome.')).toBeVisible();
  await expect(page.getByLabel('Nome')).toBeFocused();
  await expect(page.locator('h1')).toHaveText('Identificação');

  await page.getByLabel('Nome').fill('n'.repeat(201));
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByText('Use no máximo 200 caracteres.')).toBeVisible();
  await expect(page.getByLabel('Nome')).toHaveValue('n'.repeat(201));

  await page.getByLabel('Nome').fill(NAME);
  await page.getByLabel('Contato').fill(CONTACT);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expectStep(page, 'Revisão', 7);
  await expect(page.getByText('Você se identificou.')).toBeVisible();
  await expect(page.getByText(NAME)).toBeVisible();
  await expect(page.getByText(CONTACT)).toBeVisible();
  expect(await page.title()).not.toContain('Fulana');

  await page.getByRole('button', { name: 'Enviar denúncia' }).click();
  await expect(page.locator('h1')).toHaveText('Protocolo gerado');
  expect(bodies[0]['identity']).toEqual({ name: NAME, contact: CONTACT });
  await privacyGuards.checkStorage();
});

test('voltar para "Não quero me identificar" apaga o que foi digitado', async ({
  page,
  request,
}) => {
  await useMockSession(page, request);
  const bodies = captureSubmissions(page);
  await fillMinimalReport(page);
  await openIdentity(page);
  await page.getByRole('radio', { name: 'Quero me identificar', exact: true }).check();
  await page.getByLabel('Nome').fill(NAME);
  await page.getByRole('radio', { name: 'Não quero me identificar' }).check();
  await page.getByRole('radio', { name: 'Quero me identificar', exact: true }).check();
  await expect(page.getByLabel('Nome')).toHaveValue('');
  await page.getByRole('radio', { name: 'Não quero me identificar' }).check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Enviar denúncia' }).click();
  await expect(page.locator('h1')).toHaveText('Protocolo gerado');
  expect(bodies[0]).not.toHaveProperty('identity');
});

test('serviço de identidade indisponível: mensagem própria, rascunho intacto e envio sem identificação', async ({
  page,
  request,
}) => {
  const mock = await useMockSession(page, request, { submit: 'identity-unavailable' });
  await fillMinimalReport(page);
  await openIdentity(page);
  await page.getByRole('radio', { name: 'Quero me identificar', exact: true }).check();
  await page.getByLabel('Nome').fill(NAME);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Enviar denúncia' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Não foi possível guardar a sua identificação agora, e nada foi enviado.',
  );
  await expect(page.getByText(NAME)).toBeVisible();
  await expect(page.locator('.mat-mdc-snack-bar-container')).toHaveCount(0);

  await openIdentity(page);
  await page.getByRole('radio', { name: 'Não quero me identificar' }).check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Enviar denúncia' }).click();
  await expect(page.locator('h1')).toHaveText('Protocolo gerado');
  expect((await mock.stats()).submissions).toBe(2);
});
