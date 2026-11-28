# Contrato: telas da equipe (`/usuarios`)

Rota existente `/usuarios` dentro do `Shell`, com `data.ability: 'users.manage'` (feature 004). Título "Usuários |
Backoffice". Sem rotas novas: cadastro, edição e confirmações são diálogos. Nenhum dado na URL.

## Lista

- Cabeçalho: título "Usuários e perfis", subtítulo "Equipe interna, perfis de acesso e situação das contas." e botão
  "Cadastrar pessoa".
- Filtros: "Status" (Todos, Ativa, Bloqueada, Desativada) e "Perfil" (Todos e os cinco perfis), mais "Limpar filtros".
- Cartão por pessoa: nome (título), e-mail, perfis, chips de status e de segundo fator, "Aguardando o primeiro acesso"
  quando a troca da senha provisória está pendente, "Último acesso: <data e hora>" ou "Nunca entrou", menu "Ações".
- Na própria linha: marcação "Você" ao lado do nome.
- Vazia com filtros: "Ninguém com esses filtros." com "Limpar filtros". Erro: "Não foi possível carregar a equipe." com
  "Tentar de novo".
- "Carregar mais" abaixo da lista, só quando há próxima página; o resultado é anunciado ("Mais N pessoas carregadas.").

## Menu "Ações"

| Ação                    | Quando aparece                 | Própria linha |
| ----------------------- | ------------------------------ | ------------- |
| Corrigir nome           | sempre                         | sim           |
| Perfis                  | sempre                         | só leitura    |
| Bloquear                | status `ACTIVE`                | não           |
| Desativar               | status `ACTIVE` ou `BLOCKED`   | não           |
| Reativar                | status `BLOCKED` ou `DISABLED` | não           |
| Redefinir segundo fator | `mfaEnabled = true`            | não           |

## Textos das confirmações

- **Bloquear**: título "Bloquear <nome>?"; mensagem "A pessoa não consegue entrar enquanto estiver bloqueada, e as
  sessões abertas dela são encerradas agora. Você pode reativar depois."; botões "Bloquear" e "Manter acesso".
- **Desativar**: título "Desativar <nome>?"; mensagem "Use quando a pessoa sai da equipe. Ela não consegue mais entrar,
  e as sessões abertas dela são encerradas agora. O cadastro continua no histórico e pode ser reativado."; botões
  "Desativar" e "Manter acesso".
- **Reativar**: título "Reativar <nome>?"; mensagem "A pessoa volta a poder entrar com a senha e o segundo fator que
  já tem."; botões "Reativar" e "Manter como está".
- **Redefinir segundo fator**: título "Redefinir o segundo fator de <nome>?"; mensagem "O aplicativo autenticador e os
  códigos de recuperação atuais deixam de valer, e as sessões abertas dela são encerradas. No próximo login, ela vai
  cadastrar o autenticador de novo."; botões "Redefinir" e "Manter o atual".

## Cadastro

- Diálogo "Cadastrar pessoa": "Nome", "E-mail" e "Perfis" (caixas de seleção com a descrição de cada perfil); botões
  "Cadastrar" e "Cancelar".
- Erros na tela: "Informe o nome.", "O nome pode ter até 120 caracteres.", "Informe o e-mail.", "Informe um e-mail
  válido.", "O e-mail pode ter até 254 caracteres.", "Marque ao menos um perfil."
- 409 `EMAIL_ALREADY_REGISTERED`: "Já existe uma pessoa da equipe com este e-mail." no campo de e-mail.

## Senha provisória (uma única vez)

- Título "Senha provisória de <nome>"; texto "Entregue esta senha à pessoa por um canal seguro (pessoalmente ou por
  telefone, nunca por e-mail ou chat). Ela será pedida para trocar a senha e cadastrar o segundo fator no primeiro
  acesso. Depois de fechar, a senha não pode ser vista de novo."
- A senha em fonte monoespaçada, selecionável; "Copiar" → "Senha copiada." ou "Não foi possível copiar. Selecione a
  senha e copie manualmente."; botão "Fechar".

## Nome

- Diálogo "Corrigir nome": campo "Nome" (1 a 120); botões "Salvar" e "Cancelar". O e-mail aparece só como texto.

## Perfis

- Diálogo "Perfis de <nome>": caixas de seleção com nome e descrição (research R6); "Salvar" só habilitado quando o
  conjunto muda e há ao menos um marcado; "Marque ao menos um perfil."
- Própria linha: todos os controles desabilitados e o texto "Seus perfis só podem ser alterados por outro
  administrador." ligado a eles; só o botão "Fechar".

## Mensagens das recusas

| Situação                                         | Texto                                                                                                                          |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| 409 `LAST_ACTIVE_ADMIN`                          | "O sistema precisa ter ao menos um administrador ativo. Cadastre ou reative outro administrador antes."                        |
| 409 `USER_HAS_ASSIGNED_REPORTS` (desativar)      | "Essa pessoa tem N denúncias atribuídas. Peça ao gestor de compliance para reatribuí-las antes de desativar."                  |
| 409 `USER_HAS_ASSIGNED_REPORTS` (tirar Analista) | "Essa pessoa tem N denúncias atribuídas. Peça ao gestor de compliance para reatribuí-las antes de tirar o perfil de Analista." |
| 404                                              | "Essa pessoa não foi encontrada. A lista foi atualizada."                                                                      |
| 403 sem `users.manage` depois de reler o `/me`   | tela de acesso negado (feature 004)                                                                                            |

"N" no singular quando for 1 ("1 denúncia atribuída").

## Sucesso (anunciado em região `role="status"`)

"Pessoa cadastrada.", "Nome atualizado.", "Perfis atualizados.", "<nome> foi bloqueada.", "<nome> foi desativada.",
"<nome> foi reativada.", "Segundo fator de <nome> redefinido."

## Design system

A tela segue `docs/design-system/`: confirmações com os dois botões dizendo o que fazem (nunca "Cancelar" ou "OK");
cartões com borda `mat-sys-outline` (≥ 4,27:1; `outline-variant` não passa de 3:1) e raio `mat-sys-corner-small`; nome
da pessoa em `mat-sys-title-medium`; termos da lista (`dt`) em 700 (só 400, 500 e 700 estão no bundle); `StatusChip`
com success só em "Ativa", warning em "Bloqueada", "Sem segundo fator" e "Aguardando o primeiro acesso" e neutral em
"Desativada", "Você" e "Segundo fator cadastrado" (success e info têm a mesma cor até a DSYS-04). Formulários em
diálogo mantêm "Cancelar", porque não são confirmação.

## Foco e acessibilidade

- Diálogos com foco no primeiro campo (formulários) ou no título (senha provisória). As confirmações usam o
  `ConfirmDialog` da lib, que põe o foco no botão que não muda nada ("Manter acesso", "Manter o atual"), o mais seguro
  numa confirmação de ação destrutiva; a lib é compartilhada com as features 002 a 004 e não muda nesta feature.
- Retorno do foco ao botão que abriu: "Cadastrar pessoa" depois do cadastro e da senha provisória; o botão "Ações" da
  pessoa depois de qualquer ação do menu. Durante a chamada, esse botão fica indisponível sem perder o foco
  (`disabledInteractive`, com os itens do menu desabilitados).
- Controles desabilitados com a explicação ligada por `aria-describedby`.
- Chips com texto; nada só por cor. Lista e diálogos usáveis em 320 px e com zoom de 200%, só com teclado.
