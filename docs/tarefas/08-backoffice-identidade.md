# 08 · Backoffice: identidade do denunciante

**Objetivo:** fluxo de revelação da identidade com justificativa, aprovação por outra pessoa e janela curta de
visualização. A API não decifra a identidade; quem faz isso é o `identity-worker` isolado (decisão D24). Para o front,
o fluxo é o mesmo.

**Depende de (backend):** IDV-02 a IDV-06.

**Telas existentes:** aba "Identidade" do detalhe (`/denuncias/:id`, `features/identity/identity-panel.ts`) e a fila do
DPO em `/identidade/pedidos` (`features/identity/reveal-queue-page.ts`), feature 015 do front. Contrato da API:
`canal-denuncias-api/specs/014-identity-vault/contracts/identidade-api.md`. Habilidades reais: `identity.request`
(Gestora e Analista responsável) e `identity.approve` (DPO).

---

### BIDV-01 · Pedir revelação

**Estimativa:** M · **Marco:** Produção · **Depende de:** BREP-02, IDV-02

- **Endpoints:** `POST /api/admin/v1/reports/:id/identity-reveal-requests`.

**Critérios de aceite**

- [x] A aba só aparece quando `hasIdentity` é verdadeiro (e para quem tem `identity.request`; o DPO decide pela fila e
      fica com o aviso de identidade lacrada no relato).
- [x] Justificativa de 50 a 2.000 caracteres, com aviso de que o pedido e cada visualização ficam na auditoria.
- [x] Com um pedido pendente, mostra o status em vez de um novo formulário (o pendente pode ser de outra pessoa:
      `GET /reports/:id/identity-reveal-requests`, com `requestedByMe`).
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

### BIDV-02 · Fila de pedidos do DPO

**Estimativa:** P · **Marco:** Produção · **Depende de:** BAUTH-05, IDV-03

- **Telas e componentes:** rota nova `/identidade/pedidos`, só para `DPO`.
- **Endpoints:** `GET /api/admin/v1/identity-reveal-requests?status=`.

**Critérios de aceite**

- [x] Lista protocolo, solicitante, data do pedido e status, com filtro por status (na URL).
- [x] Abre o pedido com a justificativa e um link para a denúncia (somente leitura, decisão D20). Não há rota de
      detalhe do pedido: a justificativa vem em cada item da fila e aparece ao abrir o pedido na própria fila.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

### BIDV-03 · Aprovar ou rejeitar

**Estimativa:** M · **Marco:** Produção · **Depende de:** BIDV-02, IDV-04

- **Endpoints:** `POST /api/admin/v1/identity-reveal-requests/:id/approval` e `.../rejection`.

**Critérios de aceite**

- [x] Quem fez o pedido não vê os botões de decisão no próprio pedido (`canDecide` da API). Se tentar pela API, o 403 é
      tratado.
- [x] Aprovar mostra a duração da janela (`identityReveal.windowMinutes`) e pede confirmação; rejeitar também pede.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

### BIDV-04 · Ver a identidade dentro da janela

**Estimativa:** M · **Marco:** Produção · **Depende de:** BIDV-01, BIDV-03, IDV-05, IDV-06

- **Endpoints:** `GET /api/admin/v1/identity-reveal-requests/:id/identity`.

**Critérios de aceite**

- [x] Só o solicitante, só com o pedido aprovado e só dentro da janela, com contagem regressiva visível (pela hora da
      API, cabeçalho `Date`).
- [x] A identidade só é buscada quando a pessoa clica em "Mostrar identidade". Um aviso lembra que cada clique é
      auditado.
- [x] Ao fim da janela, ao sair da aba ou ao encerrar a sessão, a identidade some da tela e da memória.
- [x] Nada da identidade vai para a URL, o título da página ou o console.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

> Feature 015: padrão `IdentityReveal` no design system. Testado contra o simulador e contra a API real (a Gestora pede,
> um DPO criado no mesmo teste aprova e a Gestora vê a identidade sumir ao trocar de aba).
