# ProtocolReceipt

Tela "Protocolo gerado": mostra protocolo e chave **uma única vez**, com aviso de que não há recuperação, opções de copiar e baixar e um aceite antes de concluir.

**Onde:** `app-protocol-issued-page` no portal (padrão de tela). Os dados vêm só da memória; recarregar, sair ou concluir apaga os dois.

**Estrutura, nesta ordem:** `PageHeader` "Protocolo gerado"; aviso (`Notice` de atenção) com a primeira frase em negrito ("Esta é a única vez que a chave aparece."), largura `width-reading`; a lista em `DataList`; os botões em `FormActions`; lista Protocolo / Chave de acompanhamento / Recebida em (`portalDate`); três `mat-stroked-button` (Copiar protocolo, Copiar chave, Baixar comprovante (.txt)); linha `role="status"` com o resultado da cópia; checkbox "Guardei o protocolo e a chave"; `mat-flat-button` "Concluir", desabilitado até o aceite.

**Aparência:** valores em `protocolo-valor` (title-medium em `monospace`, `user-select: all`, quebra em qualquer ponto); termos em peso 700.

**Comportamento:** se a cópia falhar, o status orienta "Não foi possível copiar automaticamente: selecione o texto e copie." Sair antes de concluir abre o `ConfirmDialog` "Sair sem guardar?". O arquivo baixado tem nome fixo, sem protocolo nem chave. Nada aparece na URL, no título ou no console.

**Anexos (PNEW-07, feature 014):** quando a pessoa escolheu anexos, eles são enviados depois do 201, um por vez, com a
credencial aberta pelo próprio portal, e a seção "Anexos" aparece abaixo do status da cópia: lista "Envio dos anexos"
(cada item com borda `canal-border`: nome, tamanho e a situação "Aguardando", "Enviando…" com `mat-progress-bar`
indeterminado, "Enviado" ou "Não enviado: <motivo>", em `mat-sys-error` peso 700, com os textos do `AttachmentPicker`);
linha `role="status"` ("Enviando os anexos: N de M.", "Todos os anexos foram enviados." ou "N anexos não foram
enviados."); com falha, `role="alert"`: "Os anexos não enviados podem ser enviados pelo acompanhamento: consulte a
denúncia com o protocolo e a chave." O protocolo e a chave aparecem antes e independentemente do envio. Concluir ou sair
durante o envio abre o `ConfirmDialog` "Sair antes de terminar o envio dos anexos?".

Os valores do preview são fictícios.
