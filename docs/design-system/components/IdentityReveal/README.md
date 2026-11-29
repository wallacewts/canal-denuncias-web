# IdentityReveal (Revelação da identidade)

Fluxo de revelação da identidade do denunciante no backoffice (feature 015, BIDV-01 a BIDV-04): a aba "Identidade" do
detalhe, para quem pede, e a fila "Pedidos de identidade", para o DPO. Quatro olhos e janela curta (D24): quem pede
nunca decide, e a identidade aparece só para quem pediu, só dentro da janela.

**Onde:** `app-identity-panel` (aba do detalhe, só com `hasIdentity` e `identity.request`) e `app-reveal-queue-page`
(rota `/identidade/pedidos`, só com `identity.approve`), com `ApproveRevealDialog` e `RejectRevealDialog`. Não são
componentes da lib.

**Aba "Identidade":**

- Livre: aviso numa faixa com borda `canal-border` sobre `mat-sys-surface-container` ("O pedido e cada visualização
  ficam registrados na trilha de auditoria. O DPO decide se aprova; se aprovar, só você poderá ver a identidade, por
  tempo limitado."), `textarea` "Justificativa" com contador `CharCounter` "N / 2.000 (mínimo 50)" e `FormFieldError`,
  "Enviar pedido" (`mat-flat-button`).
- Pendente (de qualquer pessoa): "Aguardando a decisão do DPO." em negrito e "Você pediu em …" ou "Outra pessoa da
  equipe pediu em …", sem formulário.
- Aprovado em vigor (só o próprio pedido): aviso de que cada clique é auditado, contagem "A janela termina em 29 min 41
  s." (`role="timer"`, sem anúncio a cada segundo; usa a hora da API) e "Mostrar identidade". A identidade aparece numa
  `dl` (Nome, Cargo, Contato; os dois últimos só se informados) sobre `canal-warning-container` com
  `canal-on-warning-container`, e some no fim da janela (anúncio "A janela de visualização terminou. A identidade foi
  retirada da tela."), ao trocar de aba, ao sair do detalhe e ao encerrar a sessão.
- "Pedidos desta denúncia": cartões com o status (Pendente, Aprovado, Rejeitado, Expirado), "Seu pedido" ou "Pedido
  de outra pessoa" e as datas (pedido, decisão, janela).

**Fila do DPO:** filtro "Status" (Todos, Pendentes, Aprovados, Rejeitados, Expirados) na URL; cartões com protocolo e
status em negrito, categoria e "Pedido por {nome} em {data}"; "Ver justificativa" (`aria-expanded`) abre a
justificativa (`pre-wrap`), a decisão, a janela e o link "Abrir denúncia"; "Aprovar" (`mat-flat-button`) e "Rejeitar"
(`mat-stroked-button`) só quando a API diz que a pessoa pode decidir. Os dois pedem confirmação num `alertdialog`; o de
aprovação diz "A pessoa que pediu poderá ver a identidade por {N} minutos a partir da aprovação." (do parâmetro da API).

**Textos de recusa** (`role="alert"`): "Já existe um pedido pendente para esta denúncia. A tela foi atualizada.", "A
justificativa não foi aceita. Revise o texto e tente de novo.", "A janela de visualização terminou. A tela foi
atualizada.", "O serviço de identidade está indisponível. Tente de novo em alguns minutos.", "Este pedido já foi
decidido. A lista foi atualizada.", "Você não pode decidir este pedido.".

**Não** coloque a identidade nem a justificativa em anúncio, título, URL, notificação ou armazenamento; a identidade não
é buscada antes do clique e não é guardada entre aberturas da aba.
