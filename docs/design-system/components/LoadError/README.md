# LoadError (Erro de leitura com "Tentar de novo")

Falha ao carregar uma lista, uma aba ou um bloco, com a ação de tentar de novo (feature 018).

**Seletor:** `<lib-load-error>` (`@canal/shared`).

**O consumidor fornece:** `message` (o que não foi carregado: "Não foi possível carregar as notas."), `retryLabel`
(padrão "Tentar de novo"; "Limpar filtros" na auditoria) e trata `(retry)`.

**Aparência:** `role="alert"`; texto e `mat-stroked-button` na mesma linha, com quebra (gap `space-075` `space-100`);
`space-100` acima e abaixo.

**Onde:** caixa, triagem, auditoria, relatórios, usuários, pedidos de identidade, abas do detalhe e diálogos que
carregam listas.
