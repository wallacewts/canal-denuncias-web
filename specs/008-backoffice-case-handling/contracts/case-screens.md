# Contrato: telas da tratativa

## Rotas (já declaradas em `app.routes.ts`, sem mudança de permissão)

| Rota             | Título                   | Permissão (`data.ability`) | Menu                   |
| ---------------- | ------------------------ | -------------------------- | ---------------------- |
| `/triagem`       | `Triagem \| Backoffice`  | `reports.triage`           | "Triagem e atribuição" |
| `/denuncias/:id` | `Denúncia \| Backoffice` | `reports.read`             | —                      |

Títulos sem protocolo. Nenhum parâmetro novo de URL.

## Fila de triagem (`TriagePage`)

- `PageHeader` "Triagem e atribuição", subtítulo "Denúncias recebidas e em triagem, prazo mais próximo primeiro.".
- Duas seções (`section aria-labelledby`), cada uma com `h2` ("Recebidas", "Em triagem"), `ReportTable` (caption
  visualmente oculto igual ao `h2`), `EmptyState` ("Nenhuma denúncia recebida." / "Nenhuma denúncia em triagem."),
  "Carregar mais" e erro "Não foi possível carregar a lista." com "Tentar de novo".
- Colunas: as da caixa (Protocolo como link para o detalhe, Categoria, Tipo de denunciante, Status, Prioridade,
  Responsável, Recebida em, Prazo) e, só em "Recebidas", a coluna "Ação" com `mat-stroked-button` "Iniciar triagem"
  (`aria-label` "Iniciar triagem da denúncia {protocolo}").
- Anúncios (`role="status"`, `data-testid="announcer"`): "Triagem iniciada.", "Essa denúncia mudou enquanto você
  trabalhava. A lista foi atualizada.", "N denúncias carregadas.".

## Detalhe (`ReportDetailPage`, estendido)

Mantém tudo da 007 (link "Voltar para a caixa", cabeçalho com foco, estados `not-found`, `shredded`, `error`).

### Bloco "Tratativa" (`CaseActions`, `data-testid="case-actions"`)

- `h2` "Tratativa"; `dl`: Status (`StatusChip`), Desfecho (se houver), Responsável ("Sem responsável"), Prioridade
  ("Sem prioridade"), Prazo (`ReportDue`), Prazo de resposta do denunciante (se `replyDueAt`), Encerrada em (se
  `closedAt`), Expurgo previsto em (se `retentionUntil`).
- Grupo "Mudar status" (`role="group"`, `aria-labelledby`), só com `allowedTransitions` não vazio: um botão por item,
  na ordem da API (o primeiro sem `unmet` como `mat-flat-button`, os demais `mat-stroked-button`); com `unmet`, botão
  `disabled` e `<p id>` com o texto (`aria-describedby`).
- Grupo "Responsável e prioridade", só com `reports.triage` e `closedAt` nulo: "Alterar responsável",
  "Remover responsável" (só com responsável), `select` "Prioridade" e "Salvar prioridade".
- "Declarar conflito de interesse" (`mat-button`), só com `reports.triage` ou `reports.treat` (o DPO não tem nenhum
  botão, D20).
- Região de anúncio da página (`data-testid="announcer"`): "Status alterado para {status}.", "Responsável alterado.",
  "Responsável removido.", "Prioridade alterada.", "Bloqueio registrado.", "Bloqueio removido.", "Nota registrada.",
  e a de mudança concorrente.

### Abas (`mat-tab-group`, rótulo "Seções da denúncia")

| Aba                    | Quem vê          | Conteúdo                                                                         |
| ---------------------- | ---------------- | -------------------------------------------------------------------------------- |
| Relato                 | todos            | "Dados da denúncia" (categoria, tipo, recebimento, identidade) e "Relato" da 007 |
| Notas internas         | todos            | `NotesPanel` (`data-testid="notes"`)                                             |
| Linha do tempo         | todos            | `HistoryPanel` (`data-testid="history"`)                                         |
| Conflitos de interesse | `reports.triage` | `ConflictsPanel` (`data-testid="conflicts"`)                                     |

Notas, linha do tempo e conflitos só buscam ao abrir a aba pela primeira vez.

### Diálogos

| Diálogo              | Título                                     | Campos                                                               | Botões                         |
| -------------------- | ------------------------------------------ | -------------------------------------------------------------------- | ------------------------------ |
| `TransitionDialog`   | "Mudar para {status}?"                     | desfecho (rádio, se exigido) + aviso D22; justificativa (se exigida) | "Voltar" / verbo da transição  |
| `AssigneeDialog`     | "Alterar responsável"                      | rádio com as analistas elegíveis                                     | "Voltar" / "Atribuir"          |
| remover responsável  | "Remover o responsável?" (`ConfirmDialog`) | —                                                                    | "Manter" / "Remover"           |
| `SelfConflictDialog` | "Declarar conflito de interesse?"          | motivo (opcional); aviso de perda imediata do acesso                 | "Voltar" / "Declarar conflito" |
| `BlockDialog`        | "Bloquear pessoa"                          | pessoa (rádio); motivo (obrigatório); aviso se for a responsável     | "Voltar" / "Bloquear"          |
| remover bloqueio     | "Remover o bloqueio?" (`ConfirmDialog`)    | —                                                                    | "Manter" / "Remover bloqueio"  |

Campos de texto: `textarea` com contador ("N de 2.000 caracteres"; nota: "N de 5.000 caracteres"), sem `maxlength`,
erro no `FormFieldError`. Mensagem de recusa dentro do diálogo em `role="alert"`. Ao fechar, o foco volta ao botão que
abriu (ou ao título da página quando o botão sumiu, por exemplo depois de uma transição).

### Saída por conflito

Autodeclaração (204) ou bloqueio de si mesma (204): `ReportDetailState.clear()`, diálogos fechados, notificação de
sucesso "Conflito declarado. Você não tem mais acesso a essa denúncia." e navegação para `/denuncias` com os filtros de
origem; a caixa põe o foco no título.

## Ganchos de teste

`data-testid`: `case-actions`, `transition-unmet`, `notes`, `note-item`, `history`, `history-item`, `conflicts`,
`block-item`, `triage-received`, `triage-in-triage`, `announcer` (já existe na 007 e na equipe).
