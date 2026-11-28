# ConfirmDialog

Confirmação do próprio app, no lugar de `window.confirm`: devolve `true` só quando a pessoa confirma.

**Uso:** `inject(ConfirmDialog).open({ title, message, confirmLabel, cancelLabel })` → `Observable<boolean>` (`@canal/shared`). Cancelar, Esc ou clique fora devolvem `false`.

**O consumidor fornece:** os quatro textos. O título é uma pergunta; a mensagem diz a consequência; os botões dizem o que fazem ("Sair" / "Ficar", "Concluir" / "Voltar"), nunca "OK" / "Cancelar".

**Aparência (Material 3):** fundo `mat-sys-surface`, raio `mat-sys-corner-extra-large` (28px), largura 280–560px, título em `mat-sys-headline-small`, texto em `mat-sys-body-medium` com `mat-sys-on-surface-variant`. Ações à direita: cancelar como `mat-button` (texto), confirmar como `mat-flat-button`.

**Acessibilidade:** `role="alertdialog"`, o foco vai para o primeiro elemento focável (o botão de cancelar, como no exemplo) e volta para onde estava ao fechar.

**Use** antes de algo que não tem volta (sair da tela do protocolo, concluir uma denúncia).
