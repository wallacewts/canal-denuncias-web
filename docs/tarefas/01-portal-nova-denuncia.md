# 01 · Portal: nova denúncia

**Objetivo:** o wizard que o denunciante usa para relatar o incidente, do tipo de denunciante até o envio. O rascunho
fica só em memória e nada do relato passa pela URL.

**Depende de (backend):** CAT-01, REP-02. Anexos e identificação dependem de ATT-02 e IDV-01 (prontos: features 013 e
014 da API).

**Telas existentes:** `features/new-report/new-report-wizard.ts`, `steps/*`, `review-page.ts` (rotas
`/nova-denuncia/*`).

---

### PNEW-01 · Rascunho em memória e navegação do wizard

**Estimativa:** M · **Marco:** MVP · **Depende de:** FTRV-10

- **Telas e componentes:** `NewReportWizard`, store do rascunho, guard das etapas.

**Critérios de aceite**

- [x] O rascunho vive só em memória. A URL leva apenas o nome da etapa (`/nova-denuncia/relato`).
- [x] Não é possível pular etapas obrigatórias pela URL: o guard volta para a primeira etapa pendente.
- [x] Recarregar ou fechar a aba avisa que o rascunho será perdido (`beforeunload`). Isso é intencional: nada é salvo
      no navegador.
- [x] Indicador de progresso com o nome e o número da etapa, acessível a leitor de tela.
- [x] Anexos e identificação ficam ocultos enquanto PNEW-07 e PNEW-08 não estiverem prontas (entraram na feature 014:
      o wizard tem 7 etapas).

> Feature 002: concluído.

### PNEW-02 · Etapa: tipo de denunciante

**Estimativa:** P · **Marco:** MVP · **Depende de:** PNEW-01

**Critérios de aceite**

- [x] Opções Colaborador, Parceiro e Terceiro, enviadas como `EMPLOYEE`, `PARTNER` e `THIRD_PARTY`.
- [x] Texto explica que a escolha não identifica a pessoa.

> Feature 002: concluído.

### PNEW-03 · Etapa: categoria

**Estimativa:** P · **Marco:** MVP · **Depende de:** PNEW-01, CAT-01

- **Endpoints:** `GET /api/public/v1/categories`.

**Critérios de aceite**

- [x] Mostra nome e descrição de cada categoria ativa, na ordem da API.
- [x] Estados de carregamento e de erro, com opção de tentar de novo.

> Feature 002: implementado e testado contra o servidor simulado (`tools/mock-api`) e integrado à API real pelo cliente gerado (T047 a T050; `docs/validacoes/integracao-envio.md`).

### PNEW-04 · Etapa: relato

**Estimativa:** M · **Marco:** MVP · **Depende de:** PNEW-01, REP-02

Campos de `ReportContentV1`: descrição, quando aconteceu, onde, sistemas afetados, tipos de dados, como soube e
evidências.

**Critérios de aceite**

- [x] Descrição obrigatória de 100 a 10.000 caracteres, com contador. Demais textos até 2.000, como em REP-02.
- [x] "Quando aconteceu" aceita data exata ou só mês e ano.
- [x] Tipos de dados em seleção múltipla (dados pessoais, financeiros, credenciais, outros).
- [x] Orientação curta: descrever fatos, e não incluir dados que identifiquem quem denuncia se a pessoa quer ficar
      anônima.
- [x] Mensagens de validação ligadas aos campos e anunciadas (FTRV-07).

> Feature 002: implementado e testado contra o servidor simulado (`tools/mock-api`) e integrado à API real pelo cliente gerado (T047 a T050; `docs/validacoes/integracao-envio.md`).

### PNEW-05 · Etapa: envolvidos

**Estimativa:** P · **Marco:** MVP · **Depende de:** PNEW-01

**Critérios de aceite**

- [x] Etapa opcional. Até 20 envolvidos, cada um com nome e função opcionais.
- [x] Adicionar e remover por teclado, com o foco indo para a linha nova.
- [x] Nome e função de cada envolvido com até 200 caracteres (não 2.000), decisão da API na feature 009 (minimização);
      ajuste na PNEW-09.

> Feature 002: concluído. O limite de 200 caracteres para nome e função entrou pela PNEW-09.

### PNEW-06 · Revisão e envio

**Estimativa:** M · **Marco:** MVP · **Depende de:** PNEW-02 a PNEW-05, REP-02

- **Telas e componentes:** `ReviewPage`.
- **Endpoints:** `POST /api/public/v1/reports`.

**Critérios de aceite**

- [x] Mostra tudo o que será enviado, com link para editar cada etapa.
- [x] Link para o aviso de privacidade antes do botão de enviar.
- [x] O botão fica desabilitado durante o envio (sem envio duplicado).
- [x] Com 201, guarda `protocol`, `accessKey` e `receivedOn` só em memória (confirmado na API, feature 009: a chave tem
      28 caracteres em 7 grupos de 4, igual ao simulador, e `receivedOn` é a data no fuso `America/Sao_Paulo`), limpa o
      rascunho e vai para
      `/nova-denuncia/protocolo` (PACC-01).
- [x] Com erro, o rascunho continua intacto e a mensagem segue FTRV-02.

> Feature 002: implementado e testado contra o servidor simulado (`tools/mock-api`) e integrado à API real pelo cliente gerado (T047 a T050; `docs/validacoes/integracao-envio.md`).

### PNEW-07 · Etapa: anexos

**Estimativa:** M · **Marco:** Produção · **Depende de:** PNEW-06, PACC-03, ATT-02

Os arquivos são escolhidos no wizard e enviados logo depois da criação da denúncia, com o token de acompanhamento
aberto automaticamente com o protocolo e a chave recém-criados.

- **Endpoints:** `POST /api/public/v1/tracking/sessions`, `POST /api/public/v1/me/attachments`.

**Critérios de aceite**

- [x] Validação no navegador igual à da API (ATT-01): até 5 arquivos, 10 MB cada, PDF, PNG, JPEG e TXT.
- [x] Texto avisa que metadados (autor, GPS) são removidos no servidor e sugere conferir o arquivo antes.
- [x] Progresso por arquivo. Se algum falhar, a tela do protocolo informa e orienta a reenviar pelo acompanhamento.
- [x] O nome do arquivo não aparece na URL nem no console.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

> Feature 014: concluído. Os arquivos ficam só no rascunho em memória; depois do 201, a tela do protocolo mostra o
> protocolo e a chave na hora e o andamento de cada anexo (situação por arquivo, sem porcentagem: o cliente gerado só
> entrega a resposta final). A credencial do wizard fica só no serviço do fluxo e vai por `REPORTER_BEARER`, sem trocar a
> de um acompanhamento aberto na mesma aba, e é encerrada no fim (`DELETE /tracking/sessions/current`). A quantidade é
> parâmetro da API (`attachments.reporterMaxFiles`, sem rota pública): o navegador usa o padrão 5 e o 409
> `ATTACHMENT_LIMIT_REACHED` (com `details.max`) é a fonte da verdade. Proxy do portal com 11 MB só na rota de envio
> (`docs/validacoes/anexos-proxy.md`).

### PNEW-08 · Etapa: identificação opcional

**Estimativa:** M · **Marco:** Produção · **Depende de:** PNEW-01, IDV-01

- **Endpoints:** campo `identity` em `POST /api/public/v1/reports`.

**Critérios de aceite**

- [x] A opção padrão é "Não quero me identificar".
- [x] Explica que a identidade fica lacrada, que só é revelada com justificativa e aprovação de outra pessoa, e que
      toda revelação é auditada.
- [x] Campos: nome, contato e cargo. **Ajuste pela API (IDV-01, feature 014 da API):** com "Quero me identificar", o
      nome é obrigatório; cargo e contato são opcionais; cada um de 1 a 200 caracteres, não só espaços. A revisão mostra se
      a pessoa se identificou.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

> Feature 014: concluído. Sem identificação, o corpo do envio não tem `identity` (nunca objeto vazio); voltar para "Não
> quero me identificar" apaga o que foi digitado. O 503 `IDENTITY_SERVICE_UNAVAILABLE` tem mensagem própria na revisão,
> com o rascunho intacto; a pessoa decide editar a identificação para enviar sem se identificar.

### PNEW-09 · Limite de 200 caracteres para os envolvidos

**Estimativa:** P · **Marco:** MVP · **Prioridade:** entra junto com a integração do envio (T047 a T050 da feature 002),
quando a API publicar a rota · **Depende de:** PNEW-05, REP-02 (feature 009 da API)

A API decidiu, na feature 009 (envio de denúncias), que `name` e `role` de cada envolvido têm no máximo 200 caracteres,
e não 2.000 como os demais textos do relato (minimização de dados).

**Critérios de aceite**

- [x] Etapa de envolvidos com `maxlength` de 200 em nome e função, contador e validação ligada ao campo ("Use no máximo
      200 caracteres."), sem afetar os outros textos do relato (continuam até 2.000).
- [x] Revisão e rascunho em memória respeitam o mesmo limite; nada é cortado em silêncio.
- [x] Simulador (`tools/mock-api`) recusa nome ou função com mais de 200 caracteres, como a API (400 de validação).
- [x] Testes unitários e e2e com os limites (200 aceito, 201 recusado) no wizard e no simulador.
- [x] Conferido contra `openapi/public.json` na integração (T050 da feature 002).
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

> Concluída com a integração do envio (T047 a T050 da feature 002). O limite é um validador (`Validators.maxLength`),
> sem o atributo `maxlength`, que cortaria o texto colado em silêncio; o contador fica no `mat-hint` de cada campo.
