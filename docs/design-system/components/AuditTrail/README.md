# AuditTrail (Trilha de auditoria)

Tela "Trilha de auditoria" do backoffice (feature 011, BAUD-01 e BAUD-02): verificação de integridade da cadeia,
filtros e a tabela de registros com uma linha de detalhes por registro.

**Onde:** `app-audit-trail-page`, `app-audit-verification-panel`, `app-audit-table` e `app-audit-record-details`
(backoffice). Não é componente da lib.

**Verificação de integridade:**

- Bloco com borda `var(--canal-border)`, raio `mat-sys-corner-medium`, fundo `mat-sys-surface-container-low` e
  padding `space-100`; título `h2` em `mat-sys-title-large`, uma frase do que a verificação faz e o botão
  "Verificar integridade" (`mat-flat-button`).
- Durante a verificação: botão indisponível e `LoadingState` (a API não informa progresso parcial).
- Resultado com `StatusChip` e texto: "Cadeia íntegra" (`success`, em `role="status"`) com a quantidade de registros e
  a data e hora; "Cadeia com divergência" (`danger`, em `role="alert"`) com "Primeiro registro divergente: nº …" em
  `mat-sys-title-medium` na cor `mat-sys-error`. Âncora de expurgo em texto ("partiu do registro nº …").

**Tabela:** padrão `DataTable`, com Registro, Data e hora (`staffDateTime`, com segundos), Ator, Ação, Recurso,
Resultado (`StatusChip`: sucesso `success`, negado `warning`, falha `danger`) e Detalhes.

- Identificadores (UUID da pessoa, id do recurso) numa segunda linha da célula, em `mat-sys-body-small` com
  `mat-sys-on-surface-variant` e quebra em qualquer ponto.
- "Detalhes" é um botão de texto com `aria-expanded` e `aria-controls`; abre uma linha logo abaixo (`colspan` da
  tabela inteira) em `mat-sys-surface-container-low`, com um `dl` em duas colunas (uma em telas estreitas).
- A `metadata` aparece como `dl` aninhada, com divisória à esquerda em `var(--canal-border)`; chave com rótulo em
  português ou como veio, booleano em "Sim"/"Não", lista separada por vírgula.

**Não** mostre IP nem navegador de ações do denunciante ou do sistema (D25), não traduza valores de código que mudam
de sentido por ação e não use cor como único sinal do resultado.
