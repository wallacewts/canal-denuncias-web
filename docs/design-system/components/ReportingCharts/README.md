# ReportingCharts (Relatórios agregados)

Tela "Relatórios" do backoffice (feature 017, BRPT-02 a BRPT-04): período, destaques, tabelas de agregados, série
mensal em gráfico de barras com a tabela dos mesmos números e exportação CSV.

**Onde:** `app-reporting-page`, `app-reporting-period-form`, `app-reporting-summary` e `app-monthly-chart`
(backoffice). Não é componente da lib.

**Supressão:** a API devolve grupos de 1 ou 2 denúncias como `"<3"`. Na tabela e nos destaques, "Menos de 3"; no
gráfico, "<3" sem barra, explicado na legenda ("<3 = menos de 3 denúncias"). A tela nunca soma, subtrai nem calcula
percentual sobre agregados: mostra só os números da resposta.

- **Período:** dois `input type="date"` (`matInput`, `appearance="outline"`) e "Aplicar período" (`mat-flat-button`);
  erros em `FormFieldError`. "Exportar CSV" (`mat-stroked-button`) ao lado; durante, "Exportando…" e indisponível.
- **Destaques:** `dl` em grade, cada item com borda `var(--canal-border)`, raio `mat-sys-corner-small`, fundo
  `mat-sys-surface-container-low`; termo em `mat-sys-body-medium` `on-surface-variant`, valor em `mat-sys-title-large`,
  amostra da mediana em `mat-sys-body-small`.
- **Tabelas de agregados:** padrão `DataTable` (região rolável com `tabindex="0"`, `caption` visível, `th scope`),
  colunas "Grupo" e "Denúncias", em grade de até duas colunas.
- **Gráfico de barras (SVG próprio, sem biblioteca):** `svg role="img"` com `title` e `desc` (resumo e aviso de que a
  tabela traz os números); barras agrupadas por mês, recebidas em `mat-sys-primary` e encerradas em
  `mat-sys-tertiary`, por classe (nunca `style` inline); valor em texto acima de cada barra (`mat-sys-label-small`,
  `on-surface`); linha de base em `var(--canal-border)`; legenda em HTML com amostra e texto. A região rola na
  horizontal em telas estreitas (largura mínima 36rem), nunca a página. A tabela "Recebidas e encerradas por mês
  (números)" vem logo abaixo.

**Não** use biblioteca de gráficos que injete estilo ou desenhe em canvas, cor como único sinal da série, nem
número calculado no front.
