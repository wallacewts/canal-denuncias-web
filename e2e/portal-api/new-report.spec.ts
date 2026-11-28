import { expect, test } from '../fixtures/privacy-guards';
import { DESCRIPTION, expectStep, fillMinimalReport } from '../portal/new-report-helpers';

/**
 * Envio de denúncia contra a API real (T050 da feature 002; PNEW-09). Roda com `npm run e2e:api`: o proxy /api do
 * portal aponta para a API do repositório canal-denuncias-api (docker-compose.e2e-api.yml). Cada execução cria UMA
 * denúncia de teste no banco da API de desenvolvimento; o relato é fictício. Sem conta: o portal é anônimo.
 */
const PROTOCOL = /^DV-[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/;
const ACCESS_KEY = /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){6}$/;

test('envio real: categorias da API, envolvido com 200 caracteres, protocolo e chave só em memória', async ({
  page,
  privacyGuards,
}) => {
  privacyGuards.trackSensitive('CPFs');
  const submissions: { status: number; cookie: boolean }[] = [];
  page.on('response', async (response) => {
    if (response.url().endsWith('/api/public/v1/reports') && response.request().method() === 'POST')
      submissions.push({
        status: response.status(),
        cookie: 'cookie' in (await response.request().allHeaders()),
      });
  });

  await fillMinimalReport(page);
  await page.getByRole('link', { name: 'Editar envolvidos' }).click();
  await expectStep(page, 'Envolvidos', 4);
  await page.getByRole('button', { name: 'Adicionar envolvido' }).click();
  await page.getByLabel('Nome do envolvido 1').fill('n'.repeat(200));
  await page.getByLabel('Função do envolvido 1').fill('Analista de teste');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expectStep(page, 'Revisão', 5);
  await expect(page.getByText(DESCRIPTION.slice(0, 20))).toBeVisible();

  await page.getByRole('button', { name: 'Enviar denúncia' }).click();
  await expect(page.locator('h1')).toHaveText('Protocolo gerado');
  await expect(page).toHaveURL(/\/nova-denuncia\/protocolo$/);

  const protocol = (await page.getByTestId('protocol').textContent())?.trim() ?? '';
  const accessKey = (await page.getByTestId('access-key').textContent())?.trim() ?? '';
  expect(protocol).toMatch(PROTOCOL);
  expect(accessKey).toMatch(ACCESS_KEY);
  await expect(page.getByTestId('received-on')).toHaveText(/^\d{2}\/\d{2}\/\d{4}$/);
  privacyGuards.trackSensitive(protocol);
  privacyGuards.trackSensitive(accessKey);
  expect(await page.title()).not.toContain(protocol);
  expect(submissions).toEqual([{ status: 201, cookie: false }]);
  await privacyGuards.checkStorage();
});
