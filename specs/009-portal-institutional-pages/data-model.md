# Data model: páginas institucionais (feature 009)

Só dados estáticos do app, sem persistência e sem API. Tipos em TypeScript, nomes em inglês, textos em português.

## PrivacyNoticeData (`features/privacy/privacy-notice.content.ts`)

| Campo                             | Tipo                              | Regra                                                              |
| --------------------------------- | --------------------------------- | ------------------------------------------------------------------ |
| `version`                         | `string`                          | Não vazio. Muda a cada texto publicado.                            |
| `date`                            | `string` (ISO `yyyy-MM-dd`)       | Data da versão; exibida com `portalDate`.                          |
| `status`                          | `'for-dpo-review' \| 'validated'` | `for-dpo-review` mostra a faixa de validação pendente.             |
| `organization.controllerName`     | `string \| null`                  | `null` = espaço reservado "nome do controlador".                   |
| `organization.controllerDocument` | `string \| null`                  | CNPJ; "CNPJ do controlador".                                       |
| `organization.controllerAddress`  | `string \| null`                  | "endereço do controlador".                                         |
| `organization.dpoName`            | `string \| null`                  | Nome do encarregado ou da função; "nome do encarregado".           |
| `organization.dpoContact`         | `string \| null`                  | Canal de contato (e-mail ou formulário); "contato do encarregado". |
| `retentionDays.invalid`           | `number \| null`                  | Dias, 30 a 3.650 (D65); "prazo para denúncia inválida".            |
| `retentionDays.unsubstantiated`   | `number \| null`                  | Idem; "prazo para denúncia improcedente".                          |
| `retentionDays.substantiated`     | `number \| null`                  | Idem; "prazo para denúncia procedente".                            |

**Regras de validação** (teste `privacy-notice.content.spec.ts`):

- `version` e `date` não vazios; `date` é uma data válida.
- Prazo preenchido é inteiro entre 30 e 3.650.
- Campos `null` não impedem `status === 'validated'`; `pendingFields(data)` devolve os rótulos dos campos `null`, e o
  teste fixa a lista atual (os 8 campos), que é a pendência registrada.
- As seções obrigatórias existem, na ordem de FR-001 (ids estáveis).

**Transição de estado**: `for-dpo-review` → `validated`, só por mudança no arquivo (pull request), depois da aprovação do
DPO e do jurídico, com `version` e `date` novas. O texto entregue nasce `validated` (validação informada pelo usuário em
28/11/2026). Voltar a `for-dpo-review` é permitido quando o texto muda e ainda não foi
aprovado.

## NoticeSection, NoticeBlock e TextPart

```ts
type FieldRef = { field: OrganizationField | RetentionField }; // referência a um campo acima
type TextPart = string | FieldRef;
type NoticeBlock =
  | { kind: 'paragraph'; parts: readonly TextPart[] }
  | { kind: 'list'; items: readonly (readonly TextPart[])[] };
interface NoticeSection {
  id: string; // âncora estável, sem acento (ex.: 'para-que-usamos')
  title: string; // h2
  blocks: readonly NoticeBlock[];
}
```

Uma função pura `resolvePart(part, data)` devolve `{ text, placeholder: boolean }`: texto do campo preenchido (prazo como
"180 dias"), ou `[a preencher: <rótulo>]` com `placeholder: true`. O componente só interpola o resultado.

## FaqItem (`features/help/help.content.ts`)

| Campo      | Tipo                         | Regra                    |
| ---------- | ---------------------------- | ------------------------ |
| `id`       | `string`                     | Estável, sem acento.     |
| `question` | `string`                     | Termina com "?".         |
| `answer`   | `readonly AnswerParagraph[]` | Pelo menos um parágrafo. |

`AnswerParagraph = readonly (string | { link: '/' | '/nova-denuncia' | '/consultar' | '/privacidade'; text: string })[]`.

Teste `help.content.spec.ts`: as cinco perguntas obrigatórias da PINF-03 existem; todo link aponta para uma rota do portal.

## Unavailability (`features/new-report/service-unavailable.ts`)

- `SERVICE_UNAVAILABLE_STATUSES = [502, 503, 504] as const`.
- `isServiceUnavailable(error: unknown): boolean`, verdadeiro para `HttpErrorResponse` com status da lista.
- `SubmitFailure` da revisão ganha `'unavailable'`; o estado da etapa de categoria ganha `'unavailable'` além de `'error'`.
