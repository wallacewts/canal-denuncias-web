# Feature Specification: Desenvolvimento só com Docker (nenhum Node no host)

**Feature Branch**: `main` (sem branch de feature, como nas features anteriores)

**Created**: 2026-11-29

**Status**: Draft

**Input**: pedido do usuário (literal): "muitos scripts do package.json estão chamando comandos docker, o que vai contra
a ideia do docker. O docker serve justamente para isolar as dependências do projeto dentro do container, dessa forma
cada desenvolvedor tem a necessidade de ter apenas o docker e docker-compose instalado na máquina local. Dessa forma o
desenvolvedor precisa ter node instalado para poder usar o docker, o que contradiz essa ideia. Ajuste os scripts do
package.json. Qualquer comando npm deve ser executado dentro do container para garantir que está executando a mesma
versão das dependências do projeto e não o contrário. Ajuste isso no back e no front e atualize o readme. Valide antes
de commitar e espere minha confirmação."

Decisões já tomadas pelo usuário:

- A máquina de quem desenvolve só precisa de Docker e Docker Compose: nada de Node, npm, asdf ou make no host.
- Sem atalhos: nenhum script sh de conveniência nem Makefile. O README documenta os comandos `docker compose` completos.
- Os hooks do Git (husky, lint-staged, commitlint) continuam, mas o hook passa a ser um script sh que roda o
  lint-staged e o commitlint dentro do container.
- O CI pode continuar com Node direto, mas não pode quebrar.
- Este repositório é o front; a mesma mudança na API é feita por outro agente, no repositório da API.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Subir e desenvolver com hot reload só com Docker (Priority: P1)

Uma pessoa nova no projeto, com só Docker e Docker Compose na máquina, clona o repositório, instala as dependências
dentro do container e sobe o portal (4201) e o backoffice (4301) com hot reload, contra a API de dev ou contra o
simulador, acompanha os logs e para o ambiente, tudo com os comandos `docker compose` que o README mostra.

**Why this priority**: é o pedido central: hoje o caminho documentado (`npm run dev:up`) exige Node no host só para
chamar o Docker.

**Independent Test**: num shell sem Node no `PATH`, rodar os comandos do README de instalação, subida, logs e parada,
e ver o portal e o backoffice respondendo e recarregando ao mudar um arquivo.

**Acceptance Scenarios**:

1. **Given** um host sem Node, **When** a pessoa roda o comando de instalação do README, **Then** o `npm ci` roda no
   container e o `node_modules` fica num volume, nunca no host.
2. **Given** as dependências instaladas, **When** a pessoa roda o comando de subida do README, **Then** o portal responde
   em 4201 e o backoffice em 4301, no endereço de `DEV_BIND_ADDRESS`, e uma mudança em um arquivo do app recarrega a
   página.
3. **Given** o ambiente no ar, **When** a pessoa roda os comandos de logs e de parada, **Then** vê os logs e o ambiente
   para sem apagar volumes.

---

### User Story 2 - Testes, qualidade e cliente da API pelo container (Priority: P1)

Quem desenvolve roda os testes unitários, o lint, a formatação, o build, os checks do build e dos estilos, os testes dos
scripts e a sincronização do contrato da API (`api:sync`, que lê o repositório da API ao lado) dentro do container, com
as mesmas versões do `package-lock.json`.

**Why this priority**: o pedido diz que qualquer comando npm roda no container; sem isso a pessoa volta a precisar de
Node no host.

**Independent Test**: num shell sem Node, rodar cada comando do README dessa seção e ver todos verdes, e
`api:sync` seguido de `api:generate` sem diferença no cliente gerado.

**Acceptance Scenarios**:

1. **Given** um host sem Node, **When** a pessoa roda o comando de testes unitários, lint, build ou um check do README,
   **Then** ele roda no container e devolve o código de saída do comando.
2. **Given** o repositório da API ao lado (`../canal-denuncias-api`, ou outro caminho informado), **When** a pessoa roda
   o `api:sync` pelo container, **Then** os contratos são copiados e o `api:check` confirma que o cliente gerado está em
   dia.

---

### User Story 3 - e2e no simulador e contra a API real pelo Compose (Priority: P2)

Quem desenvolve roda os e2e no build de produção (nginx com CSP), contra o simulador ou contra a API real, com um
comando `docker compose` que devolve o resultado do Playwright, e limpa o ambiente de e2e depois com outro comando.
Contra a API real, as credenciais da conta de teste vêm do ambiente do shell (carregadas de um arquivo fora do
repositório), sem valor escrito no compose.

**Why this priority**: o e2e hoje depende de `scripts/e2e.sh` e `npm run e2e`; precisa continuar possível sem eles.

**Independent Test**: num shell sem Node, rodar o comando de e2e do README e ver a suíte passar no Chromium; rodar o de
limpeza e ver os containers do e2e removidos.

**Acceptance Scenarios**:

1. **Given** um host sem Node, **When** a pessoa roda o comando de e2e no simulador, **Then** os apps sobem em nginx de
   produção, o simulador e o Playwright rodam, e o código de saída é o do Playwright.
2. **Given** a API de dev no ar e as credenciais carregadas no shell, **When** a pessoa roda o comando de e2e real,
   **Then** rodam só os testes da API real, com as credenciais repassadas do ambiente.
3. **Given** um e2e terminado (passando ou falhando), **When** a pessoa roda o comando de limpeza, **Then** os containers
   e a rede do e2e somem e os volumes ficam.

---

### User Story 4 - Hooks do Git sem Node no host (Priority: P2)

Quem faz commit continua com a mensagem validada pelo commitlint e os arquivos alterados formatados pelo lint-staged,
mas os dois rodam no container: o host só precisa de Docker e de `sh`.

**Why this priority**: os hooks são parte do fluxo de qualidade (princípio VII) e hoje chamam `npx` no host.

**Independent Test**: num clone de teste, um commit com mensagem fora do padrão é recusado, e um arquivo mal formatado
entra formatado no commit.

**Acceptance Scenarios**:

1. **Given** um commit com mensagem que não segue o Conventional Commits, **When** o hook roda, **Then** o commit é
   recusado com a mensagem do commitlint.
2. **Given** um arquivo `.ts` mal formatado no índice, **When** o commit é feito, **Then** o arquivo entra formatado.

---

### User Story 5 - Documentação e regras dos agentes atualizadas (Priority: P3)

O README mostra só Docker e Compose como pré-requisitos e todos os comandos completos; o `AGENTS.md` diz que agentes
rodam tudo pelo container; o registro de validação do ambiente de dev registra a mudança.

**Why this priority**: sem a documentação, os comandos novos não são encontrados e as regras antigas (`npm run e2e`,
`dev:*`) continuariam sendo seguidas.

**Independent Test**: ler o README e o `AGENTS.md` e não achar `npm run dev:*`, `npm run e2e` no host, `scripts/*.sh` de
atalho, nem Node, asdf ou make como pré-requisito.

**Acceptance Scenarios**:

1. **Given** o README, **When** a pessoa procura como subir, testar, rodar o e2e, ver logs, abrir o relatório e resetar o
   ambiente, **Then** acha um comando `docker compose` completo para cada um, e o reset nunca usa `down -v`.

### Edge Cases

- UID do host diferente de 1000: os arquivos criados pelo container ficariam com outro dono; o README manda pôr
  `DEV_UID` e `DEV_GID` no `.env` local.
- Repositório da API em outro lugar: o caminho vai numa variável (`CANAL_API_DIR`), como a API faz com `CANAL_WEB_DIR`.
- Hook com o `node_modules` ainda não instalado: o hook falha; o README manda instalar antes do primeiro commit.
- `git commit -a` ou com caminhos: o Git usa um índice temporário (`GIT_INDEX_FILE`); o hook repassa esse índice ao
  container.
- e2e real com a API fora do ar: os testes falham; o README manda conferir a API antes.
- Dois e2e ao mesmo tempo disputam `e2e/report/` e `e2e/test-results/`: um de cada vez (como antes).

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Nenhum script do `package.json` DEVE chamar `docker`, `docker compose` ou um script sh que os chame.
- **FR-002**: Os scripts que ficam DEVEM ser os que rodam dentro do container (lint, formatação, testes, build, checks,
  `api:*`, `test:scripts`, o servidor de desenvolvimento e o comando que o container do Playwright executa).
- **FR-003**: Os scripts sh que só servem de atalho para o Docker (`scripts/dev.sh`, `scripts/e2e.sh`,
  `scripts/e2e-api.sh`) DEVEM ser removidos; os que rodam dentro do container ficam.
- **FR-004**: Os arquivos do Compose DEVEM permitir, só com `docker compose`: instalar as dependências no container,
  subir o `ng serve` com hot reload (4201 e 4301 em `DEV_BIND_ADDRESS`), rodar testes unitários, lint, build e checks,
  rodar o `api:sync` lendo o repositório da API montado no container, rodar o e2e no simulador e contra a API real, e
  limpar o ambiente de e2e.
- **FR-005**: O comando de e2e DEVE devolver o código de saída do Playwright e esperar os apps e o simulador saudáveis
  antes de começar.
- **FR-006**: O e2e real DEVE receber `E2E_API_EMAIL`, `E2E_API_PASSWORD` e `E2E_API_TOTP_SECRET` do ambiente do shell,
  sem valor nem padrão escrito no compose.
- **FR-007**: Os hooks `pre-commit` e `commit-msg` DEVEM rodar o lint-staged e o commitlint dentro do container; o
  `prepare` do husky DEVE configurar os hooks durante o `npm ci` do container.
- **FR-008**: O container de ferramentas DEVE ter `git`, ver o `.git` do repositório e rodar com o UID do host.
- **FR-009**: O README DEVE ter Docker e Docker Compose como únicos pré-requisitos e os comandos completos de primeira
  subida, hot reload, testes, e2e (simulador e API real), logs, relatório do Playwright, reset seguro sem `down -v` e
  produção.
- **FR-010**: O `AGENTS.md` DEVE dizer que agentes rodam os comandos pelo container, sem `npm run dev:*`, `npm run e2e` ou
  `e2e:api` no host.
- **FR-011**: O CI NÃO DEVE chamar scripts removidos e DEVE continuar verde.
- **FR-012**: Um teste dos scripts DEVE falhar se um script do `package.json` voltar a chamar o Docker, se um atalho sh
  voltar, se um hook voltar a chamar `npx` no host ou se o compose do e2e real ganhar valor para as credenciais.

### Key Entities

- **Ambiente de desenvolvimento** (`docker-compose.dev.yml`): instalação, servidores com hot reload, simulador, HTTPS
  opcional e o container de ferramentas.
- **Ambiente de e2e** (`docker-compose.yml` + `docker-compose.e2e.yml`, mais `docker-compose.e2e-api.yml` no real):
  apps em nginx de produção, simulador, Playwright e a própria instalação de dependências.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Todos os comandos do README rodam com sucesso num shell em que `command -v node` não encontra nada.
- **SC-002**: Zero scripts do `package.json` mencionam `docker` ou `.sh`.
- **SC-003**: A suíte e2e no simulador (Chromium) passa pelo comando do README com o mesmo número de testes de antes.
- **SC-004**: Um commit com mensagem inválida é recusado e um arquivo mal formatado entra formatado, em 100% das
  tentativas de validação.
- **SC-005**: O CI não referencia nenhum script removido.

## Assumptions

- O CI continua com `actions/setup-node` no job de qualidade; o job de e2e passa a usar os comandos `docker compose` do
  README (sem Node), porque `npm run e2e` deixa de subir o compose.
- O e2e ganha a própria instalação de dependências num volume do projeto de e2e (sem depender do ambiente de dev), para
  funcionar no CI e numa máquina recém-clonada.
- O registro de decisões fica na API (`docs/adr/README.md`); este repositório não pode ser alterado por este agente
  além do front, então a mudança é registrada como atualização da D73 em `docs/validacoes/ambiente-dev.md`.
- `.tool-versions` fica só como referência da versão do Node das imagens.
