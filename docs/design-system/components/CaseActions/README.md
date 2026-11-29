# CaseActions (Bloco da tratativa)

Padrão de tela do detalhe da denúncia no backoffice (feature 008): o estado do caso e as ações que a pessoa pode usar
agora. Painel com borda `var(--canal-border)`, raio `mat-sys-corner-small`, fundo `mat-sys-surface-container-low` e padding `space-100` `space-125` (feature 018, D3): numa coluna à esquerda das abas (2/7 da área) quando a área do detalhe tem 66rem ou mais, e acima das abas, compacto, abaixo disso. As sete abas usam o espaçamento compacto do canal e não paginam em telas de 1024 px ou mais.

**Onde:** `app-case-actions` (backoffice). Não é componente da lib.

**Estrutura:**

- `section` com `h2` "Tratativa" (`tabindex="-1"`, recebe o foco quando o botão usado some) e uma `DataList` em grade (`layout="grid"`, cada par num `div`): Status
  (`StatusChip`), Desfecho, Responsável, Prioridade, Prazo, Prazo de resposta do denunciante, Encerrada em e Expurgo
  previsto em, cada um só quando existe.
- Grupo "Mudar status" (`role="group"` com `h3`): um botão por transição que a API devolve em `allowedTransitions`, na
  ordem dela. A tela nunca guarda a tabela de transições. O primeiro botão disponível é `mat-flat-button`; os demais,
  `mat-stroked-button`. O rótulo começa com verbo ("Iniciar triagem", "Encaminhar para apuração", "Concluir").
- **Ação indisponível** (condição pendente, `unmet`): botão desabilitado de verdade e, logo abaixo, o motivo em texto
  (`mat-sys-body-small`, `mat-sys-on-surface-variant`), ligado ao botão por `aria-describedby` ("Defina o responsável
  antes."). Código que a tela não conhece mostra "Falta cumprir uma condição antes desta mudança.".
- Grupo "Responsável e prioridade" só para quem tria (`reports.triage`) e só em denúncia aberta; "Declarar conflito de
  interesse" só para quem tria ou trata. O DPO não vê nenhum botão (D20).
- Mudanças anunciadas na região `role="status"` da página ("Status alterado para Em apuração.").

**Diálogo da transição:** título-pergunta ("Mudar para Concluída?"), "De {atual} para {destino}." e só os campos
exigidos. Desfecho em rádio dentro de `fieldset` com o aviso fixo "O denunciante verá o desfecho no acompanhamento."
(par de atenção `canal-warning-*`, borda `canal-border`). Justificativa em `textarea` com contador "N / 2.000" (sem `maxlength`). Recusa da API em `role="alert"`, com o texto digitado mantido. Botões "Voltar" e o verbo
da transição.

**Não** esconda uma ação só porque falta uma condição (a pessoa precisa saber o quê), nem decida ações pelo nome do
perfil.
