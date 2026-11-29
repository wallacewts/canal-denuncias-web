import { expect, test } from '../fixtures/privacy-guards';
import { fillMinimalReport } from '../portal/new-report-helpers';

/**
 * Acompanhamento contra a API real (T039 e T045 da feature 003; PUB-01 a PUB-04 da API, feature 010, e MSG-01 e MSG-02,
 * feature 012). Roda com `npm run e2e:api`: o proxy /api do portal aponta para a API do repositório
 * canal-denuncias-api. Cria UMA denúncia de teste (relato fictício), abre o acompanhamento com o protocolo e a chave
 * recebidos, confere o andamento, envia uma mensagem e sai. Usa uma única abertura de acesso para não gastar o limite
 * da API (10 por protocolo a cada 15 minutos). A mensagem da equipe fica nos e2e do simulador.
 */
const SESSIONS = '/api/public/v1/tracking/sessions';
const CURRENT = '/api/public/v1/tracking/sessions/current';
const REPORT = '/api/public/v1/me/report';
const MESSAGES = '/api/public/v1/me/messages';
/** Texto fictício da mensagem de teste (nunca na URL, no título ou no armazenamento). */
const MESSAGE = 'Mensagem de teste do e2e: o sistema afetado foi o de folha de pagamento.';

test('acompanhamento real: abre com protocolo e chave, mostra "Recebida" e a linha do tempo, envia uma mensagem, e "Sair" encerra a credencial', async ({
  page,
  request,
  privacyGuards,
}) => {
  privacyGuards.trackSensitive('CPFs');
  privacyGuards.trackSensitive(MESSAGE);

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
  // Mensagens reais (MSG-02): conversa vazia, com o campo de resposta e sem a mensagem padrão.
  await expect(page.getByTestId('messages-unavailable')).toHaveCount(0);
  await expect(page.getByText('Ainda não há mensagens.')).toBeVisible();
  await expect(page.locator('mat-snack-bar-container')).toHaveCount(0);
  expect(reports.length).toBeGreaterThan(0);
  for (const r of reports) {
    expect(r.authorization === `Bearer ${token}`).toBe(true);
    expect(r.cookie).toBe(false);
  }

  // 5. Envia uma mensagem (MSG-01): o texto vai só no corpo, com o Bearer e sem cookie; a API responde 201 no formato
  // do contrato e a tela mostra a mensagem com o autor "Você" e só a data.
  const sent = page.waitForResponse(
    (r) => r.url().endsWith(MESSAGES) && r.request().method() === 'POST',
  );
  const reread = page.waitForResponse(
    (r) => r.url().endsWith(MESSAGES) && r.request().method() === 'GET',
  );
  await page.getByLabel('Sua mensagem').fill(MESSAGE);
  await page.getByRole('button', { name: 'Enviar mensagem' }).click();
  const sendResponse = await sent;
  expect(sendResponse.status()).toBe(201);
  expect(sendResponse.request().url().includes('folha')).toBe(false);
  expect(sendResponse.request().headers()['authorization'] === `Bearer ${token}`).toBe(true);
  expect('cookie' in sendResponse.request().headers()).toBe(false);
  expect(sendResponse.request().postDataJSON()).toEqual({ body: MESSAGE });
  const created = (await sendResponse.json()) as Record<string, unknown>;
  expect(Object.keys(created).sort()).toEqual(['author', 'body', 'id', 'sentOn']);
  expect(created['id']).toMatch(/^[A-Za-z0-9_-]{22}$/);
  expect(created['author']).toBe('REPORTER');
  expect(created['sentOn']).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect((await reread).status()).toBe(200);
  const messages = page.getByTestId('messages').getByRole('listitem');
  await expect(messages).toHaveCount(1);
  await expect(messages.first().locator('.meta')).toHaveText(/^\s*Você · \d{2}\/\d{2}\/\d{4}\s*$/);
  await expect(messages.first().locator('.body')).toHaveText(MESSAGE);
  await expect(page.getByLabel('Sua mensagem')).toHaveValue('');
  await expect(page.getByTestId('status')).toHaveText('Recebida');
  await expect(page.locator('mat-snack-bar-container')).toHaveCount(0);

  // 5b. Anexo sozinho pelo acompanhamento (PTRK-03, feature 014): 201 no formato do contrato, nome anexo-1.txt, e o
  // download devolve o conteúdo (sem metadados, o texto continua igual).
  const uploaded = page.waitForResponse(
    (r) => r.url().endsWith('/api/public/v1/me/attachments') && r.request().method() === 'POST',
  );
  await page.getByTestId('file-input').setInputFiles([
    {
      name: 'complemento-ficticio.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Complemento fictício.\n'),
    },
  ]);
  await page.getByRole('button', { name: 'Enviar anexos' }).click();
  const uploadResponse = await uploaded;
  expect(uploadResponse.status()).toBe(201);
  expect(uploadResponse.request().headers()['authorization'] === `Bearer ${token}`).toBe(true);
  const attachment = (await uploadResponse.json()) as Record<string, unknown>;
  expect(Object.keys(attachment).sort()).toEqual(
    ['author', 'id', 'messageId', 'mimeType', 'name', 'sentOn', 'sizeBytes'].sort(),
  );
  expect(attachment['name']).toBe('anexo-1.txt');
  expect(attachment['messageId']).toBeNull();
  const list = page.getByTestId('attachments');
  await expect(list).toContainText('anexo-1.txt');
  const download = page.waitForEvent('download');
  await list.getByRole('button', { name: 'Baixar anexo-1.txt' }).click();
  expect((await download).suggestedFilename()).toBe('anexo-1.txt');
  await expect(page.locator('mat-snack-bar-container')).toHaveCount(0);

  // Nada na URL (guardas), no título ou no armazenamento.
  const title = await page.title();
  for (const value of [protocol, accessKey, token, MESSAGE])
    expect(title.includes(value)).toBe(false);
  await privacyGuards.checkStorage();

  // 6. "Sair": o DELETE sai com o Bearer antes de limpar a memória e a API responde 204.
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

  // 7. A mesma credencial passa a receber 401 da API (chamada direta pelo proxy do portal).
  const after = await request.get(`${new URL(page.url()).origin}${REPORT}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  expect(after.status()).toBe(401);
  expect(((await after.json()) as { code?: string }).code).toBe('REPORTER_UNAUTHORIZED');

  expect(await page.title()).not.toContain(protocol);
  await privacyGuards.checkStorage();
});
