# Contrato de tela: Trilha de auditoria (`/auditoria`)

Textos fixos e comportamento conferidos pelos testes unitários e e2e.

## Cabeçalho

- `h1` "Trilha de auditoria"; subtítulo "Quem fez o quê e quando, com a verificação de integridade da cadeia."

## Verificação de integridade (seção `h2` "Integridade da cadeia")

| Estado      | O que aparece                                                                                                                                                |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| parado      | texto "Confere se algum registro da trilha foi alterado ou removido." e botão "Verificar integridade"                                                        |
| verificando | botão indisponível; `LoadingState` "Verificando a integridade da cadeia…"                                                                                    |
| íntegra     | chip `success` "Cadeia íntegra"; "{n} registros verificados em {dd/MM/aaaa HH:mm:ss}." (`1 registro`)                                                        |
| divergente  | chip `danger` "Cadeia com divergência"; "Primeiro registro divergente: nº {firstBrokenId}" em destaque; "{n} registros verificados antes dele."              |
| âncora      | acrescenta "A verificação partiu do registro nº {anchoredAt}, o primeiro depois do último expurgo." (`anchoredAt` é o id do registro-âncora, apesar do nome) |

O resultado vai num `role="status"` (íntegra) ou `role="alert"` (divergente). Erro: mensagem global e botão de volta.

## Filtros (`section` "Filtros")

| Campo                    | Controle            | Erro                                              |
| ------------------------ | ------------------- | ------------------------------------------------- |
| Pessoa da equipe (id)    | texto               | "Use o identificador completo da pessoa (UUID)."  |
| Ação                     | select ("Todas")    | —                                                 |
| Tipo de recurso          | select ("Todos")    | —                                                 |
| Identificador do recurso | texto               | "Use até 64 letras, números ou os sinais _ . : -" |
| De / Até                 | `input type="date"` | "A data final não pode ser anterior à inicial."   |

Botões "Aplicar filtros" (valida; com erro, nada é enviado e o foco vai ao primeiro campo com erro) e "Limpar
filtros" (só com filtro aplicado).

## Lista

- Carregando: `LoadingState` "Carregando a trilha…".
- Erro: "Não foi possível carregar a trilha." + "Tentar de novo".
- 400 na primeira página: "Não foi possível aplicar os filtros. Confira os valores e tente de novo." + "Limpar filtros".
- Vazia sem filtro: `EmptyState` "Nenhum registro na trilha."; com filtro: "Nenhum registro com esses filtros." +
  "Limpar filtros".
- Tabela (`caption` "Registros da trilha", região "Tabela da trilha de auditoria"): Registro, Data e hora, Ator,
  Ação, Recurso, Resultado, Detalhes.
  - Ator: "Denunciante", "Sistema" ou "Equipe" com o UUID.
  - Recurso: rótulo do tipo e, se houver, o identificador.
  - Resultado: chip "Sucesso" (`success`), "Negado" (`warning`), "Falha" (`danger`).
  - Detalhes: botão "Detalhes do registro {id}" (`aria-expanded`), abre a linha de detalhes.
- Linha de detalhes: `dl` com "Pessoa da equipe", "IP", "Navegador" (só ator equipe; `null` → "Não registrado") e
  "Detalhes do registro" com a `metadata` (lista aninhada) ou "Sem detalhes adicionais".
- "Carregar mais": anúncio "{n} registros carregados." (`1 registro carregado.`); falha: "Não foi possível carregar
  mais registros." + "Tentar de novo"; cursor recusado: lista recomeça e anuncia "A lista recomeçou do início.".

## Proibido

- IP ou navegador de `REPORTER` ou `SYSTEM` em qualquer lugar do DOM.
- `message` da API, valor de filtro ecoado em mensagem de erro, dados da trilha no título ou em armazenamento.
