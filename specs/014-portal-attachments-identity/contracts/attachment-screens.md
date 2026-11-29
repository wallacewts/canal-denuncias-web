# Contrato de tela: anexos e identificação no portal

Textos fixos (português simples). Nenhum anúncio de leitor de tela fora da própria lista leva o nome do arquivo; nada
disso vai para URL, título, notificação ou console.

## Etapa "Anexos" (`/nova-denuncia/anexos`, etapa 5 de 7)

- Título "Anexos"; subtítulo "Opcional. Envie documentos ou imagens que ajudem a apurar o caso."
- Aviso (bloco de atenção, `--canal-warning-*`): "Os metadados dos arquivos (autor, localização, aparelho) são removidos
  no servidor antes de guardar. Mesmo assim, confira o conteúdo antes de enviar: o arquivo em si pode identificar você."
- Regras: "Até 5 arquivos, de até 10 MB cada, em PDF, PNG, JPEG ou texto (.txt)."
- Botão "Escolher arquivos" (`mat-stroked-button`, abre o `<input type="file" multiple>` escondido com `accept`);
  desabilitado com 5 arquivos, com "Você chegou ao limite de 5 arquivos."
- Lista (`<ul aria-label="Arquivos escolhidos">`): nome (quebra de linha), tamanho legível ("1,2 MB", "350 KB") e
  "Remover <nome>" (`mat-button`); ao remover, o foco vai para o próximo "Remover" ou para "Escolher arquivos".
- Anúncio (`role="status"`): "N arquivo(s) adicionado(s)." e, para cada recusado, numa lista `role="alert"`:
  "<nome>: tipo não aceito. Use PDF, PNG, JPEG ou texto." / "<nome>: o arquivo está vazio." / "<nome>: passa de 10
  MB." / "<nome>: não cabe, o limite é de 5 arquivos."
- Ações: "Voltar" (envolvidos) e "Continuar" (identificação).

## Etapa "Identificação" (`/nova-denuncia/identificacao`, etapa 6 de 7)

- Título "Identificação"; subtítulo "Opcional. Você pode enviar a denúncia sem se identificar."
- Texto: "Se você se identificar, seus dados ficam lacrados, guardados separados do relato. Só são revelados quando
  alguém da equipe pede com uma justificativa e outra pessoa aprova. Toda revelação fica registrada na trilha de
  auditoria."
- Grupo de opções (legenda "Você quer se identificar?"): "Não quero me identificar" (padrão) e "Quero me identificar".
- Com "Quero me identificar": "Nome" (obrigatório), "Cargo" e "Contato" (dica: "E-mail ou telefone, se quiser
  retorno."), cada um com contador "N de 200 caracteres" e erros: "Informe o seu nome." / "Use no máximo 200
  caracteres." / "Não use só espaços."; campos com `appSensitiveInput`.
- Ações: "Voltar" (anexos) e "Continuar" (revisão).

## Revisão (etapa 7 de 7)

- Seção "Anexos": "Nenhum arquivo." ou "N arquivo(s)" + lista de nomes e tamanhos; link "Editar anexos". Quando há
  arquivos: "Os arquivos são enviados logo depois da denúncia."
- Seção "Identificação": "Você não quer se identificar." ou "Você se identificou." + nome, cargo e contato informados;
  link "Editar identificação".
- 503 `IDENTITY_SERVICE_UNAVAILABLE`: "Não foi possível guardar a sua identificação agora, e nada foi enviado. O seu
  rascunho continua aqui: tente de novo mais tarde ou edite a identificação para enviar sem se identificar."

## Tela do protocolo

- Depois do protocolo, da chave e dos botões de copiar e baixar, quando houve anexos: seção "Anexos" com a lista
  (`aria-label="Envio dos anexos"`): nome, tamanho e situação — "Aguardando", "Enviando…" (com `mat-progress-bar`
  indeterminado), "Enviado" ou "Não enviado: <motivo>". Anúncio `role="status"`: "Enviando os anexos: N de M." e no fim
  "Todos os anexos foram enviados." ou "N anexo(s) não foram enviados."
- Com falha (`role="alert"`): "Os anexos não enviados podem ser enviados pelo acompanhamento: consulte a denúncia com o
  protocolo e a chave."
- "Concluir" ou sair com envio em andamento: confirmação "Sair antes de terminar o envio dos anexos?" / "Os anexos que
  ainda não foram enviados serão descartados. Você pode enviá-los depois pelo acompanhamento." / "Sair" / "Ficar".

## Acompanhamento

- Seção "Anexos" (depois das mensagens): lista com nome, "Você" ou "Equipe de apuração", data (`portalDate`), tipo
  ("PDF", "Imagem PNG", "Imagem JPEG", "Texto") e tamanho, e "Baixar <nome>". Vazia: "Ainda não há anexos." Falha da
  lista: "Não foi possível carregar os anexos agora." Falha do download: "Não foi possível baixar o arquivo agora. Tente
  de novo."
- Cada mensagem mostra "Anexos: <nome> (Baixar)" para os anexos ligados a ela.
- Formulário: o `AttachmentPicker` (mesmo aviso e regras do wizard, sem o limite total da denúncia) abaixo do campo da
  mensagem; botão "Enviar" habilita com texto válido ou arquivos; status "Enviando a mensagem…" e "Enviando os anexos: N
  de M."; recusados ficam com "Não enviado: <motivo>" e "Remover". Em "Aguardando sua resposta", com arquivos e sem texto:
  "O anexo sozinho não conta como resposta. Para responder à equipe, escreva uma mensagem."
- Encerrada: sem o `AttachmentPicker`.

## Motivos das recusas

Os textos da tabela R5 de `research.md`, iguais no wizard e no acompanhamento.
