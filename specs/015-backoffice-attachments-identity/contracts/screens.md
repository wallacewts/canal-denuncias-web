# Contrato das telas: anexos, identidade e fila do DPO

## Detalhe da denúncia — abas

Ordem: Relato, Mensagens, **Anexos**, Notas internas, Linha do tempo, **Identidade** (só `hasIdentity` e
`identity.request`), Conflitos de interesse (só `reports.triage`). Índices calculados; cada painel recebe `active`.

### Aba "Anexos" (`data-testid="attachments"`)

- Título "Anexos da denúncia"; aviso fixo `data-testid="scan-notice"`: "Só ficam guardados os arquivos aprovados pelo
  antivírus. Os recusados não entram na lista."
- Vazia: "Nenhum anexo ainda." Erro: "Não foi possível carregar os anexos." + "Tentar de novo".
- Item `data-testid="attachment-item"`: nome; "{Tipo} · {tamanho}"; "Enviado por {Denunciante|nome} em {data}";
  "Veio com uma mensagem" (opcional); botão "Baixar" com `aria-label="Baixar {nome}"`.
- Envio (só `reports.treat` e não encerrada): aviso "O arquivo fica só para a equipe; o denunciante não o vê. Aceitos:
  PDF, PNG, JPEG ou texto (.txt), até 10 MB."; botão "Enviar arquivo"; durante o envio, status "Enviando e verificando
  {nome}…". Encerrada (com `reports.treat`): "Esta denúncia foi encerrada e não aceita novos arquivos."
- Anúncios (`data-testid="attachments-announcer"`), só das ações: "Download de {nome} iniciado.", "Arquivo {nome}
  enviado.". Recusas em `role="alert"` (`data-testid="attachment-refusal"`).

### Aba "Identidade" (`data-testid="identity"`)

- Pendente: "Aguardando a decisão do DPO." + "Você pediu em {data}." | "Outra pessoa da equipe pediu em {data}."
- Aprovado em vigor: aviso de auditoria; botão "Mostrar identidade"; `role="timer"` `data-testid="reveal-countdown"`:
  "A janela termina em {m} min {s} s."; identidade `data-testid="revealed-identity"` (`<dl>` Nome, Cargo, Contato).
- Livre: campo "Justificativa" (contador "{n} de 2.000 caracteres (mínimo 50)"), aviso de auditoria, "Enviar pedido".
  Erros: "Escreva a justificativa." / "A justificativa precisa ter pelo menos 50 caracteres." / "A justificativa pode
  ter até 2.000 caracteres."
- Histórico "Pedidos desta denúncia" (`data-testid="reveal-request"`): status, "Seu pedido" | "Pedido de outra pessoa",
  "Pedido em", "Decidido em", "Janela até".
- Anúncios (`data-testid="identity-announcer"`): "Pedido enviado. Aguarde a decisão do DPO.", "Identidade exibida.",
  "A janela de visualização terminou. A identidade foi retirada da tela." Nunca o nome revelado nem a justificativa.

## Rota `/identidade/pedidos` — "Pedidos de identidade"

- Menu: "Pedidos de identidade" (só `identity.approve`). Título da página fixo.
- Filtro "Status" (`select`): Todos, Pendentes (`PENDING`), Aprovados, Rejeitados, Expirados; query string `status`.
- Item `data-testid="reveal-queue-item"`: protocolo, categoria, "Pedido por {nome} em {data}", status; "Ver
  justificativa" (`aria-expanded`); detalhes: justificativa, "Decidido por {nome} em {data}", "Janela até {data}", link
  "Abrir denúncia"; botões "Aprovar" e "Rejeitar" só com `canDecide`.
- Vazia: "Nenhum pedido encontrado." Erro: "Não foi possível carregar os pedidos." + "Tentar de novo". "Carregar mais".
- Diálogo "Aprovar pedido de identidade" (`alertdialog`): texto da janela (R11), "Aprovar" e "Voltar".
- Diálogo "Rejeitar pedido de identidade": texto da consequência, "Rejeitar" e "Voltar".
- Anúncios (`data-testid="announcer"`): "Pedido aprovado.", "Pedido rejeitado.", "{n} pedidos carregados.".
  Recusas em `role="alert"`.
