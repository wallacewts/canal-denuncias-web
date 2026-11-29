# Design system do Canal de Denúncias

> **Neste repositório** esta pasta é a fonte de verdade do visual dos dois apps: toda tela nova segue estes tokens,
> componentes, voz e regras de acessibilidade, e toda mudança no visual atualiza esta pasta na mesma mudança
> (`AGENTS.md`). As fontes não foram copiadas: os apps já as empacotam por `@fontsource/roboto`, e os caminhos
> `fonts/*.woff2` de `tokens.json` se referem a esses arquivos. Os `preview.html` são reproduções estáticas, só de
> referência. Três checagens mantêm o código igual a esta pasta: `npm run check:styles` (estilos do código-fonte só com
> tokens: cor, espaço, raio, peso e `outline-variant`), `npm run check:build` (pesos de fonte e borda fraca no build) e os
> e2e `design-tokens.spec.ts` (contraste da borda e dos status medidos no navegador, em claro e escuro, nos dois apps).

Interface do Canal de Denúncias de Vazamento de Dados: um **portal público** para o denunciante anônimo e um **backoffice** para a equipe interna, os dois em Angular Material 3 com o mesmo tema compartilhado e paletas diferentes. O sistema existe para que qualquer pessoa consiga denunciar com segurança e entenda o que acontece com os próprios dados. Privacidade e acessibilidade vêm antes de qualquer escolha estética.

## Marca

- **Não há logotipo.** O código não tem marca gráfica (só o `favicon.ico`). Escreva o nome em texto puro: **Canal de Denúncias** no portal e **Canal de Denúncias · Backoffice** na equipe, em Roboto 500 sobre `mat-sys-surface`, cor `mat-sys-on-surface`. Não desenhe nem invente um símbolo.
- Os dois apps se distinguem pela paleta, não por logo: o **portal é azul** (`azure`), o **backoffice é ciano** (`cyan`). Nunca use a paleta de um no outro: a equipe precisa saber, de relance, em qual app está.

## Conteúdo

**Voz.** Português simples, frases curtas, tratamento por **você**. Sem jargão jurídico ou técnico na frente do denunciante. Sem emoji. Maiúscula só no começo da frase e em nomes ("Nova denúncia", "Aviso de privacidade", nunca "Nova Denúncia").

**Diga o que é guardado e por quê, em cada etapa.** Exemplos reais:

> A escolha não identifica você. Ela só ajuda a equipe a entender o contexto.

> Este canal não usa cookies de rastreamento nem registra o seu IP.

**Mensagens de erro dizem o que aconteceu e o que fazer.** Sempre as duas partes. Nunca mostre a mensagem crua da API.

| Situação                      | Texto                                                                                                |
| ----------------------------- | ---------------------------------------------------------------------------------------------------- |
| Sem conexão                   | Não foi possível falar com o servidor. Verifique sua conexão e tente de novo.                        |
| Dados recusados               | Alguns dados não foram aceitos. Revise os campos destacados e tente de novo.                         |
| Conflito                      | Essa informação mudou enquanto você trabalhava. Atualize a página e tente de novo.                   |
| Muitas tentativas             | Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.                            |
| Acesso do denunciante expirou | Seu acesso ao acompanhamento expirou. Informe o protocolo e a chave de novo.                         |
| Sessão da equipe terminou     | Sua sessão terminou. Entre de novo para continuar.                                                   |
| Erro inesperado               | Algo deu errado do nosso lado. Tente de novo em alguns minutos.                                      |
| Canal indisponível (envio)    | O canal está indisponível no momento. O seu rascunho continua aqui: tente enviar de novo mais tarde. |

A indisponibilidade (502, 503 e 504) tem mensagem própria só nas telas do envio, onde há rascunho: na etapa de categoria, "O canal está indisponível no momento. O que você já preencheu continua guardado: tente de novo mais tarde."; nas demais telas fica a mensagem de erro inesperado.

Quando a API informa a espera (`Retry-After`), "Muitas tentativas" diz o tempo, arredondado para cima em minutos: "Muitas tentativas em pouco tempo. Aguarde 14 minutos e tente de novo." (consulta da denúncia, sempre em `role="alert"` no formulário). No envio de mensagem do acompanhamento, a mesma voz começa com "Muitas mensagens em pouco tempo." (ver `components/MessageThread`).

Erros de campo são imperativos e específicos: "Descreva o que aconteceu.", "Escolha uma opção para continuar.", "Use no máximo 5.000 caracteres.". Sem texto próprio, o padrão é "Revise este campo.".

**Limite de caracteres.** Contador visível no formato "120 / 200" (`CharCounter`, no `mat-hint` do campo, à direita, ou numa linha abaixo dele; o leitor de tela ouve "120 de 200 caracteres") e validador de tamanho com a mensagem "Use no máximo N caracteres.". Nunca o atributo `maxlength`: ele corta em silêncio o texto colado.

**Botões começam com verbo** e dizem o resultado: "Fazer uma denúncia", "Continuar", "Copiar chave", "Baixar comprovante (.txt)", "Enviar mensagem". Na confirmação, os dois botões dizem o que fazem ("Sair" / "Ficar"), nunca "OK" / "Cancelar".

**Autor das mensagens.** Para o denunciante, a equipe aparece **só como "Equipe de apuração"**, sem nome, cargo ou foto. O próprio denunciante aparece como "Você".

**Nada de dado sensível em tela além do necessário.** O portal mostra só datas, sem hora (`portalDate`, `dd/MM/yyyy`), para não cruzar horários com outros registros. O backoffice mostra data e hora exatas (`staffDateTime`, `dd/MM/yyyy HH:mm:ss`). A linha do tempo do denunciante tem só data e status público, sem justificativas e sem quem tratou. Nunca coloque protocolo, chave ou trecho do relato no título da página, na URL ou numa notificação.

**Status público** (portal): Recebida, Em análise, Aguardando sua resposta, Encerrada, Concluída. Desfechos: Procedente, Parcialmente procedente, Improcedente.

## Fundamentos visuais

**Tema.** Material 3, gerado por `mat.theme` com `color-scheme: light dark`: claro ou escuro segue o sistema da pessoa. São quatro temas: `portal-light`, `portal-dark`, `backoffice-light`, `backoffice-dark`. Use sempre os papéis do Material (`--mat-sys-*`), nunca um hex solto.

**Cor.**

- Página: fundo `mat-sys-surface`, texto `mat-sys-on-surface`. Texto secundário (subtítulos, dicas, etapas não atuais): `mat-sys-on-surface-variant`.
- Links, ação principal e foco: `mat-sys-primary`. O rótulo do botão cheio é `mat-sys-on-primary`.
- Uma ação principal (`mat-flat-button`) por bloco; as demais são `mat-stroked-button` (contorno `mat-sys-outline`) ou `mat-button` (texto `mat-sys-primary`).
- Status sempre em par contêiner + "on": neutral `mat-sys-surface-container-high` + `mat-sys-on-surface`; info `mat-sys-primary-container` + `mat-sys-on-primary-container`; success `mat-sys-tertiary-container` + `mat-sys-on-tertiary-container` (terciária **verde**, própria, nos dois apps); warning `canal-warning-container` + `canal-on-warning-container` (par **amarelo** do canal, dos tons 90 e 30 da paleta amarela do Material); danger `mat-sys-error-container` + `mat-sys-on-error-container`. Os cinco fundos são distinguíveis entre si (ΔE\*ab ≥ 13 nos quatro temas; o limiar testado é 10) e todos os pares passam de 7:1. Mesmo assim, é o texto que diz o status: nunca dependa da cor (WCAG 1.4.1).
- Avisos de tempo: o do backoffice usa o par de atenção (`canal-warning-*`); o do portal, o par de erro com borda.
- Erro de campo: `mat-sys-error` sobre `mat-sys-surface`.
- Mensagens da "Equipe de apuração" ficam em `mat-sys-surface-container`; as do denunciante, na superfície da página.

**Tipo.** Roboto 400, 500 e 700, empacotada no bundle (nunca de um CDN). Escala do Material 3:

- Título da página (h1, `PageHeader`): `mat-sys-headline-small`.
- Títulos de seção (h2): `mat-sys-title-medium`. Legenda de grupo de opções: `mat-sys-title-small`.
- Texto corrido: tamanho do navegador (16px) em Roboto; apoio e dicas em `mat-sys-body-small`.
- Status, botões e o resumo de etapa: `mat-sys-label-large`.
- Protocolo e chave: `protocolo-valor` (title-medium em `monospace`, selecionável de uma vez).
- Termos de listas (`dt`, `DataList`) usam `mat-sys-title-small` (500) em `mat-sys-on-surface-variant`, abaixo do título da seção na hierarquia. A etapa atual e avisos em negrito usam `font-weight: 700`. Só os pesos 400, 500 e 700 do Roboto vão no bundle: o `check:styles` (código) e o `check:build` (build) reprovam qualquer outro.
- Na forma abreviada, use as variáveis da família Font: `font: var(--mat-sys-title-medium)`.

**Espaço e layout.** Uma única série, que existe no tema como propriedades CSS: `var(--canal-space-0125)`, `-025`, `-050`, `-0625`, `-075`, `-100`, `-125`, `-150` e `-200` (0.125 a 2rem). São os únicos valores de `margin`, `padding`, `gap` e `inset`; margem negativa com `calc(-1 * var(--canal-space-075))`. Margem lateral mínima `max(var(--canal-gutter-inline), env(safe-area-inset-left))` (16px). Botões lado a lado: gap `space-075` `space-100`, com quebra de linha (`FormActions`). Tudo precisa funcionar a 320px e com zoom de 200%: barras quebram linha, nunca rolam na horizontal. No backoffice, até `breakpoint-nav-drawer` (1023.98px) o menu é gaveta; o menu lateral fixo só aparece a partir de 1024 px.

**Larguras e tipos de página** (feature 018). As larguras também são propriedades CSS do tema, e o `check:styles` reprova largura literal (`width`, `min-width`, `max-width` e equivalentes lógicos). Toda página fica num contêiner (`PageContainer`, `<lib-page>`):

| Tipo de página                                                                                  | Contêiner                                                                                                      | Token                                                                      |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Portal: institucional e formulário (envio, consulta, acompanhamento)                            | coluna centralizada, com a barra do topo e o rodapé alinhados a ela; texto corrido até `--canal-width-reading` | `--canal-content-max-width` (72ch)                                         |
| Backoffice: moldura de todas as telas do `Shell` (listas, tabelas, painel, relatórios, detalhe) | centralizada                                                                                                   | `--canal-width-admin` (90rem, a única largura criada na feature 018)       |
| Backoffice: leitura (configurações, perfil, pedidos de identidade)                              | alinhada ao início da moldura                                                                                  | `--canal-content-max-width`                                                |
| Backoffice: entrada e código / primeiro acesso                                                  | centralizado                                                                                                   | `--canal-width-form-narrow` (28rem) / `--canal-width-first-access` (36rem) |
| Formulário estreito dentro de uma página (consulta, troca de senha, cadastro do autenticador)   | bloco do formulário                                                                                            | `--canal-width-form-medium` (32rem) / `--canal-width-form-narrow`          |

Campos ocupam a largura do formulário ou da coluna, nunca a da janela. Larguras em `ch` dependem da fonte do próprio elemento: contêineres de página usam a fonte do texto (`body-large`).

**Rolagem.** Uma barra só, a do documento, nos dois apps. No backoffice, o cabeçalho (barra do topo e aviso de expiração) é fixo (`sticky`) e o menu lateral (a partir de 1024 px) fica fixo na janela logo abaixo dele, com 256 px (token do Material `sidenav container-width`); a área de conteúdo do Material não tem altura fixa nem `overflow`, e cada tela nova abre no topo. Rolagem interna só nas regiões de tabela (`DataTable`), no gráfico mensal, no menu lateral mais alto que a janela e nos diálogos. Nenhum contêiner de página com altura fixa ou `overflow: hidden` escondendo conteúdo. Texto só para leitor de tela usa o utilitário único `.canal-visually-hidden` do tema (com `inset-inline-start: 0`, para não estender a área rolável de uma tabela).

**Bordas, raios e sombras.** Toda borda que delimita conteúdo usa `var(--canal-border)` (= `mat-sys-outline`, 3:1 ou mais sobre a superfície e os contêineres nos quatro temas); `mat-sys-outline-variant` só em divisor decorativo. Bordas de 1px (`border-hairline`) em cartões e chips; 2px (`border-strong`) só para chamar atenção (faixa de expiração, prazo de resposta). Raio de 8px (`mat-sys-corner-small`) em faixas e cartões do canal; pílula (`mat-sys-corner-full`) no status; o resto segue o Material (campo 4px, card 12px, diálogo 28px, botão pílula). O canal não cria sombras: só as elevações do Material (`mat-sys-level0`…`level5`).

**Movimento.** Nenhuma animação própria; só as transições padrão do Material.

**Estados.** Hover, foco e pressionado são as camadas de estado do Material (`mat-sys-hover-state-layer-opacity` 0.08, foco e pressionado 0.12). Botão desabilitado segue o Material (on-surface a 12% / 38%).

## Iconografia

O canal quase não usa ícones: **o significado está sempre no texto**. O único ícone hoje é o `menu` do botão da gaveta no backoffice, em **Material Symbols Outlined** (pacote `material-symbols`, empacotado no bundle do backoffice, com `aria-hidden="true"` e `aria-label` no botão). O portal não carrega fonte de ícones. Sem emoji, sem ícone decorativo, sem ícone sem rótulo. A fonte de ícones não foi copiada para este design system (o arquivo tem 4 MB); os previews mostram o botão com o rótulo em texto.

## Acessibilidade

O portal precisa atender **WCAG 2.1 AA** (constituição), com teste automático (axe) em toda tela; os dois apps rodam o axe também com os critérios AA da **WCAG 2.2** e em **claro e escuro** (prática desde a feature 006, sem emenda da constituição), além de 320 px e zoom de 200% nos dois esquemas.

- **Foco sempre visível**: `outline: 2px solid var(--mat-sys-primary)` com `outline-offset: 2px` em todo `:focus-visible` (`--canal-focus-ring`). Contraste do anel: pelo menos 4,9:1 em todas as superfícies e contêineres, nos quatro temas.
- **Troca de etapa ou de tela**: mova o foco para o h1 (`PageHeader.focus()`; o título tem `tabindex="-1"`).
- **Erros de campo** são anunciados: a região `aria-live="polite"` existe desde o início, o campo ganha `aria-describedby` e `aria-invalid` só quando o erro aparece (depois da interação).
- **Avisos de tempo** (expiração) usam `role="alert"`, não são modais e não tiram o foco de quem está digitando.
- **Carregamento**: `role="status"` + `aria-busy` + rótulo em texto. **Estado vazio**: sempre com texto.
- **Confirmação**: diálogo do app (`ConfirmDialog`, `role="alertdialog"`), nunca `window.confirm`.
- **Notificações** são anunciadas uma vez pelo LiveAnnouncer (erro assertivo, sucesso educado); o snackbar fica mudo para não repetir.
- **Contraste**: todos os pares de texto documentados passam de 4,5:1 nos quatro temas (veja a nota de cada cor). Bordas que delimitam conteúdo usam `canal-border` (≥3:1 sobre `mat-sys-surface`, `surface-container` e `surface-container-high`, medido pelo e2e); `mat-sys-outline-variant` (1,62:1) fica só para divisor decorativo.

## Privacidade que afeta o design

- **Nenhuma requisição externa.** Nada de CDN, fonte web, ícone remoto, imagem de terceiros, mapa, captcha, analytics ou vídeo incorporado. Fontes e ícones vêm de pacote npm e vão no bundle. A CSP é estrita (nonce + Trusted Types): nada de estilo ou script inline sem nonce, nada de `innerHTML` com texto cru.
- **A chave do denunciante aparece uma única vez**, na tela "Protocolo gerado", com: aviso em negrito de que não há recuperação, botões "Copiar protocolo", "Copiar chave" e "Baixar comprovante (.txt)", o aceite "Guardei o protocolo e a chave" e só então "Concluir". Sair antes pede confirmação. Recarregar apaga.
- **Nada na URL nem no navegador.** Protocolo, chave e relato nunca vão na URL, no título, em `localStorage`, `sessionStorage` ou cookie. As rotas levam só o nome da etapa (`/nova-denuncia/relato`).
- **Campos sensíveis** (chave, protocolo, relato) desligam o preenchimento automático (`appSensitiveInput`); a correção ortográfica fica só no texto livre.
- **Acesso com prazo.** O acompanhamento termina aos 15 minutos (aviso aos 13), sem renovação; o rascunho da denúncia é descartado após 30 minutos parado (aviso aos 25). A sessão da equipe expira por inatividade e no limite de 8 horas, com aviso 1 minuto antes. O motivo do encerramento aparece na tela de consulta ou de entrada, nunca num snackbar.
- **Dica de anonimato** visível na página inicial: "Para mais anonimato, use um dispositivo e uma rede pessoais, e não os da empresa."

## Componentes

Da entrada `@canal/shared/layout` (feature 018): `PageContainer` (largura por tipo de página). Da lib `@canal/shared` (feature 018): `PageSection` (seção com h2 e ações), `DataList` (lista de dados), `Notice` (aviso fixo), `LoadError` (erro de leitura com "Tentar de novo"), `FormActions` (barra de ações de formulário) e `CharCounter` (contador "123 / 5.000"). Da lib `@canal/shared`: `PageHeader` (com a ação principal da página em `[pageActions]`), `StatusChip`, `FormFieldError`, `ConfirmDialog`, `EmptyState`, `LoadingState`, `PagePlaceholder`, `SensitiveInput`, `Notification` (o `NotificationService`) e `DateFormats` (pipes `portalDate` e `staffDateTime`). Padrões de tela recorrentes dos apps: `WizardProgress`, `AttachmentPicker` (escolha de anexos do denunciante, com o aviso de metadados e as recusas no item) `IdentityStep` (identificação opcional, anônima por padrão), `ExpiryBanner` (portal), `SessionExpiryBanner` (backoffice), `ProtocolReceipt`, `MessageThread` `DataTable` (tabela de dados da caixa de denúncias: só a tabela rola na horizontal, nunca a página) `CaseActions` (bloco da tratativa no detalhe: ações só da lista da API, ação indisponível com o motivo em texto) `InternalNotes` (aba de notas internas com o aviso fixo) `CaseMessages` (aba de mensagens da equipe com o denunciante: autor pelo nome ou "Denunciante", aviso de que o denunciante vê "Equipe de apuração") `CaseTimeline` (linha do tempo da equipe, com autor e hora exata), `Attachments` (aba de anexos do detalhe: aviso fixo do antivírus, download por `Blob` e envio interno da equipe) `IdentityReveal` (pedido de revelação da identidade, contagem da janela pela hora da API e fila do DPO com decisão confirmada), `AuditTrail` (trilha de auditoria: linha de detalhes do registro e resultado da verificação de integridade), `Dashboard` (cartões do painel por perfil: número em texto, "100 ou mais" e atalho para a caixa filtrada), `ReportingCharts` (relatórios agregados: "Menos de 3" sem contas no front, tabelas de agregados e gráfico de barras em SVG próprio com a tabela dos mesmos números), `PrivacyNotice` (aviso de privacidade com versão, índice que leva o foco à seção e espaços reservados visíveis), `FaqAccordion` (perguntas da ajuda em acordeão do CDK com botões nativos) e `NotFound` (página não encontrada, que não repete o endereço). Os previews são reproduções estáticas em HTML e CSS com estes tokens; os componentes reais são Angular e não vêm num bundle.

## Fora deste design system

- Logotipo: não existe no código; o nome vai em texto puro.
- Fonte de ícones Material Symbols Outlined: não copiada (4 MB); só é usada no ícone `menu` do backoffice.
- Subconjuntos do Roboto além de latin e latin-ext (cirílico, grego, vietnamita, math, symbols): estão no bundle dos apps, mas não foram copiados.
- Raios compostos do Material (`mat-sys-corner-*-top`, `-start`, `-end`) e o token `--canal-focus-ring` (usa `var()`): descritos no texto, não como tokens.
- Exceções do `check:styles` (larguras, feature 018): o tamanho do indicador do acordeão da ajuda (`width: 0.5rem`, desenho da seta) e a largura mínima legível do gráfico mensal (`min-inline-size: 36rem`; abaixo dela só a região do gráfico rola). Os antigos literais isolados viraram tokens (gap 0.35rem da página inicial → `space-025`; margem negativa do relato → `calc(-1 * var(--canal-space-075))`; larguras de página → `--canal-width-*`). Pontos de quebra e a consulta de contêiner do detalhe (`1023.98px`, `599.98px`, `40rem`, `66rem`) continuam literais, com os nomes de `tokens.json` (consultas de mídia e de contêiner não aceitam `var()`), e a largura dos diálogos (`min(36rem, calc(100vw - 2rem))`) é configuração em TypeScript do `MatDialog`, fora do alcance da checagem.
- Espaçamento compacto das abas do detalhe (`.canal-tabs-compact .mdc-tab`, no tema): o rótulo vem do template do `MatTabHeader` e o Material não tem token para ele.
- Componentes do Material usados como vêm (toolbar, sidenav, lista de navegação, campos, radio, checkbox, card): aparecem dentro dos previews, sem cartão próprio.
