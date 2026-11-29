# CharCounter (Contador de caracteres)

Contador visível de todo campo de texto com limite (feature 018, D6).

**Seletor:** `<lib-char-counter>` (`@canal/shared`), dentro do `mat-hint align="end"` do campo (ou da linha
logo abaixo dele, à direita, quando o campo já usa a descrição para outra coisa, como o relato).

**O consumidor fornece:** `length` (tamanho atual), `max` (limite do contrato) e `min` (opcional).

**Texto:** visível "123 / 5.000" (com " (mínimo 100)" quando houver), com `aria-hidden`; para o leitor de tela,
"123 de 5.000 caracteres" (e o mínimo) em `.canal-visually-hidden`. Números com separador de milhar (`pt-BR`) e
algarismos tabulares.

**Não** use `maxlength` (corta em silêncio o texto colado): o limite fica no validador, com "Use no máximo N
caracteres.".
