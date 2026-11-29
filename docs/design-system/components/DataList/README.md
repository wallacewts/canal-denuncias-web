# DataList (Lista de dados)

Pares termo e valor num `dl` nativo (feature 018).

**Seletor:** `<lib-data-list>` (`@canal/shared`), com `dt` e `dd` projetados (ou `div` com `dt` e `dd`).

**O consumidor fornece:** `layout`: `stacked` (padrão, termo acima do valor), `inline` (termo e valor em duas colunas
a partir de 600 px) ou `grid` (cada par num `div`, em colunas que se ajustam: `minmax(min(12rem, 100%), 1fr)`).

**Aparência:** termo em `mat-sys-title-small` (500) com `mat-sys-on-surface-variant`, abaixo do título da seção
(`title-medium`) na hierarquia; valor em texto, com `overflow-wrap: anywhere`; `space-075` entre pares empilhados;
gap `space-050` `space-150` nas colunas.

**Onde:** revisão e protocolo do envio, situação do acompanhamento, dados e relato do detalhe, tratativa (`grid`).
