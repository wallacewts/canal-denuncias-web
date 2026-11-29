# Contrato: `tooManyAttempts` (`@canal/shared/rate-limit`)

```ts
export const TOO_MANY_MESSAGES_LEAD = 'Muitas mensagens em pouco tempo.';

export function tooManyAttempts(
  retryAfter: string | null,
  lead?: string, // padrão 'Muitas tentativas em pouco tempo.'
): { message: string; waitMs: number | null };
```

| `Retry-After`                                | `message` (com a abertura padrão)                                         | `waitMs` |
| -------------------------------------------- | ------------------------------------------------------------------------- | -------- |
| `'1'`, `'60'`, `'0'`                         | Muitas tentativas em pouco tempo. Aguarde 1 minuto e tente de novo.       | s × 1000 |
| `'61'`                                       | … Aguarde 2 minutos e tente de novo.                                      | 61000    |
| `' 840 '`                                    | … Aguarde 14 minutos e tente de novo.                                     | 840000   |
| `null`, `''`, `'XQZ'`, `'-5'`, `'1.5'`, data | Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo. | `null`   |

- O valor recebido nunca aparece na mensagem.
- Usuários: portal `tracking-access-page.ts` (abertura do acesso, `TOO_MANY_ATTEMPTS`) e `tracking-messages.ts` (envio,
  `TOO_MANY_MESSAGES`, com `TOO_MANY_MESSAGES_LEAD`); backoffice `AttemptsWait` (`login-page.ts` e
  `mfa-challenge-page.ts`).
