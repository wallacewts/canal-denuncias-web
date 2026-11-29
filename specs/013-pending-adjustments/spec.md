# Feature Specification: Ajustes pendentes (aviso preenchido, mensagem de excesso de tentativas única e rascunho estável)

**Feature Branch**: `main` (sem branch de feature, como nas features anteriores)

**Created**: 2026-11-28

**Status**: Draft

**Input**: três pendências do front, juntas numa feature pequena:

1. Aviso de privacidade (decisão do usuário): preencher os 8 dados pendentes de
   `projects/portal/src/app/features/privacy/privacy-notice.content.ts` com dados de EXEMPLO claramente fictícios
   (controlador "Empresa Exemplo Ltda.", CNPJ "00.000.000/0001-00", endereço fictício, encarregado e contato fictícios
   como `dpo@exemplo.com.br`) e os 3 prazos de retenção com os valores atuais da API (180, 365 e 1.825 dias, chaves
   `retention.invalidDays`, `retention.unsubstantiatedDays` e `retention.substantiatedDays` do `settings-catalog.ts` e
   da migração `SeedCatalog` da API). Registrar no documento de validação que são dados de demonstração, a trocar pelos
   reais antes de produção, e ajustar o teste que lista os campos pendentes.
2. Unificar a mensagem de excesso de tentativas (429), hoje duplicada entre o portal (consulta e mensagens do
   acompanhamento) e o backoffice (entrada, segundo fator e as telas que usam a espera), na lib compartilhada, numa
   entrada secundária (regra do `AGENTS.md`), sem mudar textos nem crescer o bundle inicial.
3. Investigar a falha do e2e `e2e/portal/new-report-draft.spec.ts` vista numa rodada completa: rodar repetido, corrigir
   a causa (teste ou app) ou registrar como intermitente, com evidência.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Aviso de privacidade sem espaços em branco na demonstração (Priority: P1)

Quem abre o aviso de privacidade no portal (pelo rodapé ou na revisão do envio) lê o nome, o CNPJ e o endereço do
controlador, o encarregado e o contato dele, e os três prazos de retenção por desfecho, em vez de "[a preencher: …]".
Os dados da empresa são de exemplo, claramente fictícios, e o registro de validação diz que precisam ser trocados pelos
reais antes de produção. Os prazos são os valores atuais da API.

**Why this priority**: é decisão do usuário e deixa o portal apresentável numa demonstração; o aviso é a peça de
transparência da LGPD que o denunciante lê antes de enviar.

**Independent Test**: abrir `/privacidade` e conferir que não há nenhum espaço reservado, que os prazos aparecem como
"180 dias", "365 dias" e "1.825 dias" e que os dados da empresa são os de exemplo.

**Acceptance Scenarios**:

1. **Given** o aviso publicado, **When** a pessoa abre a seção "Por quanto tempo guardamos", **Then** lê "denúncia
   considerada inválida: 180 dias", "denúncia improcedente: 365 dias" e "denúncia procedente ou parcialmente
   procedente: 1.825 dias".
2. **Given** o aviso publicado, **When** a pessoa abre a seção "Controlador e encarregado", **Then** lê "Empresa
   Exemplo Ltda.", o CNPJ "00.000.000/0001-00", um endereço fictício, o encarregado fictício e o contato
   `dpo@exemplo.com.br`.
3. **Given** o aviso publicado, **When** se lista o que falta informar, **Then** a lista está vazia, e o documento de
   validação diz que os dados da empresa são de demonstração e que os prazos copiam os valores da API.

---

### User Story 2 - A mesma mensagem de excesso de tentativas nos dois apps (Priority: P2)

Quem erra muitas vezes a consulta do acompanhamento, envia mensagens demais ou erra a entrada da equipe vê a mesma voz:
"Muitas tentativas em pouco tempo. Aguarde N minutos e tente de novo." (ou "Muitas mensagens em pouco tempo…" no envio
de mensagem), com a espera em minutos arredondada para cima a partir do `Retry-After`, e "alguns minutos" quando a
espera não vem. A regra passa a existir num só lugar, compartilhado.

**Why this priority**: a duplicação já foi anotada como dívida (o próprio código pede a unificação); não muda nada
para quem usa, mas evita que os textos divirjam.

**Independent Test**: os testes unitários existentes das três telas e da regra continuam passando sem mudar os textos
esperados; o bundle inicial dos dois apps não cresce.

**Acceptance Scenarios**:

1. **Given** um 429 com `Retry-After: 61`, **When** a consulta do portal, o envio de mensagem do portal ou a entrada do
   backoffice tratam o erro, **Then** a mensagem diz "Aguarde 2 minutos" (com a abertura de cada caso).
2. **Given** um 429 sem `Retry-After` ou com um valor que não seja um número de segundos, **When** a tela trata o erro,
   **Then** a mensagem diz "Aguarde alguns minutos", sem repetir o valor recebido, e no backoffice o botão não fica
   bloqueado.
3. **Given** os builds de produção, **When** se compara o bundle inicial antes e depois, **Then** ele não cresce e o
   barril da lib continua fora dele.

---

### User Story 3 - Testes do rascunho estáveis (Priority: P3)

Quem roda a suíte de ponta a ponta confia que uma falha em `new-report-draft.spec.ts` aponta um defeito real. A falha
vista numa rodada completa é reproduzida (ou não) com repetição; se a causa estiver no teste ou no app, é corrigida; se
não for reproduzida, fica registrada como intermitente com a evidência das rodadas.

**Why this priority**: não afeta quem usa o portal, mas um teste instável esconde regressões de privacidade do rascunho.

**Independent Test**: rodar o arquivo repetido (`--repeat-each`) no simulador, no Chromium, e obter 100% de aprovação
depois da correção, ou o registro da investigação com as rodadas.

**Acceptance Scenarios**:

1. **Given** o arquivo de testes do rascunho, **When** roda repetido pelo menos 10 vezes, **Then** todas as execuções
   passam, ou a falha encontrada tem causa identificada e corrigida.
2. **Given** que a falha não se reproduz, **When** a investigação termina, **Then** o registro de validação diz quantas
   execuções foram feitas, o resultado e o que observar se voltar a acontecer.

### Edge Cases

- Prazo de retenção mudado no backoffice: o aviso continua copiado à mão (não há rota pública de parâmetros); o risco
  aceito da feature 009 continua valendo e o documento de validação lembra de mudar os dois juntos.
- Dados de exemplo em produção: o documento de validação, o backlog e o README avisam que precisam ser trocados; o
  domínio `exemplo.com.br` e o CNPJ zerado deixam evidente que são fictícios.
- `Retry-After` com espaços, zero, negativo, decimal ou em formato de data: mesma regra de hoje (espaços aceitos, zero
  vira 1 minuto, os demais caem no texto padrão).
- Código carregado sob demanda importando a regra: não pode puxar o barril da lib para o bundle inicial.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: O aviso de privacidade DEVE mostrar, nos 5 dados da empresa, os valores de exemplo: controlador "Empresa
  Exemplo Ltda.", CNPJ "00.000.000/0001-00", um endereço fictício, um encarregado fictício e o contato
  `dpo@exemplo.com.br`.
- **FR-002**: O aviso DEVE mostrar os prazos de retenção 180 dias (inválida), 365 dias (improcedente) e 1.825 dias
  (procedente ou parcialmente procedente), conferidos contra o catálogo de parâmetros da API.
- **FR-003**: A lista de dados pendentes do aviso DEVE ficar vazia, e o teste que a confere DEVE refletir isso; a regra
  que mostra "[a preencher: …]" para um dado ausente DEVE continuar existindo e testada.
- **FR-004**: O texto do aviso (versão, data e status validado) NÃO DEVE mudar, porque os dados da empresa e os prazos
  não são texto do DPO.
- **FR-005**: O registro de validação do aviso DEVE dizer que os dados da empresa são de demonstração, a trocar pelos
  reais antes de produção, e de onde vêm os prazos; backlog e README DEVEM deixar de listar a pendência como "a
  preencher" e passar a apontar a troca antes de produção.
- **FR-006**: A regra da mensagem de excesso de tentativas (texto, arredondamento e texto padrão) DEVE existir num só
  lugar, na lib compartilhada, importável por uma entrada secundária, usado pelo portal (consulta e mensagens) e pelo
  backoffice (espera das telas de entrada).
- **FR-007**: Os textos mostrados ao usuário e o comportamento da espera no backoffice (botão bloqueado até o fim,
  mensagem limpa sozinha, nada guardado fora da memória) NÃO DEVEM mudar.
- **FR-008**: O bundle inicial do portal e do backoffice NÃO DEVE crescer, e o barril da lib NÃO DEVE aparecer nele.
- **FR-009**: O e2e do rascunho DEVE ser executado repetido; a causa de uma falha reproduzida DEVE ser corrigida no teste
  ou no app; sem reprodução, a investigação DEVE ser registrada com evidência.

### Key Entities

- **Dados do aviso**: 5 dados da empresa (controlador, CNPJ, endereço, encarregado, contato) e 3 prazos de retenção por
  desfecho, interpolados no texto validado.
- **Mensagem de excesso de tentativas**: abertura ("Muitas tentativas…" ou "Muitas mensagens…"), espera em minutos ou
  "alguns minutos", e a espera em milissegundos para bloquear o botão no backoffice.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: 0 espaços reservados "[a preencher: …]" no aviso publicado.
- **SC-002**: 3 de 3 prazos do aviso iguais aos valores atuais do catálogo da API.
- **SC-003**: 1 única implementação da regra de excesso de tentativas no repositório (antes, 2), com os mesmos textos em
  100% dos casos testados.
- **SC-004**: Bundle inicial de cada app com tamanho igual ou menor que antes da mudança.
- **SC-005**: Pelo menos 10 execuções seguidas do arquivo do rascunho, todas aprovadas depois da correção, ou registro
  da investigação com o número de execuções e o resultado.

## Assumptions

- Os dados da empresa são fictícios por decisão do usuário, só para demonstração; não são "inventados como reais" (a
  regra do `AGENTS.md` de nunca inventar valor é atendida porque o valor é declaradamente de exemplo e registrado).
- Os prazos usam os valores iniciais do banco da API (migração `SeedCatalog`), que são os atuais do ambiente de
  desenvolvimento; se forem mudados no backoffice, o aviso precisa mudar junto (risco já aceito na feature 009).
- A versão do aviso continua `1.0`: dados interpolados não mudam o texto validado pelo DPO.
- A espera do backoffice (`AttemptsWait`, com `signal` e `setTimeout`) é específica da tela de entrada e fica no
  backoffice; só a regra pura vai para a lib (princípio VIII).
- A regra vai numa entrada secundária própria da lib, fora de qualquer entrada que o bundle inicial importe.
- O e2e roda no simulador, só no Chromium, como as demais features.
