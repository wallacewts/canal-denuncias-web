# Painel e relatórios agregados: decisões

Feature 017 do front (BRPT-01 a BRPT-04), sobre a caixa (REP-03) e os indicadores da API (REPT-01 a REPT-03, feature
020 da API, contrato em `canal-denuncias-api/specs/020-reporting-indicators/contracts/relatorios-api.md`).

## Painel: contagem com uma página da caixa

- A caixa não devolve total. Cada cartão consulta uma página de até 100 itens (`limit=100`, o máximo do contrato) e
  mostra `items.length`; com próxima página, "100 ou mais".
- As vencidas das atribuídas saem da mesma página pelo campo `overdue` da API (a caixa ordena as vencidas primeiro):
  exatas até 100. O front não calcula prazo nem escopo.
- Os cartões seguem só as permissões do `/me` (`reports.treat`, `reports.triage`, `dashboard.read`). Sem nenhuma, o
  painel não chama a API. Cada abertura do painel faz até 3 leituras da caixa (cada uma registrada pela API).
- Os itens da página só são contados e descartados: nenhum protocolo, categoria ou nome vai para a tela.

## Supressão sem contas no front

- Toda contagem dos indicadores pode vir como `"<3"` (grupos de 1 ou 2 denúncias). A tela mostra "Menos de 3" e nunca
  soma, subtrai nem calcula percentual sobre agregados (teste unitário compara os números do DOM com os da resposta).
- A API aceita o risco residual de diferenciação (o total menos a soma dos grupos visíveis); a tela mostra o total que
  a API devolve, mas não faz essa conta.

## Gráfico em SVG próprio (divergência do backlog)

- O backlog (BRPT-03) pedia "gráfico com biblioteca empacotada no bundle e compatível com a CSP estrita e Trusted
  Types". A série tem 12 meses × 2 valores; um SVG no template do Angular cumpre o objetivo do critério (empacotado,
  sem estilo inline, sem sink de Trusted Types) sem dependência nova (constituição, VIII).
- Bibliotecas comuns (Chart.js, ECharts) desenham em canvas sem texto acessível ou injetam estilo inline, e somariam
  dezenas de kB ao chunk.
- O gráfico usa só atributos SVG (`x`, `y`, `height`) e classes com tokens; valor em texto em cada barra, legenda em
  HTML, `role="img"` com título e descrição e a tabela dos mesmos números logo abaixo. Mês suprimido não tem barra.
- A fixture `privacyGuards` do e2e falha em qualquer violação de CSP ou Trusted Types na tela.

## Percentual dentro do prazo (fora do contrato)

- A BRPT-02 pedia o percentual dentro do SLA. A API não o entrega (não há registro do cumprimento do prazo por etapa;
  decisão do usuário na feature 020 da API). A tela mostra as vencidas e as medianas até a triagem e até o
  encerramento; o percentual precisa de uma tarefa própria na API.

## Exportação

- CSV pela função gerada, como `Blob`, entregue por `downloadFile` (`@canal/shared/files`) com o nome
  `indicadores-AAAA-MM-DD-a-AAAA-MM-DD.csv` (o mesmo da API). O período vai só na requisição à API; a exportação usa
  o período aplicado (o da URL), nunca o rascunho dos campos.
