# MessageThread

Troca de mensagens entre o denunciante e a equipe no acompanhamento: a equipe aparece só como "Equipe de apuração", com data sem hora, e novas mensagens chegam só pelo botão "Atualizar".

**Onde:** `app-tracking-messages` no portal (padrão de tela).

**Estrutura:** título "Mensagens" com "Atualizar" (`mat-stroked-button`) ao lado; linha `aria-live="polite"` com "Nenhuma mensagem nova" ou "N mensagens novas"; lista em ordem, cada item com autor ("Você" ou "Equipe de apuração") · data (`portalDate`) e o texto; campo "Sua mensagem" (`appSensitiveInput` com correção ortográfica, `FormFieldError`, dica "Restam N caracteres", máximo de 5.000); "Enviar mensagem" (`mat-flat-button`), protegido contra clique duplo.

**Aparência:** cartões com padding `space-075` `space-100`, borda 1px `canal-border`, raio `mat-sys-corner-small` (8px); as mensagens da equipe em `mat-sys-surface-container`. Meta em `mat-sys-body-small`. O texto é exibido por interpolação (`pre-wrap`), nunca como HTML.

**Contraste:** a borda `canal-border` passa de 3:1 sobre a página e sobre o fundo das mensagens da equipe nos dois esquemas (≥3,85:1 sobre `mat-sys-surface-container`), medida pelo e2e `design-tokens.spec.ts`.

**Encerrada:** sem campo de resposta, com "Esta denúncia foi encerrada. Você ainda pode ler as mensagens, mas não pode enviar novas." Os textos do preview são fictícios.

**Mensagens indisponíveis:** quando as mensagens não podem ser carregadas (por exemplo, enquanto MSG-01 não existe na API), o andamento continua na tela e a seção mostra "Não foi possível carregar as mensagens agora. Tente de novo em alguns minutos.", sem o campo de resposta e sem snackbar; "Atualizar" tenta de novo.
