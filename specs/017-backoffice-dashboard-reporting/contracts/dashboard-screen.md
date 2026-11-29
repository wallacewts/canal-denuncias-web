# Contrato da tela: Painel (`/painel`)

Componente `DashboardPage` (substitui o placeholder, mesmo arquivo e nome), sem `data.ability` na rota (todos entram).

## Estrutura

- `lib-page-header` "Painel" (sem mover o foco, como as outras telas do menu) e uma frase: "O que pede a sua atenção agora."
- Grade de cartões (`ul` com `li`, uma coluna abaixo de 600px), na ordem: "Atribuídas a você", "Aguardando triagem",
  "Vencidas". Cada cartão (`app-dashboard-card`, `section` com `aria-labelledby` do título `h2`):
  - carregando: `lib-loading-state` "Carregando…" (`role="status"`);
  - pronto: número em texto grande (`data-testid="count"`), frase de apoio e link (`routerLink="/denuncias"` com os
    `queryParams` de `filtersToParams`);
  - "Atribuídas a você" pronto acrescenta "N vencidas" com o link "Ver vencidas atribuídas a você"
    (`assignedTo=me&overdue=true`);
  - zero: "0" e "Nada pendente aqui."; o link continua;
  - falha: "Não foi possível carregar este número." e botão "Tentar de novo" (só refaz aquele cartão).
- Com `dashboard.read`: bloco "Relatórios" com o link "Ver relatórios" (`/relatorios`).
- Sem cartão e sem relatórios: `lib-empty-state` "Nada para mostrar no painel" com "Use o menu para abrir as telas do
  seu perfil." e nenhuma chamada à API.

## Números e textos

| Cartão             | Permissão        | Consulta (`GET /reports`)   | Link                                         |
| ------------------ | ---------------- | --------------------------- | -------------------------------------------- |
| Atribuídas a você  | `reports.treat`  | `limit=100&assignedTo=me`   | "Ver atribuídas a você" (`assignedTo=me`)    |
| Aguardando triagem | `reports.triage` | `limit=100&status=RECEIVED` | "Ver aguardando triagem" (`status=RECEIVED`) |
| Vencidas           | `reports.triage` | `limit=100&overdue=true`    | "Ver vencidas" (`overdue=true`)              |

- Número: `items.length` (pt-BR); com `nextCursor` não nulo, "100 ou mais".
- Vencidas das atribuídas: `items.filter(overdue).length` da mesma página; "100 ou mais" se todos os 100 forem vencidos
  e houver próxima página.
- Nenhum protocolo, categoria, nome ou data de denúncia aparece na tela.

## Erros

- 5xx e rede: o `errorInterceptor` mostra a mensagem global; o cartão mostra a frase local com "Tentar de novo".
- 400 não se espera (filtros fixos); se vier, mesmo tratamento de falha.
- 401 e 403: tratamento global.
