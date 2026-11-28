import { expect, test } from '../fixtures/privacy-guards';
import { fillMinimalReport } from '../portal/new-report-helpers';

/**
 * Acompanhamento contra a API real (T039 da feature 003; PUB-01 a PUB-04 da API, feature 010). Roda com
 * `npm run e2e:api`: o proxy /api do portal aponta para a API do repositório canal-denuncias-api. Cria UMA denúncia de
 * teste (relato fictício), abre o acompanhamento com o protocolo e a chave recebidos, confere o andamento e sai. Usa
 * uma única abertura de acesso para não gastar o limite da API (10 por protocolo a cada 15 minutos). As mensagens
 * (MSG-01 e MSG-02) ainda não existem na API: a tela mostra o andamento e o aviso de mensagens indisponíveis.
 */
const SESSIONS = '/api/public/v1/tracking/sessions';
const CURRENT = '/api/public/v1/tracking/sessions/current';
const REPORT = '/api/public/v1/me/report';

test('acompanhamento real: abre com protocolo e chave, mostra "Recebida" e a linha do tempo, e "Sair" encerra a credencial', async ({
  page,
  request,
  privacyGuards,
}) => {
  privacyGuards.trackSensitive('CPFs');

  // 1. Envia a denúncia e lê o protocolo e a chave da tela (nunca impressos).
  await fillMinimalReport(page);
  await page.getByRole('button', { name: 'Enviar denúncia' }).click();
  await expect(page.locator('h1')).toHaveText('Protocolo gerado');
  const protocol = (await page.getByTestId('protocol').textContent())?.trim() ?? '';
  const accessKey = (await page.getByTestId('access-key').textContent())?.trim() ?? '';
  expect(protocol).not.toBe('');
  expect(accessKey).not.toBe('');
  privacyGuards.trackSensitive(protocol);
  privacyGuards.trackSensitive(accessKey);

  // 2. Conclui e vai à consulta pelo menu (navegação dentro do app, sem recarregar).
  await page.getByRole('checkbox', { name: 'Guardei o protocolo e a chave' }).check();
  await page.getByRole('button', { name: 'Concluir' }).click();
  await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('link', { name: 'Consultar' })
    .click();
  await expect(page.locator('h1')).toHaveText('Consultar denúncia');

  // 3. Abre o acesso: a credencial opaca chega só no corpo da resposta e fica só em memória.
  const opened = page.waitForResponse(
    (r) => r.url().endsWith(SESSIONS) && r.request().method() === 'POST',
  );
  const reports: { authorization: string | undefined; cookie: boolean }[] = [];
  page.on('request', (req) => {
    if (req.url().endsWith(REPORT))
      reports.push({
        authorization: req.headers()['authorization'],
        cookie: 'cookie' in req.headers(),
      });
  });
  await page.getByLabel('Protocolo', { exact: true }).fill(protocol);
  await page.getByLabel('Chave de acesso', { exact: true }).fill(accessKey);
  await page.getByRole('button', { name: 'Consultar', exact: true }).click();
  const openResponse = await opened;
  expect(openResponse.status()).toBe(200);
  expect(openResponse.request().headers()['authorization']).toBeUndefined();
  const { token } = (await openResponse.json()) as { token: string };
  expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  privacyGuards.trackSensitive(token);

  // 4. Andamento real: "Recebida", linha do tempo com uma entrada, categoria e data de recebimento.
  await expect(page.locator('h1')).toHaveText('Acompanhamento da denúncia');
  await expect(page).toHaveURL(/\/acompanhamento$/);
  await expect(page.getByTestId('status')).toHaveText('Recebida');
  const timeline = page.getByTestId('timeline').getByRole('listitem');
  await expect(timeline).toHaveCount(1);
  await expect(timeline.first()).toHaveText(/^\d{2}\/\d{2}\/\d{4} — Recebida\s*$/);
  await expect(page.getByTestId('category')).toHaveText('Vazamento de dados');
  await expect(page.getByTestId('received-on')).toHaveText(/^\d{2}\/\d{2}\/\d{4}$/);
  await expect(page.getByTestId('outcome')).toHaveCount(0);
  await expect(page.getByTestId('reply-deadline')).toHaveCount(0);
  // MSG-01 ainda não existe na API: aviso de mensagens indisponíveis, sem a mensagem padrão.
  await expect(page.getByTestId('messages-unavailable')).toBeVisible();
  await expect(page.locator('mat-snack-bar-container')).toHaveCount(0);
  expect(reports.length).toBeGreaterThan(0);
  for (const r of reports) {
    expect(r.authorization === `Bearer ${token}`).toBe(true);
    expect(r.cookie).toBe(false);
  }

  // Nada na URL (guardas), no título ou no armazenamento.
  const title = await page.title();
  for (const value of [protocol, accessKey, token]) expect(title.includes(value)).toBe(false);
  await privacyGuards.checkStorage();

  // 5. "Sair": o DELETE sai com o Bearer antes de limpar a memória e a API responde 204.
  const closed = page.waitForResponse(
    (r) => r.url().endsWith(CURRENT) && r.request().method() === 'DELETE',
  );
  await page.getByRole('button', { name: 'Sair', exact: true }).first().click();
  const closeResponse = await closed;
  expect(closeResponse.status()).toBe(204);
  expect(closeResponse.request().headers()['authorization'] === `Bearer ${token}`).toBe(true);
  await expect(page).toHaveURL(/\/consultar$/);
  await expect(page.getByTestId('end-reason')).toHaveText('Você saiu do acompanhamento.');
  await page.goBack();
  await expect(page.getByTestId('status')).toHaveCount(0);

  // 6. A mesma credencial passa a receber 401 da API (chamada direta pelo proxy do portal).
  const after = await request.get(`${new URL(page.url()).origin}${REPORT}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  expect(after.status()).toBe(401);
  expect(((await after.json()) as { code?: string }).code).toBe('REPORTER_UNAUTHORIZED');

  expect(await page.title()).not.toContain(protocol);
  await privacyGuards.checkStorage();
});
