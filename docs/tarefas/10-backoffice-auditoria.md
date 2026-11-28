# 10 · Backoffice: trilha de auditoria

**Objetivo:** o auditor consulta quem fez o quê e quando, e confere se a cadeia de hash está íntegra.

**Depende de (backend):** AUDIT-06, AUDIT-07.

**Telas existentes:** `features/audit/audit-trail-page.ts` (`/auditoria`).

**Implementado na feature 011** (`specs/011-backoffice-audit-trail/`): consulta com filtros na URL, "Carregar mais",
detalhes do registro (IP e navegador só de ações da equipe) e verificação síncrona (`POST`, sem corpo).

---

### BAUD-01 · Consulta da trilha

**Estimativa:** M · **Marco:** Produção · **Depende de:** BAUTH-05, AUDIT-06

- **Endpoints:** `GET /api/admin/v1/audit-logs?actorUserId=&action=&resourceType=&resourceId=&from=&to=&after=&limit=`.

**Critérios de aceite**

- [x] Só para `AUDITOR` (decisão D25).
- [x] Filtros por ator, ação, tipo e id do recurso e período. "Carregar mais" por cursor.
- [x] Data e hora exatas, inclusive das ações do denunciante (decisão D25).
- [x] Ações do denunciante aparecem como "Denunciante", sem IP e sem user-agent.
- [x] `metadata` exibido como lista de chave e valor.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

### BAUD-02 · Verificação de integridade

**Estimativa:** P · **Marco:** Produção · **Depende de:** BAUD-01, AUDIT-07

- **Endpoints:** `POST /api/admin/v1/audit-logs/verification`.

**Critérios de aceite**

- [x] Botão "Verificar integridade" com indicação de progresso.
- [x] Resultado: cadeia íntegra, com quantidade de registros verificados, ou o primeiro registro divergente em
      destaque.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).
