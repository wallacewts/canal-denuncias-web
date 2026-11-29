# 06 · Backoffice: caixa e detalhe da denúncia

**Objetivo:** a equipe encontra as denúncias que pode ver e abre o detalhe com relato, histórico, mensagens e anexos.

**Depende de (backend):** REP-03, REP-04, CASE-07, MSG-03, MSG-04, ATT-03, ATT-04, ACL-02, ACL-03, TRV-08.

**Telas existentes:** `features/reports/report-inbox-page.ts` (`/denuncias`), `features/reports/report-detail-page.ts`
(`/denuncias/:id`, com abas).

---

### BREP-01 · Caixa de denúncias

**Estimativa:** M · **Marco:** MVP · **Depende de:** BAUTH-05, REP-03

- **Endpoints:** `GET /api/admin/v1/reports?status=&categoryId=&priority=&assignedTo=&overdue=&after=&limit=`.

**Critérios de aceite**

- [x] Tabela com protocolo, categoria, tipo de denunciante, status, prioridade, responsável, recebimento e prazo.
- [x] Filtros por status, categoria, prioridade, "atribuídas a mim" e "vencidas". Os filtros podem ir na query string,
      porque não são dados sensíveis.
      Feature 012: o filtro por categoria usa a lista da API para os filtros da equipe (`GET /report-categories`, CAT-05,
      D92), com as desativadas marcadas; ponto em aberto 10 resolvido.
- [x] "Carregar mais" com o cursor da API (sem paginação por número de página).
- [x] Prazo vencido destacado. Em `AWAITING_REPORTER`, o prazo da equipe aparece como suspenso (decisão D23).
- [x] Datas com hora exata.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

> Feature 007: implementado e testado contra o simulador e contra a API real; o filtro por categoria chegou na feature 012. Status, categoria, prioridade, "atribuídas a mim" e "vencidas" estão na query string.

### BREP-02 · Detalhe: relato

**Estimativa:** M · **Marco:** MVP · **Depende de:** BREP-01, REP-04

- **Endpoints:** `GET /api/admin/v1/reports/:id`.

**Critérios de aceite**

- [x] Mostra os metadados e o relato decifrado (descrição, quando, onde, sistemas, tipos de dados, envolvidos, como
      soube, evidências).
- [x] Indica se a denúncia tem identificação (`hasIdentity`), sem mostrar a identidade (ela só sai pelo fluxo de
      08-backoffice-identidade).
- [x] O DPO vê a denúncia em modo somente leitura, sem nenhum botão de ação (decisão D20).
- [x] Denúncia expurgada (410) mostra "Denúncia expurgada pela política de retenção".
- [x] Ao sair da tela, o relato é apagado da memória.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

> Feature 007: implementado e testado contra o simulador e contra a API real (detalhe só de leitura para todos os perfis
> nesta versão; as ações chegam com a tratativa).

### BREP-03 · Detalhe: histórico

**Estimativa:** P · **Marco:** MVP · **Depende de:** BREP-02, CASE-07

- **Endpoints:** `GET /api/admin/v1/reports/:id/history`.

**Critérios de aceite**

- [x] Linha do tempo com status, desfecho, quem fez, data e hora exatas e justificativa.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

> Feature 008: aba "Linha do tempo" do detalhe, com atribuições e bloqueios também (sem o motivo do bloqueio).

### BREP-04 · Detalhe: mensagens

**Estimativa:** M · **Marco:** MVP · **Depende de:** BREP-02, MSG-03, MSG-04

- **Endpoints:** `GET` e `POST /api/admin/v1/reports/:id/messages`.

**Critérios de aceite**

- [x] Conversa com indicação de quem escreveu na equipe e "Denunciante" para o outro lado.
- [x] Aviso no campo de envio: o denunciante vê a mensagem como "Equipe de apuração".
- [x] Botão de atualizar. Só quem pode tratar a denúncia vê o campo de envio (o DPO não vê).
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

> Feature 012: aba "Mensagens" do detalhe (padrão `CaseMessages`), buscada só com a aba visível; depois do envio, o
> estado do caso é relido e "Aguardar o denunciante" deixa de pedir a mensagem (D82). Testado contra o simulador e
> contra a API real.

### BREP-05 · Detalhe: anexos

**Estimativa:** M · **Marco:** Produção · **Depende de:** BREP-02, ATT-03, ATT-04

- **Endpoints:** `GET` e `POST /api/admin/v1/reports/:id/attachments`,
  `GET /api/admin/v1/reports/:id/attachments/:attachmentId/content` (o contrato da feature 013 da API põe o download sob
  a denúncia, para o escopo ser conferido antes do anexo).

**Critérios de aceite**

- [x] Lista com nome, tipo, tamanho e quem enviou. A API só guarda arquivos limpos (`scanStatus` é sempre `CLEAN`; as
      recusas ficam só na trilha), então o "resultado da varredura" virou um aviso fixo na aba.
- [x] Download por `Blob`, sem abrir o arquivo dentro do app.
- [x] Upload com as mesmas validações de ATT-01.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

> Feature 015: aba "Anexos" do detalhe (padrão `Attachments`), buscada só com a aba visível; envio só para quem trata a
> denúncia aberta, sempre interno (sem ligar a uma mensagem: pendência), com mensagem própria para cada recusa do
> contrato; o nginx do backoffice aceita 11 MB só nessa rota. Testado contra o simulador e contra a API real.

### BREP-06 · Acesso negado e conflito

**Estimativa:** P · **Marco:** MVP · **Depende de:** BREP-02, ACL-02

**Critérios de aceite**

- [x] 403 e 404 no detalhe mostram a mesma mensagem ("Denúncia não encontrada ou sem acesso"), sem confirmar se ela
      existe. Pelo contrato da API, inexistente e fora do escopo são 404 (o 403 é falta de permissão, coberto pela
      tela de acesso negado da feature 004); o id malformado (400) tem a mesma mensagem.
- [x] Depois de declarar conflito de interesse (BCASE-06), a tela volta para a caixa (feature 008: com o aviso "Conflito
      declarado. Você não tem mais acesso a essa denúncia." e o relato descartado).
  - `e2e/backoffice/case.spec.ts` (conflito de interesse, US4) e contra a API real `e2e/backoffice-api/users.spec.ts`.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).
  - `report-detail-page.ts`: `PageHeader`, texto com token de tipografia e "Voltar para a caixa"; o aviso do conflito
    vai pelo `NotificationService`. Mesma mensagem nos três casos em `e2e/backoffice/reports.spec.ts` (US4); axe nos
    diálogos de conflito em `case.spec.ts` ("acessibilidade da tratativa").
