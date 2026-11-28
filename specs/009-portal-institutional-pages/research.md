# Research: Páginas institucionais do portal

Feature 009 · 2026-11-28 · Fontes: `docs/tarefas/04-portal-paginas-institucionais.md`, `docs/design-system/README.md`,
`canal-denuncias-api/docs/adr/README.md` (só leitura), `canal-denuncias-api/docs/tarefas/14-retention.md`,
`canal-denuncias-api/src/modules/catalog/settings-catalog.ts` e o código atual do portal.

## R1 · Onde ficam o texto do aviso e os dados da empresa

- **Decision**: um arquivo de conteúdo tipado no portal, `features/privacy/privacy-notice.content.ts`, com versão, data,
  estado (`for-dpo-review` | `validated`), os dados da empresa e os prazos de retenção (cada um `string | null`, `null` =
  espaço reservado) e as seções como dados (títulos, parágrafos e listas formados por trechos de texto e referências a
  esses campos). O componente só renderiza os dados por interpolação. O texto de trabalho, para o DPO revisar sem ler
  código, fica em `contracts/privacy-notice-text.md`, e o arquivo de conteúdo é a transcrição dele.
- **Rationale**: o canal atende uma única empresa (D02), então os dados do controlador não variam por ambiente; um arquivo
  versionado deixa a mudança de texto revisável em pull request, com histórico, e testável (FR-005). Fica no chunk da rota
  (sob demanda), sem requisição nova e sem tocar no bundle inicial.
- **Alternatives considered**:
  - Campos no `config.json` (tempo de execução): permite trocar sem novo build, mas o `AppConfig` é compartilhado com o
    backoffice e validado na inicialização; um texto jurídico por ambiente perderia a revisão em PR e a versão ficaria
    desacoplada do texto. Fica como opção se a empresa precisar de dados diferentes por ambiente (pergunta ao usuário).
  - Arquivo JSON ou Markdown servido como estático (`/conteudo/aviso.json`): uma requisição a mais, e Markdown exigiria
    um renderizador de HTML (CSP com Trusted Types, dependência nova). Recusado.
  - Ler os prazos de retenção da API: não há rota pública de parâmetros (decisão do usuário: sem API nesta feature).

## R2 · Espaços reservados e a trava de validação

- **Decision**: campo `null` vira o texto visível `[a preencher: <rótulo>]`, num `<span class="placeholder">` com borda
  `var(--canal-border)` e fundo `--canal-warning-container` (texto `--canal-on-warning-container`), para quem revisa
  achar todos de relance. Um teste unitário falha se `version`/`date` estiverem vazios, se um prazo preenchido sair de 30
  a 3.650 ou se alguma seção obrigatória faltar. Os campos `null` **não** impedem `validated` (decisão do usuário em
  28/11/2026: dados da empresa e prazos não são texto do DPO); `pendingFields()` lista os rótulos dos campos que faltam, e
  um teste fixa essa lista (muda quando alguém preenche um campo), que fica também no documento de validação, no backlog
  e no README. O texto entregue está `validated` (validação informada pelo usuário). A faixa "Versão para validação do
  DPO. Este texto ainda pode mudar." (mesmo par de cor, `role="note"`) só aparece se o estado voltar a `for-dpo-review`.
- **Rationale**: nada inventado; a pendência fica visível e conhecida sem travar entregas.
- **Alternatives considered**: falhar o build ou o teste enquanto houver espaço reservado (bloquearia todas as entregas
  até a empresa informar os dados); esconder as seções com dado faltando (o aviso ficaria incompleto sem ninguém notar).

## R3 · Prazos de retenção no texto

- **Decision**: os três prazos (inválida, improcedente, procedente ou parcialmente procedente) ficam no arquivo de conteúdo
  em dias, começando como `null`; `quickstart.md` diz onde conferir os valores (Configurações do backoffice, `retention.*`;
  valores iniciais do banco: 180, 365 e 1.825 dias) e que o arquivo precisa mudar junto com a configuração. O texto explica
  que a mudança vale para denúncias encerradas depois (D65).
- **Rationale**: o valor real é configuração da empresa, alterável pelo DPO; copiar o valor inicial do banco como se fosse o
  da empresa seria inventar.
- **Alternatives considered**: preencher com os valores iniciais (risco de o aviso divergir da configuração em silêncio);
  texto sem números ("pelo prazo definido pela empresa"), como hoje (não atende "prazos de retenção por desfecho" da PINF-02).

## R4 · Componente do acordeão da ajuda

- **Decision** (revista na implementação): `CdkAccordion` (`multi`) com `cdkAccordionItem`; cada pergunta é um `h2` com
  um `<button>` nativo (`aria-expanded`, `aria-controls`; Enter e Espaço do próprio botão) e a resposta é uma região
  (`role="region"`, `aria-labelledby`, `hidden` quando fechada). Todas começam fechadas. Estilos só com tokens (borda
  `canal-border`, raio `corner-small`, indicador em CSS). As perguntas e respostas ficam em `features/help/help.content.ts`.
- **Rationale**: a primeira versão usou o `MatExpansionModule`, mas o `FocusKeyManager` que ele usa ficava num módulo da
  CDK já importado pelo bundle inicial (pelo `LiveAnnouncer`), e o esbuild levou o código para o inicial: +5,2 kB (de
  418,60 para 423,78 kB), acima do limite de 2 kB da SC-006. Com o CDK, o inicial ficou em 417,96 kB e o chunk da ajuda caiu
  de 25,55 para 8,61 kB. O padrão `h2` + botão é o da WAI-ARIA para acordeão.
- **Alternatives considered**: `MatExpansionModule` (recusado pelo bundle inicial); `<details>/<summary>` nativo (anúncio de
  estado variável entre leitores de tela).

## R5 · Página não encontrada

- **Decision**: a rota curinga `**` passa de `redirectTo: ''` para `loadComponent` de `features/not-found/not-found-page.ts`,
  com `title: 'Página não encontrada | Canal de Denúncias'`. O texto é fixo; o componente não lê `Router.url`, `Location`
  nem `ActivatedRoute`. Links: "Ir para o início" (ação principal), "Fazer uma denúncia" e "Consultar uma denúncia".
- **Rationale**: a pessoa pode ter colado protocolo ou chave na barra de endereço; repetir o endereço exporia isso na tela
  e no título (constituição I). Endereços desconhecidos dentro de `/nova-denuncia/` estão em R6.
- **Alternatives considered**: manter o redirecionamento (é o que a PINF-04 pede para mudar); status HTTP 404 no nginx
  (exigiria a lista de rotas no servidor; o portal não é indexado).

## R6 · Endereço desconhecido dentro do fluxo de envio

- **Decision**: nenhuma rota extra. O roteador do Angular, ao não achar filha de `nova-denuncia` que case com `xyz`,
  volta e tenta as rotas seguintes da raiz, e o curinga `**` da raiz casa com
  `nova-denuncia/xyz` inteiro. O fluxo de envio não é montado. A implementação confere isso com teste de roteamento
  (unitário com `RouterTestingHarness`) e e2e (`/nova-denuncia/inexistente`).
- **Rationale**: sem rota extra; o rascunho não existe nesse caso (nenhum `canDeactivate` dispara).
- **Alternatives considered**: curinga filho em `nova-denuncia` levando à página não encontrada (montaria o fluxo e o
  aviso de saída sem motivo).

## R7 · O que é "indisponível" e onde aparece

- **Decision**: indisponível = status 502, 503 e 504 (o nginx do portal responde 502/504 quando a API não responde; a API
  responde 503 sem `code` quando uma dependência cai). Constante e função em
  `features/new-report/service-unavailable.ts` (`SERVICE_UNAVAILABLE_STATUSES`, `isServiceUnavailable(error)`). A etapa de
  categoria passa esses status em `API_CALLER_HANDLES` na leitura das categorias e mostra a mensagem de indisponibilidade
  no estado de erro; a revisão acrescenta os três a `SUBMIT_HANDLED_STATUSES` e ganha a falha `unavailable` com a mensagem
  "O canal está indisponível no momento. O seu rascunho continua aqui: tente enviar de novo mais tarde." Status 0 (sem
  conexão) e 500 seguem como hoje.
- **Rationale**: tratar na tela evita a mensagem padrão sobreposta ("Algo deu errado do nosso lado", que contradiz a
  indisponibilidade) e cumpre "sem perder o rascunho" onde ele existe. Não mexe na tabela compartilhada de mensagens nem no
  acompanhamento, que estão em uso por outras features em andamento (os testes do acompanhamento conferem a mensagem padrão
  no 503).
- **Alternatives considered**: trocar na tabela compartilhada (`error-messages.ts`) a mensagem de 502/503/504 para os dois
  apps: mais uniforme, mas muda o comportamento do acompanhamento e do backoffice e quebra testes de outras features em
  andamento; fica como pergunta ao usuário para uma mudança própria. Página inteira de indisponibilidade (rota): perderia o
  contexto da etapa; o rascunho continuaria na rota-pai, mas a pessoa sairia da revisão.

## R8 · Simulador

- **Decision**: novos valores `unavailable` nos cenários `categories` e `submit` do `tools/mock-api/server.mjs`, usando a
  função `unavailable()` já existente (503 sem `code`, `no-store`), e os tipos em `e2e/support/mock-api.ts`.
- **Rationale**: o mesmo formato do 503 que a API real envia; reaproveita o que o acompanhamento já usa.
- **Alternatives considered**: `page.route` no e2e (contornaria o proxy do nginx e as guardas de rede).

## R9 · Data e versão

- **Decision**: `version` é texto livre ("0.1") e `date` é ISO (`2026-11-28`), exibida com o `portalDate` (dd/MM/yyyy):
  "Versão 0.1 · atualizada em 28/11/2026".
- **Rationale**: formato de data do portal (design system).

## R10 · Fidelidade do texto às decisões

Pontos do texto e a decisão de origem (o DPO valida a redação, não a técnica):

| Trecho                                                                                                            | Origem                              |
| ----------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Sem cadastro; protocolo e chave; só o resumo da chave                                                             | D05, D16                            |
| Contato só pelo acompanhamento, sem e-mail                                                                        | D06                                 |
| Relato e anexos cifrados, chaves em cofre                                                                         | D08, D40                            |
| Identidade opcional, com chave própria, revelação com justificativa e aprovação de outra pessoa; serviço separado | D09, D24                            |
| Sem IP e sem cookies no portal; sem telemetria                                                                    | D18, D38, D39, D46                  |
| Quem lê: equipe atribuída, gestão, DPO só leitura, conflito de interesse                                          | D10/D54, D20, D60, D85              |
| Prazo por desfecho a partir do encerramento; mudança só para encerramentos futuros; 30 a 3.650 dias               | D14, D65, D83                       |
| Expurgo por destruição das chaves; ficam categoria, tipo, datas, status e desfecho                                | D14, RET-02                         |
| Backups por tempo indeterminado; o expurgo não alcança os backups                                                 | D26 (risco LGPD, registrar no RIPD) |
| Trilha de auditoria append-only, data e hora exatas também das ações do denunciante, sem IP, por 5 anos           | D11, D25, D46, D49                  |
| A equipe vê data e hora exatas das mensagens; o denunciante vê só a data                                          | D87                                 |
| Desfecho visível ao denunciante                                                                                   | D22                                 |

## R11 · Bundle

- **Decision**: as três telas ficam em rotas com `loadComponent`; o bundle inicial ganha só a entrada da rota curinga
  (alguns bytes). O acordeão do CDK e o conteúdo vão nos chunks da ajuda e do aviso. A revisão já importa o diálogo do
  aviso (chunk da revisão); o texto maior aumenta só esse chunk. Medição antes e depois em `docs/validacoes/bundle.md`.
- **Rationale**: princípio VII e D52 (aviso em 440 kB; hoje ~418 kB).
