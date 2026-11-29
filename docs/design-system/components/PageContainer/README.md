# PageContainer (Contêiner de página)

A única forma de dar largura a uma página (feature 018). Centraliza o conteúdo e aplica a largura do tipo de página
com os tokens do tema; nenhuma tela declara `max-width` próprio para o conteúdo da página.

**Seletor:** `<lib-page>` (`@canal/shared/layout`, entrada secundária: o portal o usa no `App`, no bundle inicial).

**O consumidor fornece:** `width` (`reading` por padrão) e `align` (`center` por padrão, ou `start`).

| `width`        | Token                                | Onde                                                                                                                                                 |
| -------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reading`      | `--canal-content-max-width` (72ch)   | coluna do portal (barra do topo, conteúdo e rodapé) e telas de leitura da equipe (configurações, perfil, pedidos de identidade, com `align="start"`) |
| `narrow`       | `--canal-width-form-narrow` (28rem)  | entrada e código do backoffice                                                                                                                       |
| `first-access` | `--canal-width-first-access` (36rem) | primeiro acesso da equipe                                                                                                                            |
| `admin`        | `--canal-width-admin` (90rem)        | moldura de todas as telas do `Shell` (listas, tabelas, painel, relatórios, detalhe)                                                                  |
| `full`         | sem limite                           | casos excepcionais (nenhum hoje)                                                                                                                     |

**Aparência:** bloco com largura 100% até o máximo da variante, `margin-inline: auto` (ou `0` com `align="start"`). A
margem lateral continua no contêiner de fora (`max(var(--canal-gutter-inline), env(safe-area-inset-left))`).

**Atenção:** larguras em `ch` dependem da fonte de quem as usa. O contêiner deve ter a fonte do texto (`body-large`);
uma barra com fonte maior (como a `mat-toolbar`) põe `font: var(--mat-sys-body-large)` no contêiner e a fonte própria
só no título.

**Não** use `max-width` literal (o `check:styles` reprova) nem crie largura nova sem registrar no design system.
