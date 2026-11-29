# FormActions (Barra de ações de formulário)

Botões no fim de um formulário ou de uma etapa (feature 018, D4).

**Seletor:** `<lib-form-actions>` (`@canal/shared`), com os botões projetados.

**Aparência:** linha com quebra, gap `space-075` `space-100`, `space-150` acima; botões com largura automática. Abaixo
de 600 px (`breakpoint-narrow`), cada botão ocupa a largura disponível (`flex: 1 1 auto`). Uma ação principal
(`mat-flat-button`) por barra; "Voltar" (`mat-button`) antes dela.

**Onde:** etapas do envio, revisão, protocolo, consulta, acompanhamento, página inicial e não encontrada, entrada e
primeiro acesso do backoffice, formulários das abas do detalhe. Diálogos continuam com `mat-dialog-actions`.

**Não** deixe o botão como item de um formulário em `display: grid` (ele estica até a largura do formulário).
