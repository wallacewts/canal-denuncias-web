import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Cores calculadas pelo navegador (feature 006, research R2). As variáveis do tema são `light-dark(#claro, #escuro)`:
 * ler a variável devolve o texto, não a cor. A sonda resolve como o navegador desenha, no esquema emulado.
 * `element.style` pelo CSSOM não é barrado pela CSP (`style-src` restringe atributos e elementos `<style>`).
 */
export type Rgb = readonly [number, number, number];

export const COLOR_SCHEMES = ['light', 'dark'] as const;

/** Resolve um valor de cor CSS (ex.: `var(--canal-border)`) para `rgb(...)` na página atual. */
export async function resolveColor(page: Page, cssValue: string): Promise<Rgb> {
  const color = await page.evaluate((value) => {
    const probe = document.createElement('div');
    probe.style.color = value;
    document.body.append(probe);
    const resolved = getComputedStyle(probe).color;
    probe.remove();
    return resolved;
  }, cssValue);
  return parseRgb(color);
}

/** Lê uma propriedade de cor calculada de um elemento (ex.: `border-top-color`). */
export async function elementColor(locator: Locator, property: string): Promise<Rgb> {
  return parseRgb(
    await locator.evaluate((el, prop) => getComputedStyle(el).getPropertyValue(prop), property),
  );
}

/** Fundo efetivo: sobe até o primeiro ancestral (ou o próprio elemento) com fundo não transparente. */
export async function effectiveBackground(locator: Locator): Promise<Rgb> {
  return parseRgb(
    await locator.evaluate((start) => {
      for (let el: Element | null = start; el; el = el.parentElement) {
        const bg = getComputedStyle(el).backgroundColor;
        if (!/rgba\(.*,\s*0\)$/.test(bg) && bg !== 'transparent') return bg;
      }
      return getComputedStyle(document.body).backgroundColor;
    }),
  );
}

export function parseRgb(value: string): Rgb {
  const match = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/.exec(
    value,
  );
  if (!match) throw new Error(`cor não reconhecida: ${value}`);
  if (match[4] !== undefined && Number(match[4]) < 1)
    throw new Error(`cor com transparência não é medida: ${value}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

const linear = (channel: number) => {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

function luminance([r, g, b]: Rgb): number {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** Razão de contraste da WCAG. */
export function contrast(a: Rgb, b: Rgb): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

function lab([r, g, b]: Rgb): [number, number, number] {
  const [lr, lg, lb] = [linear(r), linear(g), linear(b)];
  const x = (0.4124 * lr + 0.3576 * lg + 0.1805 * lb) / 0.95047;
  const y = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  const z = (0.0193 * lr + 0.1192 * lg + 0.9505 * lb) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

/** Distância de cor CIE76 (ΔE*ab) no CIELAB D65. */
export function deltaE(a: Rgb, b: Rgb): number {
  const [la, aa, ba] = lab(a);
  const [lb, ab, bb] = lab(b);
  return Math.hypot(la - lb, aa - ab, ba - bb);
}

/** Os cinco tons de status (data-model.md): fundo e texto. */
export const STATUS_PAIRS = {
  neutral: ['var(--mat-sys-surface-container-high)', 'var(--mat-sys-on-surface)'],
  info: ['var(--mat-sys-primary-container)', 'var(--mat-sys-on-primary-container)'],
  success: ['var(--mat-sys-tertiary-container)', 'var(--mat-sys-on-tertiary-container)'],
  warning: ['var(--canal-warning-container)', 'var(--canal-on-warning-container)'],
  danger: ['var(--mat-sys-error-container)', 'var(--mat-sys-on-error-container)'],
} as const;

/** Superfícies sobre as quais há cartões com borda. */
export const CARD_SURFACES = [
  'var(--mat-sys-surface)',
  'var(--mat-sys-surface-container)',
  'var(--mat-sys-surface-container-high)',
] as const;

export const MIN_BORDER_CONTRAST = 3;
export const MIN_TEXT_CONTRAST = 4.5;
export const MIN_TONE_DELTA_E = 10;

/** Borda do canal com pelo menos 3:1 sobre cada superfície com cartão (DSYS-02). */
export async function expectBorderToken(page: Page): Promise<void> {
  const border = await resolveColor(page, 'var(--canal-border)');
  for (const surface of CARD_SURFACES) {
    const ratio = contrast(border, await resolveColor(page, surface));
    expect(ratio, `--canal-border sobre ${surface}: ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
      MIN_BORDER_CONTRAST,
    );
  }
}

/**
 * Os cinco tons de status (DSYS-04): texto com pelo menos 4,5:1 sobre o fundo, fundos a ΔE ≥ 10 entre si e terciária
 * diferente da primária.
 */
export async function expectStatusTones(page: Page): Promise<void> {
  const backgrounds: [string, Rgb][] = [];
  for (const [tone, [bg, fg]] of Object.entries(STATUS_PAIRS)) {
    const background = await resolveColor(page, bg);
    const ratio = contrast(await resolveColor(page, fg), background);
    expect(ratio, `${tone}: texto sobre o fundo, ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
      MIN_TEXT_CONTRAST,
    );
    backgrounds.push([tone, background]);
  }
  for (let i = 0; i < backgrounds.length; i++) {
    for (let j = i + 1; j < backgrounds.length; j++) {
      const [a, colorA] = backgrounds[i];
      const [b, colorB] = backgrounds[j];
      const distance = deltaE(colorA, colorB);
      expect(distance, `ΔE entre ${a} e ${b}: ${distance.toFixed(1)}`).toBeGreaterThanOrEqual(
        MIN_TONE_DELTA_E,
      );
    }
  }
  const primary = await resolveColor(page, 'var(--mat-sys-primary)');
  const tertiary = await resolveColor(page, 'var(--mat-sys-tertiary)');
  expect(deltaE(primary, tertiary), 'terciária diferente da primária').toBeGreaterThanOrEqual(
    MIN_TONE_DELTA_E,
  );
}
