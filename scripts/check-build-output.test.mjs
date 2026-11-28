// Testes do check:build (FTRV-11 e feature 002, research R1). Uso: node --test scripts/
// Prova que o script reprova source maps, referências externas e qualquer sentinela do servidor simulado da API.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { test } from 'node:test';

const SCRIPT = join(import.meta.dirname, 'check-build-output.mjs');

/** Estatísticas do build (esbuild metafile) com o barril da lib dentro ou fora do bundle inicial. */
const stats = (barrelInMain) => ({
  inputs: {},
  outputs: {
    'main-ABC.js': {
      inputs: {
        'projects/portal/src/main.ts': { bytesInOutput: 100 },
        ...(barrelInMain ? { 'projects/shared/src/public-api.ts': { bytesInOutput: 0 } } : {}),
        'projects/shared/src/lib/session/reporter-session.ts': { bytesInOutput: 443 },
      },
    },
    'chunk-XYZ.js': {
      inputs: { 'projects/shared/src/lib/ui/status-chip.ts': { bytesInOutput: 900 } },
    },
  },
});

/**
 * Monta um "build" falso com os arquivos dados e roda o script sobre ele. As estatísticas ficam ao lado do diretório,
 * como o Angular grava (dist/portal/browser-stats.json); por padrão, um build sem o barril no bundle inicial.
 */
function check(files, buildStats = stats(false)) {
  const dir = mkdtempSync(join(tmpdir(), 'check-build-'));
  if (buildStats !== null)
    writeFileSync(join(dirname(dir), `${basename(dir)}-stats.json`), JSON.stringify(buildStats));
  for (const [name, content] of Object.entries(files)) {
    const path = join(dir, name);
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, content);
  }
  return spawnSync(process.execPath, [SCRIPT, dir], { encoding: 'utf8' });
}

test('build limpo passa', () => {
  const result = check({ 'main.js': 'console.info("ok")', 'index.html': '<app-root></app-root>' });
  assert.equal(result.status, 0, result.stderr);
});

for (const sentinel of ['DV-SIMUL', 'SIMULADA', '__mock', 'mock-api']) {
  test(`reprova o build que contém o sentinela do simulador "${sentinel}"`, () => {
    // Texto curto, no meio de outro conteúdo, como apareceria num bundle minificado.
    const result = check({ 'chunk-a.js': `var a=1;var p="${sentinel}";` });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /simulador/);
  });
}

test('reprova sentinela também em arquivos aninhados e em json', () => {
  const result = check({ 'media/config.json': '{"protocolo":"DV-SIMUL-ADO00"}' });
  assert.notEqual(result.status, 0);
});

test('continua reprovando source map e referência externa', () => {
  assert.notEqual(check({ 'main.js.map': '{}' }).status, 0);
  assert.notEqual(check({ 'main.js': 'fetch("https://externo.example/x")' }).status, 0);
});

test('reprova o build em que o barril @canal/shared entra no bundle inicial, mesmo com 0 byte próprio', () => {
  const result = check({ 'main.js': 'ok' }, stats(true));
  assert.equal(result.status, 1);
  assert.match(result.stderr, /barril @canal\/shared no bundle inicial/);
  assert.match(result.stderr, /@canal\/shared\/http/);
});

test('aceita o bundle inicial que usa arquivos da lib diretamente, sem o barril', () => {
  assert.equal(check({ 'main.js': 'ok' }, stats(false)).status, 0);
});

test('reprova o build sem as estatísticas (a checagem do barril não pode ser pulada)', () => {
  const result = check({ 'main.js': 'ok' }, null);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /estatísticas do build ausentes/);
});

test('reprova função gerada de outra área (não de entrada) no bundle inicial do backoffice', () => {
  const withFn = (file) => {
    const s = stats(false);
    s.outputs['main-ABC.js'].inputs[
      `projects/shared/src/lib/api/generated/admin/fn/admin/${file}`
    ] = {
      bytesInOutput: 300,
    };
    return s;
  };
  const users = check({ 'main.js': 'ok' }, withFn('users-controller-list.ts'));
  assert.equal(users.status, 1);
  assert.match(users.stderr, /users-controller-list\.ts/);
  assert.match(users.stderr, /@canal\/shared\/api\/admin\//);
  for (const file of [
    'auth-controller-sign-in.ts',
    'me-controller-me.ts',
    'me-security-controller-change-password.ts',
  ])
    assert.equal(check({ 'main.js': 'ok' }, withFn(file)).status, 0, file);
});

// Feature 006 (analyze M3): borda fraca do Material (outline-variant) só como reserva do token do cartão com contorno,
// que o tema troca por --canal-border.
test('reprova outline-variant usado como borda no build', () => {
  const css = check({
    'chunk-a.js': 'var s=".a{border:1px solid var(--mat-sys-outline-variant)}";',
  });
  assert.equal(css.status, 1);
  assert.match(css.stderr, /outline-variant/);
  assert.match(css.stderr, /chunk-a\.js/);
});

test('aceita outline-variant como reserva do token do cartão e na definição do papel', () => {
  const result = check({
    'styles.css':
      'html{--mat-sys-outline-variant: light-dark(#c4c6d0, #44474e)}' +
      '.mat-mdc-card-outlined{border-color: var(--mat-card-outlined-outline-color, var(--mat-sys-outline-variant))}',
    'chunk-b.js':
      'var s="border-color: var(--%NS%mat-card-outlined-outline-color, var(--%NS%mat-sys-outline-variant))";',
  });
  assert.equal(result.status, 0, result.stderr);
});

// Feature 006 (DSYS-03): só os pesos do Roboto empacotado (400, 500 e 700).
test('reprova font-weight fora de 400, 500 e 700 no CSS e nas strings de estilo do JS', () => {
  const css = check({ 'styles.css': '.a{font-weight:600}' });
  assert.equal(css.status, 1);
  assert.match(css.stderr, /font-weight 600 fora de 400\/500\/700 em .*styles\.css/);
  const js = check({ 'chunk-c.js': 'var s=".dt{font-weight: 300;color:red}";' });
  assert.equal(js.status, 1);
  assert.match(js.stderr, /font-weight 300 .*chunk-c\.js/);
});

test('aceita os pesos do bundle, palavras-chave, var() e a faixa de um @font-face', () => {
  const result = check({
    'styles.css':
      '@font-face{font-family:"Material Symbols Outlined";font-weight:100 700;src:url(x.woff2)}' +
      '.a{font-weight:400}.b{font-weight:500}.c{font-weight:700}.d{font-weight:bold}.e{font-weight:normal}' +
      '.f{font-weight: var(--mat-sys-title-medium-weight)}.g{font-weight:inherit}',
  });
  assert.equal(result.status, 0, result.stderr);
});
