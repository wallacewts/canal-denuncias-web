# NotFound (Página não encontrada)

Página da rota curinga do portal (feature 009, PINF-04), no lugar do redirecionamento silencioso para o início.

**Onde:** `app-not-found-page` (portal). Não é componente da lib.

**Estrutura:**

- `PageHeader` "Página não encontrada"; título da aba "Página não encontrada | Canal de Denúncias".
- Texto com o que aconteceu e o que fazer: "O endereço que você abriu não existe no canal. Confira se ele foi digitado
  certo ou use um dos caminhos abaixo."
- Ações com quebra de linha (gap `space-075` `space-100`): "Ir para o início" (`mat-flat-button`), "Fazer uma denúncia"
  e "Consultar uma denúncia" (`mat-stroked-button`).

**Nunca** mostre, anuncie ou ponha no título o endereço digitado: a pessoa pode ter colado protocolo ou chave na barra
de endereço.
