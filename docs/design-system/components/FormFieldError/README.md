# FormFieldError

Mensagem de erro acessível de um campo: a região `aria-live="polite"` existe desde o início e o texto só aparece depois que a pessoa interage.

**Seletor:** `<lib-form-field-error>` + diretiva `[libFieldError]` no campo (`@canal/shared`).

**O consumidor fornece:** `control` (o `AbstractControl`) e `messages`, um texto por chave de validador (`{ required: 'Descreva o que aconteceu.' }`). Sem texto para a chave, aparece "Revise este campo.". No campo, `[libFieldError]="ref"` liga `aria-describedby` e `aria-invalid="true"` só enquanto o erro está visível.

**Aparência:** `mat-sys-error` em `mat-sys-body-small` (6,15:1 ou mais sobre `mat-sys-surface` nos quatro temas), `min-height` de 1.25rem (`space-125`) reservada para o layout não pular.

**Texto:** diga o que fazer, no imperativo e específico: "Escolha uma opção para continuar.", "Use no máximo 5.000 caracteres.".

**Não** mostre o erro antes de a pessoa tocar no campo; **não** use cor sem texto.
