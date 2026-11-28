# Contratos de tela: páginas institucionais (feature 009)

Não há contrato de API novo: nenhuma rota nova é chamada. Este arquivo fixa as rotas, os textos que os testes conferem e
os cenários novos do simulador.

## Rotas do portal

| Caminho        | Título da aba                                 | Componente (`loadComponent`)                                             |
| -------------- | --------------------------------------------- | ------------------------------------------------------------------------ |
| `/privacidade` | `Aviso de privacidade \| Canal de Denúncias`  | `features/privacy/privacy-notice-page` (existente)                       |
| `/ajuda`       | `Ajuda \| Canal de Denúncias`                 | `features/help/help-page` (troca o placeholder)                          |
| `**`           | `Página não encontrada \| Canal de Denúncias` | `features/not-found/not-found-page` (novo; substitui o `redirectTo: ''`) |

O curinga continua a última rota. `/nova-denuncia/<desconhecido>` cai no curinga da raiz (research R6).

## Aviso de privacidade (página e diálogo)

- h1 da página: "Aviso de privacidade" (`PageHeader`); no diálogo, o título do diálogo com o mesmo texto.
- Linha de versão, logo abaixo do título: `Versão {version} · atualizada em {dd/MM/yyyy}` (`data-testid="notice-version"`).
- Só se `status === 'for-dpo-review'`: faixa `role="note"` (`data-testid="notice-review-banner"`) com
  "Versão para validação do DPO. Este texto ainda pode mudar.". O texto entregue é `validated`, então a faixa não aparece.
- Índice: `nav` com `aria-label="Seções do aviso"` e uma lista de botões (`mat-button`, texto = título da seção); o clique
  rola até o `h2` da seção (`scrollIntoView`) e põe o foco nele (`h2` com `tabindex="-1"`). A URL não muda (sem
  fragmento e sem `anchorScrolling`). Só na página (no diálogo, o índice fica oculto).
- Seções: `section` com `h2` (`tabindex="-1"`, `id` estável, em português sem acento, por exemplo `para-que-usamos`), na ordem de FR-001.
- Espaço reservado: `<span class="placeholder" data-testid="placeholder">[a preencher: {rótulo}]</span>`.
- Nada de `innerHTML`: todo trecho é interpolado.

## Ajuda

- h1 "Ajuda" com o subtítulo do `help-faq-text.md`.
- `cdkAccordion` com `multi`; cada pergunta é um `h2` com um `<button>` (`aria-expanded`, `aria-controls`), fechado no
  início; a resposta é uma região (`role="region"`, `aria-labelledby`, `hidden` quando fechada) com parágrafos e links
  internos (`routerLink`). Research R4.

## Página não encontrada

- h1 "Página não encontrada".
- Texto: "O endereço que você abriu não existe no canal. Confira se ele foi digitado certo ou use um dos caminhos abaixo."
- Ações: "Ir para o início" (`mat-flat-button`, `/`), "Fazer uma denúncia" (`mat-stroked-button`, `/nova-denuncia`),
  "Consultar uma denúncia" (`mat-stroked-button`, `/consultar`).
- Não lê nem mostra o endereço atual.

## Indisponibilidade no envio

Indisponível = HTTP 502, 503 ou 504 (`SERVICE_UNAVAILABLE_STATUSES`, `features/new-report/service-unavailable.ts`).

| Tela               | Antes                                                                                                         | Depois                                                                                                                                                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Etapa de categoria | Erro: "Não foi possível carregar as categorias. O que você já preencheu continua guardado." + snackbar padrão | Para 502/503/504: "O canal está indisponível no momento. O que você já preencheu continua guardado: tente de novo mais tarde." (`role="alert"`), "Voltar" e "Tentar de novo", sem snackbar. 500 e falta de conexão: como antes.          |
| Revisão (envio)    | Mensagem `generic` + snackbar "Algo deu errado do nosso lado…"                                                | Para 502/503/504: falha `unavailable`, "O canal está indisponível no momento. O seu rascunho continua aqui: tente enviar de novo mais tarde." (`role="alert"`), sem snackbar; rascunho intacto; "Tentar de novo" envia o mesmo rascunho. |

`SUBMIT_HANDLED_STATUSES` passa a `[409, 413, 502, 503, 504]`. A leitura das categorias passa a usar
`API_CALLER_HANDLES` com `[502, 503, 504]` (de `@canal/shared/http`, nunca do barril).

## Simulador (`tools/mock-api/server.mjs`, `e2e/support/mock-api.ts`)

| Cenário      | Valor novo    | Resposta                                     |
| ------------ | ------------- | -------------------------------------------- |
| `categories` | `unavailable` | 503 sem `code`, `no-store` (`unavailable()`) |
| `submit`     | `unavailable` | 503 sem `code`, `no-store` (`unavailable()`) |

Os demais valores não mudam. `tools/mock-api/server.test.mjs` cobre os dois.
