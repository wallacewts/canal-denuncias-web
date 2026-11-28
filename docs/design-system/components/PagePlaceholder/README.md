# PagePlaceholder

Cartão das telas ainda não implementadas, com o subtítulo fixo "Em construção".

**Seletor:** `<lib-page-placeholder>` (`@canal/shared`).

**O consumidor fornece:** `title` e `description` (obrigatórios) e, opcionalmente, conteúdo projetado (`ng-content`).

**Aparência:** `mat-card` outlined do Material 3: fundo `mat-sys-surface`, borda 1px `canal-border` (o tema troca o `outlined-outline-color` do `mat-card` pelo token), raio `mat-sys-corner-medium` (12px), largura máxima 72ch. O título é um `h1` com a fonte do título do card (`mat-sys-title-large`).

**Contraste:** a borda `canal-border` passa de 3:1 sobre a superfície nos quatro temas (4,27:1 nos claros), medida pelo e2e `design-tokens.spec.ts`.

**Use** só como marcador provisório; some quando a tela existir.
