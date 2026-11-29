# Attachments (Anexos do detalhe)

Aba "Anexos" do detalhe da denúncia no backoffice (feature 015, BREP-05): os arquivos guardados da denúncia, o download e
o envio de arquivos da equipe.

**Onde:** `app-attachments-panel` (backoffice). Não é componente da lib.

**Estrutura:**

- Título "Anexos da denúncia" (`mat-sys-title-medium`) e o aviso fixo numa faixa com borda `canal-border` sobre
  `mat-sys-surface-container`: "Só ficam guardados os arquivos aprovados pelo antivírus. Os recusados não entram na
  lista." (a API só guarda arquivos limpos; não há "resultado da varredura" por arquivo).
- Lista (`ul` com rótulo) em cartões com borda `canal-border` e raio `mat-sys-corner-small`: nome em negrito (quebra em
  qualquer ponto, sem rolagem horizontal), "Tipo · tamanho" ("PDF · 2,4 MB", base 1024, pt-BR), "Enviado por
  {Denunciante | nome da pessoa} em {data e hora exatas}" e "Veio com uma mensagem" quando houver, em
  `mat-sys-body-small` com `mat-sys-on-surface-variant`; "Baixar" (`mat-stroked-button`) com nome acessível "Baixar
  {nome}".
- Download por `Blob` com o nome da lista: o conteúdo nunca abre no app; anunciado "Download de {nome} iniciado.".
- Envio (só quem trata a denúncia aberta; o DPO só lê e baixa, D20): aviso "O arquivo fica só para a equipe; o
  denunciante não o vê. Aceitos: PDF, PNG, JPEG ou texto (.txt), até 10 MB." e "Enviar arquivo" (`mat-flat-button`), que
  abre o seletor. Durante o envio, "Enviando e verificando {nome}…" em `role="status"` e o botão desligado; aceito, o
  arquivo entra no fim da lista e "Arquivo {nome} enviado." é anunciado.
- Encerrada: "Esta denúncia foi encerrada e não aceita novos arquivos." no lugar do envio.

**Recusas** (`role="alert"`, texto `mat-sys-error` em negrito; a lista continua):

| Situação                      | Texto                                                                                         |
| ----------------------------- | --------------------------------------------------------------------------------------------- |
| Tipo (antes do envio)         | Este tipo de arquivo não é aceito. Envie PDF, PNG, JPEG ou texto (.txt).                      |
| Vazio                         | O arquivo está vazio. Escolha outro arquivo.                                                  |
| Acima do limite               | O arquivo passa do limite de 10 MB. Envie um arquivo menor.                                   |
| Tipo recusado pela API (415)  | O arquivo não é um PDF, PNG, JPEG ou texto aceito. PDF protegido por senha também é recusado. |
| Ameaça (422)                  | O antivírus encontrou uma ameaça neste arquivo. Ele não foi guardado.                         |
| Limite de anexos (409)        | Esta denúncia já tem o máximo de 50 anexos da equipe.                                         |
| Antivírus fora do ar (503)    | A verificação de antivírus está indisponível. Tente de novo em alguns minutos.                |
| Muitos envios (503)           | Há muitos arquivos sendo verificados agora. Tente de novo em alguns instantes.                |
| Outro erro do servidor        | Não foi possível enviar o arquivo agora. Tente de novo em alguns minutos.                     |
| Denúncia encerrada (409)      | A denúncia foi encerrada e não aceita novos arquivos. A tela foi atualizada.                  |
| Anexo sumiu no download (404) | Não foi possível baixar este anexo. A lista foi atualizada.                                   |

**Não** mostre prévia do arquivo nem link direto para a API: a lista só é buscada quando a aba abre (cada leitura e cada
download entram na trilha de auditoria).
