import { expect, type Page } from '@playwright/test';

/**
 * Larguras de FR-025: 320 px (celular estreito) e 640 px, que é o que uma janela de 1280 px mostra com zoom de 200%.
 */
export const NARROW_VIEWPORTS = [
  { name: '320 px', width: 320, height: 640 },
  { name: 'zoom de 200% (1280 px)', width: 640, height: 400 },
] as const;

/**
 * `breakpoint-nav-drawer` do backoffice (docs/design-system/tokens.json; `layout/breakpoints.ts` no app): até esta
 * largura o menu é gaveta; o menu lateral fixo só aparece a partir de `NAV_FIXED_MIN_WIDTH`.
 */
export const NAV_FIXED_MIN_WIDTH = 1024;

/** Resoluções da auditoria de layout (feature 018). */
export const AUDIT_VIEWPORTS = [
  { name: '1920', width: 1920, height: 1080 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1366', width: 1366, height: 768 },
  { name: '768', width: 768, height: 1024 },
  { name: '390', width: 390, height: 844 },
  { name: '360', width: 360, height: 800 },
] as const;

/**
 * Elementos do conteúdo que rolam na horizontal sem ser uma região de rolagem permitida (tabela de dados e gráfico com
 * `role="region"`, ou a tabela das categorias). Listas do Material em overlay ficam fora.
 */
function horizontalScrollers(): string[] {
  const allowed = (el: Element) => el.matches('[role="region"], .table-wrap');
  const found: string[] = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.cdk-overlay-container') || allowed(el)) continue;
    const overflowX = getComputedStyle(el).overflowX;
    if (overflowX !== 'auto' && overflowX !== 'scroll') continue;
    if (el.scrollWidth - el.clientWidth > 1) {
      found.push(`${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 2).join('.')}`);
    }
  }
  return found;
}

/**
 * Reprova se a página rolar na horizontal: o documento e, desde a feature 018, qualquer elemento do conteúdo que role
 * por conta própria (antes, a área de conteúdo do backoffice rolava sem o documento perceber).
 */
export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'rolagem horizontal do documento em px').toBeLessThanOrEqual(0);
  expect(await page.evaluate(horizontalScrollers), 'elementos com rolagem horizontal').toEqual([]);
}

/**
 * Reprova contêineres de layout que escondem conteúdo (`overflow: hidden` ou `clip` com conteúdo maior que a caixa) e
 * qualquer rolagem vertical que não seja a do documento, nos contêineres da estrutura das páginas.
 */
export async function expectSingleVerticalScroll(page: Page): Promise<void> {
  // Com polling: a troca de aba do Material tem transição, e só o estado final conta.
  await expect
    .poll(() => page.evaluate(structuralScrollProblems), {
      message: 'rolagem escondida ou interna na estrutura da página',
    })
    .toEqual([]);
}

function structuralScrollProblems(): string[] {
  const out: string[] = [];
  const selectors = [
    'app-root',
    'app-shell',
    'main',
    'mat-sidenav-container',
    'mat-sidenav-content',
    'lib-page',
    '.mat-mdc-tab-body-active .mat-mdc-tab-body-content',
  ];
  for (const el of document.querySelectorAll(selectors.join(','))) {
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || el.getClientRects().length === 0) continue;
    const extra = el.scrollHeight - el.clientHeight;
    if (extra <= 1) continue;
    if (['hidden', 'clip'].includes(style.overflowY))
      out.push(`${el.tagName.toLowerCase()} esconde ${extra}px`);
    if (['auto', 'scroll'].includes(style.overflowY))
      out.push(`${el.tagName.toLowerCase()} rola ${extra}px por dentro`);
  }
  return out;
}
