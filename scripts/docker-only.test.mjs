// Guarda do desenvolvimento só com Docker (feature 016). Uso: node --test scripts/
// O host só precisa de Docker e Docker Compose: nenhum script npm chama o Docker (os scripts rodam DENTRO do container),
// não há atalhos sh para o Docker, os hooks do Git rodam no container e o e2e real recebe as credenciais do ambiente.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(join(root, path), 'utf8');

test('nenhum script do package.json chama o Docker ou um script sh', () => {
  const { scripts } = JSON.parse(read('package.json'));
  for (const [name, command] of Object.entries(scripts)) {
    // `docker` como comando (não `docker/dev/...`, os arquivos dos proxies), compose ou um script sh.
    assert.doesNotMatch(
      command,
      /(^|[\s;&|(])docker\s|compose|\.sh\b/,
      `script ${name}: ${command}`,
    );
    assert.doesNotMatch(name, /^dev:/, `script ${name}: atalho do ambiente de dev`);
  }
});

test('os atalhos sh para o Docker não existem', () => {
  for (const path of ['scripts/dev.sh', 'scripts/e2e.sh', 'scripts/e2e-api.sh', 'Makefile']) {
    assert.equal(existsSync(join(root, path)), false, `${path} voltou`);
  }
});

test('os hooks do Git rodam o lint-staged e o commitlint dentro do container', () => {
  for (const [hook, tool] of [
    ['.husky/pre-commit', 'lint-staged'],
    ['.husky/commit-msg', 'commitlint'],
  ]) {
    const commands = read(hook)
      .split('\n')
      .filter((line) => !line.trim().startsWith('#'))
      .join('\n');
    assert.match(
      commands,
      /docker compose -f docker-compose\.dev\.yml run --rm --no-deps -T/,
      hook,
    );
    assert.match(commands, new RegExp(`workspace npx --no-install ${tool}`), hook);
    assert.doesNotMatch(commands, /^\s*npx/m, `${hook} chama npx no host`);
  }
});

test('o compose do e2e real repassa as credenciais do ambiente, sem valor nem padrão', () => {
  const compose = read('docker-compose.e2e-api.yml');
  for (const name of ['E2E_API_EMAIL', 'E2E_API_PASSWORD', 'E2E_API_TOTP_SECRET']) {
    const lines = compose
      .split('\n')
      .filter((line) => line.includes(name) && !line.trim().startsWith('#'));
    assert.deepEqual(
      lines.map((line) => line.trim()),
      [`${name}:`],
      `${name} precisa vir só do ambiente`,
    );
  }
});
