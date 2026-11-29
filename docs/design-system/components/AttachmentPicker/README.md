# AttachmentPicker

Escolha de anexos do denunciante no portal: aviso de metadados, regras, botão "Escolher arquivos", lista com "Remover"
e as recusas anunciadas. Usado na etapa "Anexos" do wizard e no formulário de mensagem do acompanhamento.

**Onde:** `app-attachment-picker` (`features/attachments/` do portal, padrão de tela, não exportado pela lib). Também o
andamento do envio na tela do protocolo (ver `ProtocolReceipt`) e a seção "Anexos" do acompanhamento (ver
`MessageThread`).

**Estrutura, nesta ordem:** aviso (`Notice` de atenção desde a feature 018; `--canal-warning-container` / `--canal-on-warning-container`, borda `canal-border`,
raio `mat-sys-corner-small`, largura `width-reading`): "Os metadados dos arquivos (autor, localização, aparelho) são
removidos no servidor antes de guardar. Mesmo assim, confira o conteúdo antes de enviar: o arquivo em si pode identificar
você."; regra em `.hint` ("Até 5 arquivos, de até 10 MB cada, em PDF, PNG, JPEG ou texto (.txt)."); `mat-stroked-button`
"Escolher arquivos" (aciona o `<input type="file" multiple>` escondido, com `accept`), desabilitado no limite com "Você
chegou ao limite de 5 arquivos."; lista "Arquivos escolhidos" (cada item com borda `canal-border`: nome em peso 500,
quebrando em qualquer ponto, tamanho em `mat-sys-body-small`, e `mat-button` "Remover <nome>"); linha `role="status"`
("2 arquivos adicionados.", "Arquivo removido."); recusas numa lista dentro de um contêiner `role="alert"` (texto `mat-sys-error`, peso 700):
"<nome>: tipo não aceito. Use PDF, PNG, JPEG ou texto." / "<nome>: o arquivo está vazio." / "<nome>: passa de 10 MB." /
"<nome>: não cabe, o limite é de 5 arquivos."

**Recusas da API** (no item, "Não enviado: <motivo>", mesmos textos no wizard e no acompanhamento):

| Situação                       | Texto                                                                                  |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| Tipo detectado (415)           | O conteúdo do arquivo não é PDF, PNG, JPEG ou texto (ou é um PDF protegido por senha). |
| Vírus (422)                    | O antivírus encontrou uma ameaça neste arquivo, e ele não foi guardado.                |
| Tamanho (413, da API ou proxy) | O arquivo passa de 10 MB.                                                              |
| Vazio (400)                    | O arquivo está vazio.                                                                  |
| Envio inválido (400)           | O arquivo não pôde ser recebido. Tente de novo.                                        |
| Limite da denúncia (409)       | A denúncia já tem o máximo de N anexos.                                                |
| Encerrada (409)                | A denúncia foi encerrada e não aceita novos anexos.                                    |
| Muitas tentativas (429)        | Muitos anexos em pouco tempo. Aguarde N minutos e tente de novo.                       |
| Recebimento ocupado (503)      | O canal está recebendo muitos arquivos agora. Tente de novo em instantes.              |
| Antivírus indisponível (503)   | A verificação de vírus está indisponível agora. Tente de novo mais tarde.              |
| Outras falhas                  | Não foi possível enviar o arquivo agora.                                               |

**Comportamento:** remover leva o foco ao próximo "Remover" (ou ao anterior, ou a "Escolher arquivos"). Durante o envio,
a lista trava. Os nomes só aparecem como texto na tela, nunca em URL, título, anúncio fora da lista ou console. A API
guarda o arquivo do denunciante como `anexo-N.ext`, e é esse o nome mostrado depois do envio e usado no download.

Os nomes do preview são fictícios.
