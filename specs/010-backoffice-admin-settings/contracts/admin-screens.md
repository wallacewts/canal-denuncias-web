# Contrato das telas: Administração do backoffice

Textos fixos (voz do design system), papéis ARIA e comportamentos que os testes conferem.

## Rota e menu

| Rota             | `data.ability`                                              | Menu            |
| ---------------- | ----------------------------------------------------------- | --------------- |
| `/configuracoes` | `['settings.sla', 'retention.manage', 'categories.manage']` | "Configurações" |

Lista = "qualquer uma" (`routeAllowed`, usado pelo `permissionGuard` e pelo `Shell`). Sem nenhuma: `/acesso-negado`.
Título da página: "Configurações | Backoffice".

## Configurações (`SettingsPage`)

- `PageHeader`: "Configurações", subtítulo "Prazos de atendimento, retenção e categorias do formulário público."
- Seções (h2), cada uma só quando a pessoa tem a permissão:
  - "Prazos de atendimento" e "Retenção" (`settings.sla` ou `retention.manage`).
  - "Categorias" (`categories.manage`).
- Carregando: `LoadingState` por seção. Erro: "Não foi possível carregar {os prazos | as categorias}." + botão
  "Tentar de novo".

### Linha de parâmetro

| Chave                           | Nome                                | Ajuda                                                                                                                                                     |
| ------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sla.triageHours`               | Prazo de triagem                    | Tempo para uma denúncia recebida entrar em triagem.                                                                                                       |
| `sla.investigationDays`         | Prazo de apuração                   | Tempo para concluir a apuração depois da triagem.                                                                                                         |
| `reporter.replyDeadlineDays`    | Prazo de resposta do denunciante    | Tempo que o denunciante tem para responder quando a equipe pede.                                                                                          |
| `identityReveal.windowMinutes`  | Janela de revelação de identidade   | Por quanto tempo uma revelação de identidade aprovada fica disponível.                                                                                    |
| `retention.invalidDays`         | Retenção de denúncias inválidas     | Tempo até o expurgo de denúncias marcadas como inválidas.                                                                                                 |
| `retention.unsubstantiatedDays` | Retenção de denúncias improcedentes | Tempo até o expurgo de denúncias concluídas como improcedentes.                                                                                           |
| `attachments.reporterMaxFiles`  | Anexos por denúncia                 | Quantos arquivos o denunciante pode anexar a uma denúncia. (seção "Anexos do denunciante", unidade `COUNT` → "arquivos"; sucesso anuncia "Limite salvo.") |
| `retention.substantiatedDays`   | Retenção de denúncias procedentes   | Tempo até o expurgo de denúncias procedentes ou parcialmente procedentes.                                                                                 |

(Os textos de ajuda são revisados no implement contra o uso de cada chave na API.)

- Editável: `mat-form-field` com rótulo = nome, sufixo = unidade, dica "De {min} a {max} {unidade}." e
  "Alterado em {dd/MM/yyyy HH:mm:ss}"; botão "Salvar" (indisponível sem mudança, inválido ou em envio).
- Só leitura: `dt` nome, `dd` "{valor} {unidade}" e "Alterado em …"; sem campo.
- Erro de campo: "Informe um valor.", "Use um número inteiro.", "Use um valor de {min} a {max} {unidade}.".
- 400: "Valor não aceito. Use um valor de {min} a {max} {unidade}." no campo.
- 403/404: "Este prazo mudou ou você não pode mais alterá-lo." em `role="alert"` na página e recarga.
- Sucesso: "Prazo salvo." na região `role="status"` da página (`settings-announcer`), como as outras telas do
  backoffice (o `NotificationService` fica para a base de erros).

### Aviso da retenção

Faixa fixa no formato do aviso do `InternalNotes` (negrito, borda `var(--canal-border)`, `mat-sys-surface-container`),
sempre visível na seção Retenção, sem `role="alert"`:

> Mudar um prazo de retenção vale só para denúncias encerradas depois da mudança. As datas de expurgo já calculadas não
> mudam. Os backups são mantidos por tempo indeterminado e não são alcançados pelo expurgo.

### Categorias

- Texto de apoio: "Só as categorias ativas aparecem no formulário de denúncia, na ordem abaixo. O código não muda depois
  de criado, e nenhuma categoria é excluída: desative a que não usar mais."
- Botão "Nova categoria" (`mat-flat-button`).
- Tabela: Ordem, Código, Nome, Descrição ("Sem descrição"), Situação ("Ativa"/"Inativa"), Ações ("Editar",
  "Desativar" ou "Reativar"; nome acessível com o nome da categoria: "Editar Vazamento de dados"). Abaixo de 600 px,
  cartões. Vazia: `EmptyState` "Nenhuma categoria cadastrada."
- Diálogo "Nova categoria" / "Editar categoria": Código (dica "Letras maiúsculas, números e _. Não muda depois."),
  Nome (contador "N de 80 caracteres"), Descrição (contador "N de 500 caracteres"), Ordem (dica "Menor aparece
  primeiro."); botões "Criar categoria"/"Salvar alterações" e "Cancelar".
- Erros: código inválido "Use de 2 a 40 letras maiúsculas, números ou _, começando por letra."; "Informe o código.";
  "Informe o nome."; "Use no máximo N caracteres."; ordem "Use um número inteiro de 0 a 1.000.000."; 409 "Este código
  já está em uso."; 400 "Alguns dados não foram aceitos. Revise os campos destacados e tente de novo."; 404
  "Esta categoria não foi encontrada." em `role="alert"` na seção + recarga.
- Desativar: `ConfirmDialog` "Desativar {nome}?" / "A categoria some do formulário de denúncia, mas continua nas
  denúncias que já a usam. Você pode reativá-la depois." / "Desativar" / "Manter ativa".
- Sucesso (região `status` da página): "Categoria criada.", "Categoria salva.", "Categoria desativada.",
  "Categoria reativada.".

## Meu perfil: sessões (`OwnSessionsSection`)

- h2 "Sessões abertas", texto "Navegadores em que você está conectado ao backoffice."
- Tabela (cartões abaixo de 600 px): Criada em, Último uso, IP, Navegador, Ações. "Não informado" para IP ou navegador
  nulos. A atual: "Esta sessão" (texto, junto da data de criação) e botão "Sair desta sessão"; as outras: "Encerrar
  sessão" (nome acessível com a data de criação).
- Encerrar outra: `ConfirmDialog` "Encerrar esta sessão?" / "Quem estiver usando esse navegador vai precisar entrar de
  novo." / "Encerrar sessão" / "Manter". Sucesso: "Sessão encerrada.". 404: "Essa sessão já estava encerrada." +
  recarga.
- Sair desta sessão: `ConfirmDialog` "Sair do backoffice?" / "Você vai precisar entrar de novo." / "Sair" / "Ficar";
  depois, o mesmo do "Sair" do menu (login com "Você saiu do backoffice.").
- Erro ao carregar: "Não foi possível carregar suas sessões." + "Tentar de novo"; o resto da página continua.

## Entrada: excesso de tentativas

- Senha e código: 429 → `role="alert"` "Muitas tentativas em pouco tempo. Aguarde N minuto(s) e tente de novo." e botão
  ("Entrar" / "Verificar") `disabled` até o fim; sem `Retry-After` válido: "Muitas tentativas em pouco tempo. Aguarde
  alguns minutos e tente de novo.", botão disponível.
- No código, o 429 deixa de ir para a base de erros (sem snackbar).
- 401 da senha: "E-mail ou senha inválidos." (sem mudança). 423 do código: "Muitas tentativas em pouco tempo. Aguarde
  alguns minutos e tente de novo.", sem espera e com o botão disponível.
