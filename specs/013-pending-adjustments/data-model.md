# Data model: feature 013

Sem dados novos da API nem estado novo. Dois formatos existentes mudam de lugar ou de valor:

## Dados do aviso (`PrivacyNoticeData`, feature 009)

| Campo                             | Valor                                                 | Origem                          |
| --------------------------------- | ----------------------------------------------------- | ------------------------------- |
| `organization.controllerName`     | Empresa Exemplo Ltda.                                 | exemplo (decisão do usuário)    |
| `organization.controllerDocument` | 00.000.000/0001-00                                    | exemplo                         |
| `organization.controllerAddress`  | Rua Exemplo, 100, Centro, São Paulo/SP, CEP 00000-000 | exemplo                         |
| `organization.dpoName`            | Encarregado Exemplo                                   | exemplo                         |
| `organization.dpoContact`         | dpo@exemplo.com.br                                    | exemplo                         |
| `retentionDays.invalid`           | 180                                                   | `retention.invalidDays` (API)   |
| `retentionDays.unsubstantiated`   | 365                                                   | `retention.unsubstantiatedDays` |
| `retentionDays.substantiated`     | 1825                                                  | `retention.substantiatedDays`   |

Versão `1.0`, data `2026-11-28` e `status: 'validated'` ficam iguais.

## Resultado do 429 (`tooManyAttempts`)

`{ message: string; waitMs: number | null }`: `waitMs` é o `Retry-After` em milissegundos quando é um número inteiro de
segundos; senão `null` e a mensagem diz "alguns minutos". Contrato em `contracts/too-many-attempts.md`.
