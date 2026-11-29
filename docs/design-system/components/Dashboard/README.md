# Dashboard (Painel por perfil)

Tela inicial do backoffice (feature 017, BRPT-01): cartões com o que pede atenção na caixa da pessoa e o atalho para
a caixa já filtrada.

**Onde:** `app-dashboard-page` e `app-dashboard-card` (backoffice). Não é componente da lib.

**Cartões** (escolhidos só pelas permissões do `/me`): "Atribuídas a você" (`reports.treat`, com "N vencidas"),
"Aguardando triagem" e "Vencidas" (`reports.triage`). Com `dashboard.read`, um bloco "Relatórios" com o link
"Ver relatórios". Sem nada disso, `EmptyState` "Nada para mostrar no painel".

- Lista (`ul`) em grade que quebra em coluna (`minmax(min(16rem, 100%), 1fr)`, gap `space-100`).
- Cartão: `section` com `h2` (`mat-sys-title-medium`), borda `var(--canal-border)`, raio `mat-sys-corner-small`, fundo
  `mat-sys-surface-container-low`, padding `space-100` `space-125`.
- Número em `mat-sys-display-small` (texto, nunca só barra ou cor), frase de apoio em `mat-sys-on-surface-variant`;
  as vencidas em negrito (700); links em lista, com nome que diz o destino ("Ver atribuídas a você").
- Contagem de uma página da caixa: acima de 100, "100 ou mais" (a caixa não informa total).
- Zero: "0" e "Nada pendente aqui.", com o link. Carregando: `LoadingState` "Carregando…" no próprio cartão. Falha:
  "Não foi possível carregar este número." e "Tentar de novo" (`mat-stroked-button`), só naquele cartão.

**Não** mostre protocolo, categoria, nome ou data de denúncia no painel, nem decida cartões pelo nome do perfil.
