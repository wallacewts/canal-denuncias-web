# 03 · Portal: acompanhamento

**Objetivo:** o denunciante acompanha o andamento, vê o desfecho e conversa com a equipe sem se identificar.

**Depende de (backend):** PUB-03, MSG-01, MSG-02, ATT-02.

**Telas existentes:** `features/tracking/tracking-page.ts` (`/acompanhamento`).

---

### PTRK-01 · Andamento e desfecho

**Estimativa:** M · **Marco:** MVP · **Depende de:** PACC-03, PUB-03

- **Endpoints:** `GET /api/public/v1/me/report`.

**Critérios de aceite**

- [x] Rótulos de status iguais ao mapeamento de PUB-03: Recebida, Em análise, Aguardando sua resposta, Encerrada e
      Concluída.
- [x] Denúncia concluída mostra o desfecho: Procedente, Parcialmente procedente ou Improcedente (decisão D22).
- [x] Em "Aguardando sua resposta", destaca o prazo para responder e leva direto ao campo de mensagem.
- [x] Linha do tempo só com datas, sem hora e sem nome de quem tratou.
- [x] Mostra a categoria e a data de recebimento. O relato original não é exibido.

> Feature 003: implementado e testado contra o servidor simulado (`tools/mock-api`) e integrado à API real pelo cliente gerado (PUB-01 a PUB-04; T036 a T039, `docs/validacoes/integracao-acompanhamento.md`).

### PTRK-02 · Mensagens com a equipe

**Estimativa:** M · **Marco:** MVP · **Depende de:** PTRK-01, MSG-01, MSG-02

- **Endpoints:** `GET /api/public/v1/me/messages`, `POST /api/public/v1/me/messages`.

**Critérios de aceite**

- [x] A equipe aparece sempre como "Equipe de apuração". Nenhum nome de analista é exibido.
- [x] Mensagens com data (sem hora), em ordem cronológica, numa lista acessível a leitor de tela.
- [x] Campo de resposta com limite de caracteres e contador. Envio desabilitado durante a requisição.
- [x] Botão "Atualizar" para buscar mensagens novas, anunciadas por `aria-live`.
- [x] Denúncia encerrada mostra as mensagens, mas não aceita novas.
- [x] Aviso, antes de a credencial do denunciante expirar (`ReporterSession.expiresAt`), de que o texto não enviado
      será perdido. Vem do 001-shared-foundation (pendência G2 do analyze).

> Feature 003: implementado e testado contra o servidor simulado (`tools/mock-api`) e integrado à API real pelo cliente gerado (MSG-01 e MSG-02; T045, `docs/validacoes/integracao-acompanhamento.md`). No envio, 400, 409 (denúncia encerrada ou limite de mensagens, com textos diferentes) e 429 aparecem no formulário, sem perder o rascunho.

### PTRK-03 · Complementos com anexos

**Estimativa:** M · **Marco:** Produção · **Depende de:** PTRK-02, ATT-02

- **Endpoints:** `POST /api/public/v1/me/attachments` (com `messageId` opcional), `GET /api/public/v1/me/attachments` e
  `GET /api/public/v1/me/attachments/:attachmentId/content`.

**Critérios de aceite**

- [x] Mesmas validações e avisos de PNEW-07.
- [x] O anexo pode ir junto com uma mensagem ou sozinho.
- [x] Denúncia encerrada não oferece envio de anexo.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

> Feature 014: concluído. Com texto, a mensagem vai primeiro e cada anexo depois, ligado a ela (`messageId`); a nova
> tentativa de um anexo recusado não reenvia a mensagem. O anexo sozinho não muda o status (a tela avisa em "Aguardando
> sua resposta"). Além do envio, a seção "Anexos" lista os anexos da API (os do denunciante e os da equipe ligados a
> mensagens da equipe, D98), também junto de cada mensagem, com download por `Blob` (D99); nada disso estava no backlog,
> e entrou porque sem a lista o anexo da equipe ficaria inacessível.

### PTRK-04 · Saída segura

**Estimativa:** P · **Marco:** MVP · **Depende de:** PACC-03

**Critérios de aceite**

- [x] Botão "Sair" visível em todas as telas do acompanhamento.
- [x] Ao sair, nenhuma informação da denúncia continua na memória nem na tela, e o botão voltar do navegador não a
      mostra de novo.
- [x] Texto com orientações para computador compartilhado (fechar a aba, não salvar a chave no navegador).

> Feature 003: implementado e testado contra o servidor simulado (`tools/mock-api`) e integrado à API real pelo cliente gerado (PUB-01 a PUB-04; T036 a T039, `docs/validacoes/integracao-acompanhamento.md`). O "Sair" também encerra a credencial na API (PACC-04).
