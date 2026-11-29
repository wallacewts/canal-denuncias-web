# Contrato da tela: Relatórios (`/relatorios`)

Componente `ReportingPage` (substitui o placeholder, mesmo arquivo e nome). Rota já protegida por `dashboard.read`.

## Estrutura (ordem na página)

1. `lib-page-header` "Relatórios" com a frase "Números agregados do canal, sem dados de nenhuma denúncia. Grupos com
   menos de 3 denúncias aparecem como \"Menos de 3\"."
2. **Período** (`app-reporting-period-form`): "Data inicial" e "Data final" (`input type="date"` com `matInput`),
   botão "Aplicar período" (`mat-flat-button`); erros em `lib-form-field-error`:
   - vazia ou inválida: "Informe uma data válida.";
   - início depois do fim: "A data inicial precisa ser igual ou anterior à final.";
   - mais de 366 dias: "Escolha um período de até 366 dias.".
     Aplicar navega para `/relatorios?from=AAAA-MM-DD&to=AAAA-MM-DD`. Ao lado, "Exportar CSV" (`mat-stroked-button`).
3. **Indicadores** (`app-reporting-summary`), título `h2` "Indicadores de dd/MM/aaaa a dd/MM/aaaa":
   - destaques (`dl`): "Denúncias recebidas" (total), "Vencidas agora", "Mediana até a triagem", "Mediana até o
     encerramento" (com "em N denúncias" da amostra, ou "Sem dados suficientes no período");
   - quatro tabelas (padrão Tabela de dados, `caption` visível): "Por status", "Por categoria", "Por tipo de
     denunciante", "Por desfecho"; colunas "Grupo" e "Denúncias"; a ordem é a da API;
   - vazio (`total === 0`): `lib-empty-state` "Nenhuma denúncia recebida neste período" com "Escolha outro período.";
   - falha: "Não foi possível carregar os indicadores." com "Tentar de novo".
4. **Série mensal** (`app-monthly-chart`), título `h2` "Recebidas e encerradas por mês":
   - legenda em HTML: amostra + "Recebidas" e amostra + "Encerradas";
   - `svg` com `role="img"`, `aria-labelledby` → `title` ("Recebidas e encerradas por mês") e `desc` ("De dez/2025 a
     nov/2026. Os números estão na tabela a seguir."); por mês, duas barras (`rect` com classes `bar received` e
     `bar closed`), o valor em `text` acima de cada barra ("<3" sem barra para suprimido, explicado na legenda "<3 = menos de 3 denúncias") e o rótulo do mês;
   - região do gráfico com `role="region"`, `aria-label`, `tabindex="0"` e rolagem horizontal própria;
   - tabela "Recebidas e encerradas por mês (números)" com "Mês", "Recebidas", "Encerradas";
   - falha: "Não foi possível carregar a série mensal." com "Tentar de novo".
5. Região `role="status"` (anúncios): "Arquivo exportado.".

## Regras

- Nenhuma conta sobre agregados: os números vêm só da resposta; `countText` para toda célula.
- Gráfico: sem atributo `style`, sem `innerHTML`, sem biblioteca; cores por classe com `var(--mat-sys-primary)` e
  `var(--mat-sys-tertiary)`; texto em `var(--mat-sys-on-surface)`; eixo em `var(--canal-border)`.
- Exportação: período aplicado (o da URL), nunca o rascunho; `downloadFile('indicadores-FROM-a-TO.csv', blob)`;
  durante, botão `disabled` com "Exportando…"; 400 → "O período não foi aceito. Revise as datas e tente de novo.";
  outros → "Não foi possível exportar. Tente de novo em alguns minutos." (em `role="alert"`, perto do botão).
- Série: sempre `months=12`, independente do período.
- Título da página fixo ("Relatórios | Backoffice"); nada de período no título.

## Erros

- Indicadores: `API_CALLER_HANDLES` `[400]` (400 → mensagem do período recusado no lugar do bloco); 5xx e rede pelo
  `errorInterceptor` + frase do bloco. Série: 5xx e rede iguais. 401 e 403 globais.
