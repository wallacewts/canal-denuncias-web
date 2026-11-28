# MessageThread

Troca de mensagens entre o denunciante e a equipe no acompanhamento: a equipe aparece só como "Equipe de apuração", com data sem hora, e novas mensagens chegam só pelo botão "Atualizar".

**Onde:** `app-tracking-messages` no portal (padrão de tela).

**Estrutura:** título "Mensagens" com "Atualizar" (`mat-stroked-button`) ao lado; linha `aria-live="polite"` com "Nenhuma mensagem nova" ou "N mensagens novas"; lista em ordem, cada item com autor ("Você" ou "Equipe de apuração") · data (`portalDate`) e o texto; campo "Sua mensagem" (`appSensitiveInput` com correção ortográfica, `FormFieldError`, dica "Restam N caracteres", máximo de 5.000); "Enviar mensagem" (`mat-flat-button`), protegido contra clique duplo.

**Aparência:** cartões com padding `space-075` `space-100`, borda 1px `mat-sys-outline-variant`, raio 8px; as mensagens da equipe em `mat-sys-surface-container`. Meta em `mat-sys-body-small`. O texto é exibido por interpolação (`pre-wrap`), nunca como HTML.

**Contraste:** a borda `mat-sys-outline-variant` não chega a 3:1 (1,62:1 no claro); é decorativa, quem separa os cartões é o espaço e o fundo.

**Encerrada:** sem campo de resposta, com "Esta denúncia foi encerrada. Você ainda pode ler as mensagens, mas não pode enviar novas." Os textos do preview são fictícios.
