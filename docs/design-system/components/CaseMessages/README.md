# CaseMessages (Mensagens do detalhe)

Aba "Mensagens" do detalhe da denúncia no backoffice (feature 012, BREP-04): a conversa da equipe com o denunciante.
É o lado da equipe do `MessageThread` do portal, com a mesma aparência de cartão e outra voz.

**Onde:** `app-messages-panel` (backoffice). Não é componente da lib.

**Estrutura:**

- Título "Conversa com o denunciante" (`mat-sys-title-medium`) e, ao lado, "Atualizar" (`mat-stroked-button`), que
  busca a conversa de novo e anuncia "N mensagens novas." (ou "Nenhuma mensagem nova.") em `role="status"`.
- Lista ordenada (`ol`) da mais antiga para a mais nova; cada mensagem num cartão com borda `canal-border` e raio
  `mat-sys-corner-small`, as da equipe sobre `mat-sys-surface-container`. Meta em `mat-sys-body-small` com
  `mat-sys-on-surface-variant`: autor em negrito (o nome da pessoa da equipe, ou "Denunciante"), data e hora exatas
  (`staffDateTime`) e, só nas da equipe, "Lida pelo denunciante" ou "Ainda não lida pelo denunciante". Texto com quebras
  preservadas (`pre-wrap`, interpolado, nunca marcação).
- "Carregar mais" pelo cursor da API, com a quantidade nova anunciada.
- Campo de envio, só para quem trata a denúncia não encerrada (o DPO só lê, D20): aviso numa faixa com borda
  `canal-border` sobre `mat-sys-surface-container`, "O denunciante vê a mensagem como "Equipe de apuração", sem o seu
  nome."; `textarea` "Nova mensagem" com contador `CharCounter` "N / 5.000" (sem `maxlength`) e `FormFieldError`;
  "Enviar mensagem" (`mat-flat-button`), protegido contra clique duplo. O envio é anunciado pela página ("Mensagem
  enviada.") e o bloco da tratativa é atualizado com o estado do caso lido de novo.
- Encerrada: "Esta denúncia foi encerrada. A conversa fica disponível para leitura." no lugar do campo.

**Recusas** (rascunho sempre mantido, em `role="alert"`, texto `mat-sys-error` em negrito):

| Situação                 | Texto                                                                                               |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| Texto recusado (400)     | A mensagem não foi aceita. Revise o texto e tente de novo.                                          |
| Denúncia encerrada (409) | A denúncia foi encerrada e a mensagem não foi enviada. O texto que você escreveu continua no campo. |

Erro do servidor (503) usa a mensagem padrão (snackbar), com o texto mantido no campo.

**Não** mostre mensagens em notificação, título ou URL: o texto fica só na memória da aba, e a conversa só é buscada
quando a aba abre (cada leitura entra na trilha de auditoria e marca como lidas as mensagens do denunciante para quem
trata).
