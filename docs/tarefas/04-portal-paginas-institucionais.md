# 04 · Portal: páginas institucionais

**Objetivo:** explicar o canal, as garantias de anonimato e o tratamento dos dados, para que a pessoa confie antes de
denunciar.

**Depende de (backend):** nenhum endpoint.

**Telas existentes:** `features/home/home-page.ts` (`/`), `features/privacy/privacy-notice-page.ts` (`/privacidade`),
`features/help/help-page.ts` (`/ajuda`).

---

### PINF-01 · Início

**Estimativa:** P · **Marco:** MVP

**Critérios de aceite**

- [x] Explica o que pode ser relatado (vazamento, prática inadequada, atividade suspeita) e quem pode relatar.
- [x] Explica as garantias: sem cadastro, sem registro de IP, relato cifrado, identidade opcional e lacrada.
- [x] Botões "Fazer uma denúncia" e "Consultar uma denúncia".
- [x] Recomendação de usar um dispositivo e uma rede pessoais quando a pessoa quiser mais anonimato.

> Feature 002: concluído.

### PINF-02 · Aviso de privacidade

**Estimativa:** M · **Marco:** Produção

**Critérios de aceite**

- [x] Texto validado pelo jurídico e pelo DPO: finalidade, base legal, dados coletados, quem acessa, prazos de
      retenção por desfecho, backups mantidos por tempo indeterminado (decisão D26), direitos do titular e contato do
      encarregado.
- [x] Data e versão do texto visíveis na página.
- [x] Link para o aviso no rodapé de todas as telas e na revisão do envio (PNEW-06).
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

> Feature 009: concluído. Texto considerado validado pelo DPO (informado pelo usuário em 28/11/2026). Feature 013: os
> dados da empresa (controlador, CNPJ, endereço, encarregado e contato) são de **demonstração**, fictícios; por decisão
> do usuário (29/11/2026) ficam assim, e a troca pelos reais é recomendada quando houver dados reais, sem ser pendência
> obrigatória antes de produção. Os 3 prazos de retenção copiam os valores atuais da API (180, 365 e 1.825 dias). Ver
> `docs/validacoes/aviso-de-privacidade.md`.

### PINF-03 · Ajuda e perguntas frequentes

**Estimativa:** P · **Marco:** Produção

**Critérios de aceite**

- [x] Responde: o que acontece depois do envio, quanto tempo leva, o que fazer se perder a chave, se a equipe sabe
      quem eu sou, como responder a uma pergunta da equipe.
- [x] Perguntas em componente de acordeão acessível por teclado.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

> Feature 009: concluído.

### PINF-04 · Página não encontrada e indisponibilidade

**Estimativa:** P · **Marco:** Produção

**Critérios de aceite**

- [x] Rota desconhecida mostra uma página 404 com links para o início, em vez de redirecionar sem aviso.
- [x] API fora do ar mostra uma mensagem de indisponibilidade e orienta a tentar mais tarde, sem perder o rascunho em
      memória.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

> Feature 009: concluído. A indisponibilidade (502, 503 e 504) tem mensagem própria nas telas do envio (categoria e
> revisão), onde há rascunho; a consulta e o acompanhamento ficam com a mensagem padrão.
