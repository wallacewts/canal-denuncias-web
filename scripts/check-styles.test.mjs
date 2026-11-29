// Testes do check:styles (feature 006, research R6). Uso: node --test scripts/
// Prova que o script reprova cor, espaço, raio, peso de fonte e borda fraca fora do design system e aceita os tokens.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const SCRIPT = join(import.meta.dirname, 'check-styles.mjs');

/** Componente Angular de exemplo com os estilos dados em `styles:`. */
const component = (css) => `import { Component } from '@angular/core';

@Component({
  selector: 'app-x',
  template: \`<p class="a">Atenção: texto; com dois-pontos e ponto e vírgula.</p>\`,
  styles: \`
    .a {
${css
  .split('\n')
  .map((line) => `      ${line}`)
  .join('\n')}
    }
  \`,
})
export class X {}
`;

function check(files, ...args) {
  const dir = mkdtempSync(join(tmpdir(), 'check-styles-'));
  for (const [name, content] of Object.entries(files)) {
    const path = join(dir, name);
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, content);
  }
  return spawnSync(process.execPath, [SCRIPT, ...args, dir], { encoding: 'utf8' });
}

const REJECTED = [
  ['cor hexadecimal', 'color: #ff0000;', /cor literal/],
  ['cor rgb()', 'background: rgb(0, 0, 0);', /cor literal/],
  ['cor hsl()', 'border-color: hsl(10 20% 30%);', /cor literal/],
  ['nome de cor', 'color: white;', /cor literal/],
  ['peso 600', 'font-weight: 600;', /font-weight 600/],
  ['padding literal', 'padding: 1.5rem;', /espaço literal em padding: 1\.5rem/],
  ['gap fora da série', 'gap: 0.35rem;', /espaço literal em gap/],
  ['margin em px', 'margin-block-start: 16px;', /espaço literal em margin-block-start/],
  ['raio literal', 'border-radius: 8px;', /raio literal/],
  ['borda fraca', 'border: 1px solid var(--mat-sys-outline-variant);', /outline-variant/],
  ['font literal', 'font-size: 0.875rem;', /tamanho de fonte literal/],
  ['largura máxima em ch', 'max-width: 65ch;', /largura literal em max-width: 65ch/],
  ['largura em rem', 'width: 18rem;', /largura literal em width/],
  ['largura dentro de min()', 'width: min(14rem, 100%);', /largura literal em width/],
  ['largura lógica em px', 'max-inline-size: 640px;', /largura literal em max-inline-size/],
  ['largura mínima', 'min-width: 12rem;', /largura literal em min-width/],
];

for (const [name, css, message] of REJECTED) {
  test(`reprova ${name} num componente`, () => {
    const result = check({ 'src/x.ts': component(css) });
    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stderr, message);
    assert.match(result.stderr, /x\.ts:\d+ /);
  });
}

test('reprova também num .scss e diz a linha', () => {
  const result = check({ 'src/a.scss': '.a {\n  margin: 0;\n  padding: 1rem;\n}\n' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /a\.scss:3 espaço literal em padding: 1rem/);
});

test('reprova estilos de uma constante *_STYLES compartilhada', () => {
  const result = check({
    'src/step-styles.ts': 'export const STEP_STYLES = `\n  .a { gap: 0.75rem; }\n`;\n',
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /step-styles\.ts:2 espaço literal em gap/);
});

test('aceita tokens, zero, auto, currentColor e os pesos do bundle', () => {
  const css = [
    'padding: var(--canal-space-100) max(var(--canal-gutter-inline), env(safe-area-inset-left));',
    'margin: calc(-1 * var(--canal-space-075)) 0 0;',
    'margin-inline: auto;',
    'gap: 0;',
    'border: 1px solid var(--canal-border);',
    'border-radius: var(--mat-sys-corner-small);',
    'color: currentColor;',
    'background: transparent;',
    'font-weight: 700;',
    'font-weight: 500;',
    'font: var(--mat-sys-title-medium);',
    'max-width: var(--canal-width-reading);',
    'max-inline-size: var(--canal-width-admin);',
    'width: 100%;',
    'min-width: 0;',
    'inline-size: 1px;',
    'width: auto;',
    'max-width: none;',
  ].join('\n');
  const result = check({ 'src/x.ts': component(css) });
  assert.equal(result.status, 0, result.stderr);
});

test('larguras: a exceção documentada do indicador da ajuda passa, a mesma regra em outro arquivo não', () => {
  const css = 'width: 0.5rem;';
  assert.equal(check({ 'src/features/help/help-page.ts': component(css) }).status, 0);
  assert.equal(check({ 'src/features/home/home-page.ts': component(css) }).status, 1);
});

test('aceita a declaração dos próprios tokens no tema', () => {
  const scss =
    'html {\n  --canal-space-100: 1rem;\n  --canal-gutter-inline: 16px;\n  margin: 0;\n}\n';
  const result = check({ 'src/_theme.scss': scss });
  assert.equal(result.status, 0, result.stderr);
});

test('ignora testes e o cliente gerado', () => {
  const result = check({
    'src/x.spec.ts': component('padding: 1rem;'),
    'src/api/generated/y.ts': component('color: red;'),
  });
  assert.equal(result.status, 0, result.stderr);
});

test('--warn lista os problemas e sai com 0', () => {
  const result = check({ 'src/x.ts': component('padding: 1rem;') }, '--warn');
  assert.equal(result.status, 0);
  assert.match(result.stdout, /aviso: .*x\.ts:\d+ espaço literal em padding/);
});
