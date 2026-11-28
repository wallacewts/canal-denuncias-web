import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/**
 * Verificação automática de acessibilidade comum aos dois apps. A constituição exige WCAG 2.1 AA; os critérios AA da
 * 2.2 entram como prática da etapa de design system (feature 006, research R7), sem emenda da constituição.
 */
export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Espera as transições terminarem: no meio delas (troca de etapa, diálogo abrindo), o contraste medido não é o final. */
export async function waitForAnimations(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running'),
  );
}

/**
 * Reprova violações sérias ou críticas e botões "OK" (voz do design system: o botão diz o que faz; analyze M2 da
 * feature 006).
 */
export async function expectNoBlocking(page: Page, where: string): Promise<void> {
  await waitForAnimations(page);
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const blocking = violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${where} · ${v.id}: ${v.help} (${v.nodes.length})`);
  expect(blocking).toEqual([]);
  await expect(
    page.getByRole('button', { name: /^\s*ok\s*$/i }),
    `${where} · botão "OK"`,
  ).toHaveCount(0);
}
