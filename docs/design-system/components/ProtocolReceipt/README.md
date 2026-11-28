# ProtocolReceipt

Tela "Protocolo gerado": mostra protocolo e chave **uma única vez**, com aviso de que não há recuperação, opções de copiar e baixar e um aceite antes de concluir.

**Onde:** `app-protocol-issued-page` no portal (padrão de tela). Os dados vêm só da memória; recarregar, sair ou concluir apaga os dois.

**Estrutura, nesta ordem:** `PageHeader` "Protocolo gerado"; aviso com a primeira frase em negrito ("Esta é a única vez que a chave aparece."), largura `width-reading`; lista Protocolo / Chave de acompanhamento / Recebida em (`portalDate`); três `mat-stroked-button` (Copiar protocolo, Copiar chave, Baixar comprovante (.txt)); linha `role="status"` com o resultado da cópia; checkbox "Guardei o protocolo e a chave"; `mat-flat-button` "Concluir", desabilitado até o aceite.

**Aparência:** valores em `protocolo-valor` (title-medium em `monospace`, `user-select: all`, quebra em qualquer ponto); termos em peso 700.

**Comportamento:** se a cópia falhar, o status orienta "Não foi possível copiar automaticamente: selecione o texto e copie." Sair antes de concluir abre o `ConfirmDialog` "Sair sem guardar?". O arquivo baixado tem nome fixo, sem protocolo nem chave. Nada aparece na URL, no título ou no console.

Os valores do preview são fictícios.
