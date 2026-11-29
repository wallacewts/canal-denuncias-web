# 11 · Backoffice: painel e relatórios

**Objetivo:** visão agregada do canal (volumes, prazos, desfechos), sem nenhum dado pessoal.

**Depende de (backend):** REP-03, REPT-01 a REPT-03.

**Telas existentes:** `features/dashboard/dashboard-page.ts` (`/painel`), `features/reporting/reporting-page.ts`
(`/relatorios`).

---

### BRPT-01 · Painel inicial por perfil

**Estimativa:** P · **Marco:** MVP · **Depende de:** BREP-01, REP-03

Enquanto os indicadores não existem, o painel é a porta de entrada de cada perfil, com dados da própria caixa.

**Critérios de aceite**

- [x] Analista: denúncias atribuídas a ele e quantas estão vencidas (feature 017; cartões pelas permissões do `/me`,
      contagem de uma página da caixa, "100 ou mais" acima disso).
- [x] Gestor: denúncias aguardando triagem e vencidas.
- [x] Atalhos para a caixa já filtrada.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

### BRPT-02 · Indicadores

**Estimativa:** M · **Marco:** Produção · **Depende de:** BRPT-01, REPT-01

- **Endpoints:** `GET /api/admin/v1/reporting/summary?from=&to=` (datas `AAAA-MM-DD`, até 366 dias).

**Critérios de aceite**

- [x] Para `COMPLIANCE_MANAGER`, `DPO` e `AUDITOR` (`dashboard.read`).
- [x] Totais por status, categoria, tipo de denunciante e desfecho, vencidas e medianas até a triagem e até o
      encerramento, com seleção de período (feature 017). O percentual dentro do SLA saiu do escopo por decisão do
      usuário (feature 020 da API: não há registro do cumprimento do prazo por etapa); precisa de tarefa própria na API.
      Grupos de 1 ou 2 denúncias aparecem como "Menos de 3", sem contas no front.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

### BRPT-03 · Série mensal

**Estimativa:** P · **Marco:** Produção · **Depende de:** BRPT-02, REPT-02

- **Endpoints:** `GET /api/admin/v1/reporting/monthly?months=12`.

**Critérios de aceite**

- [x] Gráfico compatível com a CSP estrita e Trusted Types, empacotado no bundle (escolha registrada: SVG próprio, sem
      biblioteca; `docs/validacoes/relatorios.md`).
- [x] Tabela com os mesmos números ao lado do gráfico, para acessibilidade.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

### BRPT-04 · Exportação CSV

**Estimativa:** P · **Marco:** Evolução · **Depende de:** BRPT-02, REPT-03

- **Endpoints:** `GET /api/admin/v1/reporting/export.csv?from=&to=`.

**Critérios de aceite**

- [x] Download por `Blob` do período selecionado, só com dados agregados.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).
