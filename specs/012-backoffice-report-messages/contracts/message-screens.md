# Contrato: telas (mensagens, filtro por categoria, bloqueio)

Rotas sem mudança (`/denuncias`, `/denuncias/:id`, títulos fixos, sem protocolo). Nenhum parâmetro novo de URL além de
`categoryId` na caixa.

## Aba "Mensagens" (`MessagesPanel`, `data-testid="messages"`)

Posição: segunda aba do detalhe (Relato, **Mensagens**, Notas internas, Linha do tempo, Conflitos de interesse).

- `h2` "Conversa com o denunciante" e, ao lado, `mat-stroked-button` "Atualizar" (`aria-busy` durante a busca).
- Estados: "Carregando as mensagens…"; erro "Não foi possível carregar as mensagens." com "Tentar de novo"; vazia
  "Nenhuma mensagem ainda.".
- Lista `ol` (`data-testid="message-item"`), da mais antiga para a mais nova: meta (`mat-sys-body-small`) com autor em
  negrito (nome da pessoa da equipe ou "Denunciante") · data e hora exatas e, nas da equipe, " · Lida pelo denunciante"
  ou " · Ainda não lida pelo denunciante"; texto em `pre-wrap`. Mensagens da equipe em `mat-sys-surface-container`.
- "Carregar mais" e "Não foi possível carregar mais mensagens." com "Tentar de novo".
- Formulário (só `reports.treat` e não encerrada): aviso "O denunciante vê a mensagem como "Equipe de apuração", sem o seu
  nome."; `textarea` "Nova mensagem" com contador "N de 5.000 caracteres" e erros "Escreva a mensagem." / "Use no máximo
  5.000 caracteres."; recusa em `role="alert"`; `mat-flat-button` "Enviar mensagem".
- Encerrada (sem rascunho recusado): "Esta denúncia foi encerrada. A conversa fica disponível para leitura." (só para
  quem trata; o DPO não vê nada no lugar do campo).
- Anúncios (`role="status"`, `data-testid="messages-announcer"`): "Nenhuma mensagem nova." / "1 mensagem nova." / "N
  mensagens novas."; "N mensagens carregadas."; "A conversa recomeçou do início.". O envio aceito é anunciado pela
  página: "Mensagem enviada." (`data-testid="announcer"`).
- Recusas do envio: 400 "A mensagem não foi aceita. Revise o texto e tente de novo."; 409 `REPORT_CLOSED` "A denúncia foi
  encerrada e a mensagem não foi enviada. O texto que você escreveu continua no campo." (botão desligado).

## Caixa: filtro "Categoria"

- `mat-form-field` com `select matNativeControl id="filter-category"`, rótulo "Categoria", entre Status e Prioridade.
- Opções: "Todas"; categorias na ordem da API (`nome` ou `nome (desativada)`); "Categoria não encontrada" (selecionada)
  quando o endereço traz UUID fora da lista.
- Carregando: desabilitado. Falha: desabilitado, `mat-hint` "Não foi possível carregar as categorias.".
- Query `categoryId=<uuid>`; "Limpar filtros" retira; a volta do detalhe mantém.

## Diálogo "Bloquear pessoa" (ajuste da 008)

- Lista das pessoas bloqueáveis (rádio): "Nome · Perfil, Perfil" (`roleLabels`).
- Textos: "Carregando as pessoas…", "Não foi possível carregar as pessoas.", "Nenhuma pessoa para bloquear nesta
  denúncia.".
- Avisos (`--canal-warning-*`): responsável ("{nome} é a responsável. A atribuição será desfeita.") e quem está logada
  ("Você perde o acesso a esta denúncia na hora.").

## Ganchos de teste

`data-testid`: `messages`, `message-item`, `messages-announcer`, `report-filters` (já existe), `announcer`.
