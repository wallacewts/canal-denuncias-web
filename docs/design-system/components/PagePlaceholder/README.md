# PagePlaceholder

Cartão das telas ainda não implementadas, com o subtítulo fixo "Em construção".

**Seletor:** `<lib-page-placeholder>` (`@canal/shared`).

**O consumidor fornece:** `title` e `description` (obrigatórios) e, opcionalmente, conteúdo projetado (`ng-content`).

**Aparência:** `mat-card` outlined do Material 3: fundo `mat-sys-surface`, borda 1px `mat-sys-outline-variant`, raio `mat-sys-corner-medium` (12px), largura máxima 72ch. O título é um `h1` com a fonte do título do card (`mat-sys-title-large`).

**Contraste:** a borda `mat-sys-outline-variant` fica abaixo de 3:1 sobre a superfície (1,62:1 no claro); é decorativa, o cartão não é um controle.

**Use** só como marcador provisório; some quando a tela existir.
