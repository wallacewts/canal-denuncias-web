# DataTable (Tabela de dados)

Padrão de tela para listas que a equipe compara linha a linha (caixa de denúncias do backoffice). Tabela HTML nativa,
sem `MatTable` (sem ordenação nem paginação no cliente).

**Onde:** `app-report-inbox-page` e `app-audit-table` (trilha de auditoria, feature 011, com a linha de detalhes
descrita em `AuditTrail`; ali a primeira coluna é o número do registro, sem link) as tabelas de agregados dos relatórios (feature 017, `ReportingCharts`; a primeira coluna é o grupo, sem link) e a equipe em "Usuários e perfis" (feature 018, D7; a primeira coluna é o nome em `th scope="row"`, com "Você" na própria linha, e a última tem o botão "Ações") (backoffice). Não é componente da
lib: é a marcação abaixo.

**Estrutura:**

- `<div role="region" aria-label="Tabela de …" tabindex="0">` em volta da tabela: em telas estreitas, **só a tabela
  rola na horizontal, nunca a página** (exceção de tabela de dados do critério de refluxo, WCAG 1.4.10). A região tem `position: relative`, e o texto oculto usa `.canal-visually-hidden`: nada dentro dela estende a rolagem da página (feature 018). O `tabindex`
  deixa rolar pelo teclado; o foco visível usa `mat-sys-primary`.
- `<caption>` com o nome da tabela (pode ser visualmente oculto) e `<th scope="col">` em cada coluna.
- A primeira coluna leva o identificador legível (protocolo) como link para o detalhe; o resto da linha não é clicável.
- Status, prioridade e prazo vencido sempre em texto (`StatusChip` com rótulo); nunca só cor.
- "Carregar mais" abaixo da tabela, com a quantidade nova anunciada numa região `role="status"`.

**Aparência:** borda `var(--canal-border)` em volta da região, raio `mat-sys-corner-small`; células com padding
`space-050` `space-075` (na tabela de denúncias da caixa e da triagem, com nove colunas, `space-050` nos dois sentidos,
para caber a 1366 px ao lado do menu) e divisória `var(--canal-border)`; cabeçalho em `mat-sys-title-small` (pode quebrar linha) sobre
`mat-sys-surface-container`; corpo em `mat-sys-body-medium`; datas e protocolo sem quebra de linha.

**Não** use linha inteira clicável, ícone sem texto nem cor como único sinal de estado.
