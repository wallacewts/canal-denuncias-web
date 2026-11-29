import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy-guards';
import { callApiThroughApp } from '../support/echo';
import { useMockSession } from '../support/mock-api';

/**
 * Proxy /api do portal (FTRV-04). O IP e os cookies do denunciante nunca chegam à API (constituição, princípio I).
 * A "API" aqui é o servidor de eco do e2e.
 */
const SPOOFED = {
  'X-Forwarded-For': '203.0.113.9',
  'X-Real-IP': '203.0.113.9',
  Forwarded: 'for=203.0.113.9',
};

test('portal: /api chega à API com o caminho completo', async ({ page }) => {
  await page.goto('/');
  const echo = await callApiThroughApp(page, '/api/public/v1/eco');
  expect(echo.path).toBe('/api/public/v1/eco');
  expect(echo.method).toBe('GET');
});

test('portal: nenhum cabeçalho de IP chega à API, nem forjado pelo cliente', async ({ page }) => {
  await page.goto('/');
  const echo = await callApiThroughApp(page, '/api/public/v1/eco', SPOOFED);
  expect(echo.headers['x-forwarded-for']).toBeUndefined();
  expect(echo.headers['x-real-ip']).toBeUndefined();
  expect(echo.headers['forwarded']).toBeUndefined();
});

test('portal: cookies não vão para a API nem ficam no navegador', async ({ page, context }) => {
  await page.goto('/');
  await callApiThroughApp(page, '/api/public/v1/eco');
  const second = await callApiThroughApp(page, '/api/public/v1/eco');
  expect(second.headers['cookie']).toBeUndefined();
  expect(second.cookies).toEqual({});
  expect(await context.cookies()).toEqual([]);
});

test('portal: a CSP só permite conexões com o próprio endereço', async ({ page }) => {
  const response = await page.goto('/');
  const csp = response?.headers()['content-security-policy'] ?? '';
  expect(csp).toContain("connect-src 'self';");
  expect(csp).not.toMatch(/connect-src[^;]*(http|localhost)/);
});

/**
 * Rota de envio de anexo (feature 014, docs/validacoes/anexos-proxy.md): aceita até 11 MB só nela, com as mesmas
 * garantias (sem IP e sem cookies). O "app" aqui é o nginx de produção com o simulador no lugar da API.
 */
test.describe('portal: proxy da rota de anexos', () => {
  const MIB = 1024 * 1024;

  /** Abre o acesso e envia um corpo de `size` bytes que começa como PDF, pelo nginx, de dentro da página. */
  const uploadThroughApp = (page: Page, size: number, extraHeaders: Record<string, string> = {}) =>
    page.evaluate(
      async ({ size, extraHeaders }) => {
        const open = await fetch('/api/public/v1/tracking/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            protocol: 'DV-SIMUL-ADO00',
            accessKey: 'SIMULADA-K7Q2-M9XR-4TPA-W3ZN',
          }),
        });
        const { token } = (await open.json()) as { token: string };
        const bytes = new Uint8Array(size).fill(0x41);
        bytes.set([0x25, 0x50, 0x44, 0x46, 0x2d]);
        const form = new FormData();
        form.append('file', new Blob([bytes]), 'a.pdf');
        const response = await fetch('/api/public/v1/me/attachments', {
          method: 'POST',
          credentials: 'include',
          headers: { Authorization: `Bearer ${token}`, ...extraHeaders },
          body: form,
        });
        const text = await response.text();
        const code = (() => {
          try {
            return (JSON.parse(text) as { code?: string }).code ?? null;
          } catch {
            return null;
          }
        })();
        return { status: response.status, code, setCookie: response.headers.has('set-cookie') };
      },
      { size, extraHeaders },
    );

  test('10 MiB chegam à API, sem cabeçalhos de IP nem cookies', async ({
    page,
    request,
    context,
    baseURL,
  }) => {
    const mock = await useMockSession(page, request);
    await page.goto('/');
    await context.addCookies([{ name: 'rastro', value: 'denunciante', url: baseURL! }]);
    const result = await uploadThroughApp(page, 10 * MIB, SPOOFED);
    expect(result).toEqual({ status: 201, code: null, setCookie: false });
    const { uploadHeaders } = await mock.stats();
    for (const header of ['cookie', 'x-forwarded-for', 'x-real-ip', 'forwarded'])
      expect(uploadHeaders).not.toContain(header);
    expect(uploadHeaders).toContain('authorization');
  });

  test('acima de 10 MiB: 413 da API com o código; acima de 11 MB: 413 do próprio proxy', async ({
    page,
    request,
  }) => {
    const mock = await useMockSession(page, request);
    await page.goto('/');
    expect(await uploadThroughApp(page, 10 * MIB + 1)).toMatchObject({
      status: 413,
      code: 'ATTACHMENT_TOO_LARGE',
    });
    expect(await uploadThroughApp(page, 12 * MIB)).toMatchObject({ status: 413, code: null });
    expect((await mock.stats()).uploads).toBe(1);
  });

  test('as outras rotas continuam com o limite padrão (1 MB)', async ({ page, request }) => {
    await useMockSession(page, request);
    await page.goto('/');
    const status = await page.evaluate(async () => {
      const response = await fetch('/api/public/v1/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: 'x'.repeat(2 * 1024 * 1024) }),
      });
      return response.status;
    });
    expect(status).toBe(413);
  });
});
