# IdentityStep

Etapa "Identificação" do wizard (PNEW-08): opcional, com "Não quero me identificar" marcada por padrão.

**Onde:** `app-identity-step` em `/nova-denuncia/identificacao` (etapa 6 de 7), padrão de tela do portal.

**Estrutura:** `PageHeader` "Identificação" com o subtítulo "Opcional. Você pode enviar a denúncia sem se identificar.";
texto com largura `width-reading`: "Se você se identificar, seus dados ficam lacrados, guardados separados do relato. Só
são revelados quando alguém da equipe pede com uma justificativa e outra pessoa aprova. Toda revelação fica registrada
na trilha de auditoria."; `fieldset` com a legenda "Você quer se identificar?" e dois `mat-radio-button` ("Não quero me
identificar", "Quero me identificar"); com a segunda opção, três `mat-form-field` outline (Nome, obrigatório; Cargo;
Contato, com a dica "E-mail ou telefone, se quiser retorno."), cada um com o contador `CharCounter` "N / 200" e
`appSensitiveInput`.

**Erros** (`mat-error`, foco no primeiro campo com erro ao continuar): "Informe o seu nome." / "Use no máximo 200
caracteres." / "Não use só espaços." Sem `maxlength`: o texto colado não é cortado.

**Comportamento:** voltar para "Não quero me identificar" apaga o que foi digitado. O envio só leva a identificação com
"Quero me identificar" (nome obrigatório pelo contrato da API; cargo e contato só se preenchidos). A revisão mostra "Você
não quer se identificar." ou "Você se identificou." com os dados. Se o serviço de identidade estiver indisponível, a
revisão mostra "Não foi possível guardar a sua identificação agora, e nada foi enviado. O seu rascunho continua aqui:
tente de novo mais tarde ou edite a identificação para enviar sem se identificar."

Os dados do preview são fictícios.
