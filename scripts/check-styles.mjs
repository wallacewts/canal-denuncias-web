// Confere os estilos do código-fonte contra o design system (feature 006, research R6; docs/design-system/ e
// specs/006-design-system-alignment/contracts/design-tokens.md): nenhuma cor literal, nenhum espaço ou raio literal,
// nenhum peso de fonte fora do bundle (400, 500, 700), nenhuma borda em outline-variant fora dos usos decorativos e,
// desde a feature 018 (D10), nenhuma largura literal: larguras de página e de bloco vêm dos tokens --canal-width-* e
// --canal-content-max-width (docs/design-system, "Espaço e layout").
// Lê os .scss e os estilos dos componentes (`styles:` e constantes `*_STYLES`) dos .ts.
// Uso: node scripts/check-styles.mjs [--warn] [diretórios...] (padrão: projects)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const args = process.argv.slice(2);
const warnOnly = args.includes('--warn');
const roots = args.filter((arg) => arg !== '--warn');
if (roots.length === 0) roots.push('projects');

/**
 * Exceções: arquivo (fim do caminho), propriedade e motivo. Espelhadas em "Fora deste design system" do README do
 * design system. Mantenha a lista curta: cada item é um valor que o design system não consegue expressar com tokens.
 */
const EXCEPTIONS = [
  {
    file: 'features/help/help-page.ts',
    prop: 'width',
    reason: 'tamanho do indicador do acordeão (desenho da seta), não largura de conteúdo',
  },
  {
    file: 'features/reporting/monthly-chart.ts',
    prop: 'min-inline-size',
    reason: 'largura mínima legível do gráfico em SVG; abaixo dela só a região do gráfico rola',
  },
];

const IGNORED = [/\.spec\.ts$/, /\/api\/generated\//, /\/node_modules\//, /\.testing\.ts$/];

const ALLOWED_WEIGHTS = new Set(['400', '500', '700', 'normal', 'bold', 'inherit']);
const COLOR_PROPS =
  /^(color|background(-color)?|border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-color)?|outline(-color)?|fill|stroke|box-shadow|caret-color|accent-color|text-decoration(-color)?|column-rule(-color)?)$/;
const SPACE_PROPS =
  /^(margin|padding)(-(top|right|bottom|left|block|inline)(-(start|end))?)?$|^(gap|row-gap|column-gap)$|^inset(-(block|inline)(-(start|end))?)?$/;
const RADIUS_PROPS = /^border(-(top|bottom|start|end)-(left|right|start|end))?-radius$/;
const WIDTH_PROPS = /^(min-|max-)?(width|inline-size)$/;
// Larguras literais aceitas: zero e o 1px do texto oculto (.canal-visually-hidden). Porcentagem não é comprimento.
const ALLOWED_WIDTH = /(^|[^\w.-])(0|1px)(?![\w.%])/g;
const NAMED_COLORS =
  /\b(white|black|red|green|blue|yellow|orange|purple|pink|gray|grey|silver|navy|teal|maroon|olive|lime|aqua|fuchsia|brown)\b/i;
const LITERAL_COLOR = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i;
const LENGTH = /(^|[^\w-])-?(\d*\.)?\d+(px|rem|em|ch|vw|vh|vmin|vmax|%)/;

const files = (dir) =>
  statSync(dir).isFile()
    ? [dir]
    : readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return files(path);
        return /\.(scss|ts)$/.test(name) ? [path] : [];
      });

/** Trechos de CSS de um arquivo, com o deslocamento no arquivo (para a linha). */
function cssBlocks(path, source) {
  if (path.endsWith('.scss')) return [{ css: source, offset: 0 }];
  const blocks = [];
  const literal = /`((?:\\.|[^`\\])*)`/g;
  const starts = [/\bstyles\s*:\s*\[?/g, /\bexport\s+const\s+[A-Z_]*STYLES\s*=\s*/g];
  for (const start of starts) {
    for (const match of source.matchAll(start)) {
      let index = match.index + match[0].length;
      const inArray = match[0].trimEnd().endsWith('[');
      const end = inArray ? source.indexOf(']', index) : index + 1;
      literal.lastIndex = index;
      for (let found = literal.exec(source); found; found = literal.exec(source)) {
        if (!inArray && found.index !== index) break;
        if (inArray && found.index > end) break;
        blocks.push({ css: found[1], offset: found.index + 1 });
        if (!inArray) break;
        index = literal.lastIndex;
      }
    }
  }
  return blocks;
}

/** Tira var(...) e env(...), inclusive aninhados, para sobrar só o que é literal. */
function stripFunctions(value) {
  let previous;
  let current = value;
  do {
    previous = current;
    current = current.replace(/\b(var|env)\([^()]*\)/g, ' ');
  } while (current !== previous);
  return current;
}

function isException(file, prop) {
  return EXCEPTIONS.some((e) => file.endsWith(e.file) && e.prop === prop);
}

function checkDeclaration(prop, value) {
  const problems = [];
  if (prop.startsWith('--') || prop.startsWith('$')) return problems; // declaração de token
  const literal = stripFunctions(value);
  if (LITERAL_COLOR.test(value) || (COLOR_PROPS.test(prop) && NAMED_COLORS.test(literal)))
    problems.push(`cor literal em ${prop}: ${value} (use var(--mat-sys-*) ou var(--canal-*))`);
  if (value.includes('outline-variant'))
    problems.push(
      `cor de borda delimitadora fora do design system: ${value} (use var(--canal-border); outline-variant só em divisor decorativo listado nas exceções)`,
    );
  if (prop === 'font-weight' && !ALLOWED_WEIGHTS.has(value) && !value.startsWith('var('))
    problems.push(`font-weight ${value} não está no bundle (use 400, 500 ou 700)`);
  if (prop === 'font' && value !== 'inherit' && !/^var\(--mat-sys-[\w-]+\)/.test(value))
    problems.push(`fonte literal: ${value} (use font: var(--mat-sys-<escala>))`);
  if (prop === 'font-size' && LENGTH.test(literal))
    problems.push(`tamanho de fonte literal: ${value} (use font: var(--mat-sys-<escala>))`);
  if (SPACE_PROPS.test(prop) && LENGTH.test(literal.replace(/\b0(px|rem|em)?\b/g, '')))
    problems.push(`espaço literal em ${prop}: ${value} (use var(--canal-space-*))`);
  if (RADIUS_PROPS.test(prop) && LENGTH.test(literal))
    problems.push(`raio literal em ${prop}: ${value} (use var(--mat-sys-corner-*))`);
  if (
    WIDTH_PROPS.test(prop) &&
    LENGTH.test(literal.replace(ALLOWED_WIDTH, '$1').replace(/-?\d*\.?\d+%/g, ''))
  )
    problems.push(
      `largura literal em ${prop}: ${value} (use var(--canal-width-*) ou var(--canal-content-max-width))`,
    );
  return problems;
}

const problems = [];
let checked = 0;
for (const root of roots) {
  for (const path of files(root)) {
    if (IGNORED.some((re) => re.test(path))) continue;
    const source = readFileSync(path, 'utf8');
    const blocks = cssBlocks(path, source);
    if (blocks.length === 0) continue;
    checked++;
    const shown = relative(process.cwd(), path) || path;
    for (const { css, offset } of blocks) {
      // Declarações `prop: valor;` (também a última antes de `}`), sem comentários.
      const clean = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
      const declaration = /(^|[;{\s])([-$\w]+)\s*:\s*([^;{}]+?)\s*(?=;|})/g;
      for (const match of clean.matchAll(declaration)) {
        const prop = match[2].toLowerCase();
        if (!/^(-{2}|\$)?[a-z][\w-]*$/.test(prop)) continue;
        const value = match[3].replace(/\s+/g, ' ').trim();
        // Seletores com pseudo-classe (`a:hover {`) não terminam em `;`/`}` antes de `{`, então não casam aqui.
        const position = offset + match.index + match[1].length;
        const line = source.slice(0, position).split('\n').length;
        for (const message of checkDeclaration(prop, value)) {
          if (isException(shown, prop)) continue;
          problems.push(`${shown}:${line} ${message}`);
        }
      }
    }
  }
}

if (problems.length && !warnOnly) {
  console.error(problems.join('\n'));
  console.error(
    `\n${problems.length} problema(s) de estilo fora do design system (docs/design-system/).`,
  );
  process.exit(1);
}
for (const problem of problems) console.log(`aviso: ${problem}`);
console.log(
  problems.length
    ? `${problems.length} aviso(s) de estilo fora do design system em ${checked} arquivo(s) (modo --warn)`
    : `ok: estilos de ${roots.join(', ')} só com tokens do design system (${checked} arquivos)`,
);
