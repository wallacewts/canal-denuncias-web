# Contrato: telas da caixa e do detalhe

## Rotas (já declaradas em `app.routes.ts`, sem mudança de permissão)

| Rota                                            | Título                             | Permissão (`data.ability`) | Menu                 |
| ----------------------------------------------- | ---------------------------------- | -------------------------- | -------------------- |
| `/denuncias?status&priority&assignedTo&overdue` | `Caixa de denúncias \| Backoffice` | `reports.list`             | "Caixa de denúncias" |
| `/denuncias/:id`                                | `Denúncia \| Backoffice`           | `reports.read`             | —                    |

O título nunca leva protocolo. `:id` é o identificador interno (uuid), não o protocolo.

## Caixa (`ReportInboxPage`)

- Cabeçalho `PageHeader` "Caixa de denúncias", subtítulo "Denúncias que o seu perfil pode ver, vencidas primeiro.".
- Filtros (`section aria-label="Filtros"`): Status (select, "Todos" + 7), Prioridade (select, "Todas" + 4),
  "Atribuídas a mim" (checkbox), "Vencidas" (checkbox), "Limpar filtros" quando houver filtro.
- Tabela (`<caption>` "Denúncias", visualmente oculta; região rolável rotulada "Tabela de denúncias"): Protocolo
  (link), Categoria, Tipo de denunciante, Status (`StatusChip`), Prioridade, Responsável, Recebida em, Prazo.
- Prazo: data e hora; "Vencida" em `StatusChip` `danger` ao lado quando `overdue`; "Suspenso (aguardando o denunciante)"
  em `AWAITING_REPORTER`; "—" (rótulo "Sem prazo") com `dueAt` nulo em qualquer outro status.
- Vazia: `EmptyState` "Nenhuma denúncia por aqui." (sem filtros) ou "Nenhuma denúncia com esses filtros." com
  "Limpar filtros".
- "Carregar mais" abaixo da tabela enquanto houver `nextCursor`; região `aria-live="polite"` anuncia "N denúncias
  carregadas." e "A lista recomeçou do início." (cursor recusado).
- Erro: "Não foi possível carregar as denúncias." com "Tentar de novo" (itens já carregados ficam).

## Detalhe (`ReportDetailPage`)

- Link "Voltar para a caixa": a caixa passa os filtros e o id de origem no estado da navegação ao abrir o detalhe
  (`history.state`, nunca na URL do detalhe); o link volta para `/denuncias` com esses filtros na query string, e a caixa
  põe o foco no link do protocolo de origem quando ele estiver carregado (senão, no título). Aberto pelo endereço, sem
  estado, o link vai a `/denuncias` sem filtros.
- Cabeçalho "Denúncia {protocolo}" com foco ao abrir.
- Seção "Dados da denúncia" (`dl`): Categoria, Tipo de denunciante, Status, Desfecho (se houver), Prioridade,
  Responsável, Recebida em, Prazo (mesma regra da caixa), Encerrada em (se houver).
- Aviso de identificação quando `hasIdentity`: "O denunciante se identificou. A identidade fica lacrada e só é revelada
  pelo fluxo de revelação, com justificativa e aprovação." (sem dados).
- Seção "Relato" (`dl`; campo ausente ou texto vazio aparece como "Não informado"): Descrição, Quando aconteceu, Onde aconteceu, Sistemas afetados, Tipos de dados, Envolvidos,
  Como soube, Evidências.
- Sem botões de ação (FR-012).
- Não encontrada (404/400): `EmptyState` "Denúncia não encontrada ou sem acesso." + "Voltar para a caixa".
- Expurgada (410 `REPORT_SHREDDED`): "Denúncia expurgada pela política de retenção." + "Voltar para a caixa".
- Erro (5xx, rede, 403): "Não foi possível abrir a denúncia." com "Tentar de novo".

## Ganchos de teste

`data-testid`: `report-row` (linha), `report-due` (prazo), `report-filters`, `report-detail`, `report-content`,
`identity-notice`.
