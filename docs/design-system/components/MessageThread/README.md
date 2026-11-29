# MessageThread

Troca de mensagens entre o denunciante e a equipe no acompanhamento: a equipe aparece só como "Equipe de apuração", com data sem hora, e novas mensagens chegam só pelo botão "Atualizar".

**Onde:** `app-tracking-messages` no portal (padrão de tela).

**Estrutura:** título "Mensagens" com "Atualizar" (`mat-stroked-button`) ao lado; linha `aria-live="polite"` com "Nenhuma mensagem nova" ou "N mensagens novas"; lista em ordem, cada item com autor ("Você" ou "Equipe de apuração") · data (`portalDate`) e o texto; campo "Sua mensagem" (`appSensitiveInput` com correção ortográfica, `FormFieldError`, contador `CharCounter` "N / 5.000"); "Enviar mensagem" (`mat-flat-button` na `FormActions`, largura automática), protegido contra clique duplo. Título com `PageSection` e "Atualizar" nas ações da seção (feature 018).

**Aparência:** cartões com padding `space-075` `space-100`, borda 1px `canal-border`, raio `mat-sys-corner-small` (8px); as mensagens da equipe em `mat-sys-surface-container`. Meta em `mat-sys-body-small`. O texto é exibido por interpolação (`pre-wrap`), nunca como HTML.

**Contraste:** a borda `canal-border` passa de 3:1 sobre a página e sobre o fundo das mensagens da equipe nos dois esquemas (≥3,85:1 sobre `mat-sys-surface-container`), medida pelo e2e `design-tokens.spec.ts`.

**Encerrada:** sem campo de resposta, com "Esta denúncia foi encerrada. Você ainda pode ler as mensagens, mas não pode enviar novas." Os textos do preview são fictícios.

**Mensagens indisponíveis:** quando as mensagens não podem ser carregadas, o andamento continua na tela e a seção mostra "Não foi possível carregar as mensagens agora. Tente de novo em alguns minutos.", sem o campo de resposta; "Atualizar" tenta de novo.

**Falha no envio:** o rascunho nunca se perde. Os avisos ficam no formulário, em `role="alert"` (texto `mat-sys-error`, peso 700, como na consulta), acima de "Enviar mensagem":

| Situação                                  | Texto                                                                                                                                    |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Texto recusado (400)                      | A mensagem não foi aceita. Revise o texto e tente de novo.                                                                               |
| Limite de mensagens (409)                 | Você chegou ao limite de mensagens desta denúncia e não pode enviar novas. As respostas da equipe de apuração continuam aparecendo aqui. |
| Muitas mensagens (429, com `Retry-After`) | Muitas mensagens em pouco tempo. Aguarde N minutos e tente de novo.                                                                      |
| Denúncia encerrada (409)                  | Sua mensagem não foi enviada porque a denúncia foi encerrada. O texto que você escreveu continua abaixo.                                 |

Na denúncia encerrada pelo envio, o campo de resposta some (como em **Encerrada**) e o texto não enviado fica num campo só para leitura, "Mensagem não enviada". Erro do servidor (503) usa a mensagem padrão (snackbar), com o texto mantido no campo.

**Anexos (PTRK-03, feature 014):** o formulário tem o `AttachmentPicker` abaixo do campo. Com texto, "Enviar mensagem"
envia a mensagem e depois cada anexo, ligado a ela; sem texto, o botão vira "Enviar anexos" e os anexos vão sozinhos. O
status anuncia "Enviando os anexos: N de M."; os recusados ficam na lista com "Não enviado: <motivo>" e a nova tentativa
não reenvia a mensagem. Em "Aguardando sua resposta", com arquivos e sem texto: "O anexo sozinho não conta como resposta.
Para responder à equipe, escreva uma mensagem." Cada mensagem mostra os anexos ligados a ela ("Anexos da mensagem", com
"Baixar <nome>"). Depois das mensagens, a seção "Anexos" lista todos, em ordem de envio: nome, "Você" ou "Equipe de
apuração" · data · tipo ("PDF", "Imagem PNG", "Imagem JPEG", "Texto") · tamanho, e "Baixar <nome>"; vazia, "Ainda não
há anexos."; sem a lista, "Não foi possível carregar os anexos agora."; falha do download, "Não foi possível baixar o
arquivo agora. Tente de novo." (`role="alert"`, na própria seção). Denúncia encerrada: lista e download, sem envio.
