# Research: feature 013 (ajustes pendentes)

## R1. Valores dos prazos de retenção

- **Decision**: 180 (`retention.invalidDays`, denúncia inválida), 365 (`retention.unsubstantiatedDays`, improcedente) e
  1.825 dias (`retention.substantiatedDays`, procedente ou parcialmente procedente).
- **Rationale**: são os valores da migração `SeedCatalog1795818449300` da API, os atuais do ambiente; as chaves e os
  limites (30 a 3.650, `edit: 'retention'`, do DPO) estão em `src/modules/catalog/settings-catalog.ts`. O mapeamento
  desfecho → chave confere com `1796400000000-CaseManagement.ts` (sem desfecho → inválida; `UNSUBSTANTIATED` →
  improcedente; demais → procedente). O validador do aviso já aceita 30 a 3.650.
- **Alternatives considered**: ler os prazos da API em tempo de execução (não há rota pública de parâmetros; risco
  aceito da feature 009).

## R2. Dados da empresa de exemplo

- **Decision**: "Empresa Exemplo Ltda.", "00.000.000/0001-00", "Rua Exemplo, 100, Centro, São Paulo/SP, CEP 00000-000",
  encarregado "Encarregado Exemplo" e contato `dpo@exemplo.com.br`.
- **Rationale**: pedido do usuário; o domínio, o CNPJ zerado e o CEP zerado são evidentemente fictícios. O registro de
  validação passa a listar os dados como "de demonstração, trocar antes de produção". `pendingFields` continua
  existindo para quem voltar a deixar um campo `null`.
- **Alternatives considered**: manter os `null` (contraria a decisão do usuário).

## R3. Onde fica a regra do 429

- **Decision**: função pura `tooManyAttempts(retryAfter, lead?) → { message, waitMs }` e a constante
  `TOO_MANY_MESSAGES_LEAD` em `projects/shared/src/lib/http/too-many-attempts.ts`, exportadas pela entrada nova
  `@canal/shared/rate-limit` (`projects/shared/src/rate-limit.ts`). O portal usa `.message`; a `AttemptsWait` do
  backoffice usa os dois campos.
- **Rationale**: a primeira tentativa (reexportar por `@canal/shared/http`) levou a função para o `main-*.js` dos dois
  apps (+452 bytes no portal, +418 no backoffice, medido nas estatísticas do build): o bundle inicial importa
  `@canal/shared/http` (interceptors), e o esbuild põe no chunk de entrada todo arquivo alcançável por ela, mesmo que só
  as rotas sob demanda usem o símbolo. Com a entrada própria, o `main-*.js` ficou idêntico à referência (394.109 e
  369.224 bytes) e o barril continua fora (`check:build`).
- **Alternatives considered**: `@canal/shared/http` (cresce o bundle inicial, FR-008); mover a `AttemptsWait` para a
  lib (só o backoffice usa; princípio VIII).

## R4. Falha do e2e `new-report-draft`

Ver `docs/validacoes/e2e-intermitencia.md` (preenchido na implementação com as rodadas repetidas, a causa encontrada ou
o registro de intermitência).
