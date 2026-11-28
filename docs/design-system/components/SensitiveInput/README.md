# SensitiveInput

Diretiva para campos com dado sensível (chave, protocolo, relato): o navegador não oferece preenchimento automático nem guarda o valor no histórico de formulários.

**Seletor:** `input[appSensitiveInput]`, `textarea[appSensitiveInput]` (`@canal/shared`).

**O consumidor fornece:** a diretiva no campo e, em texto livre, `[spellcheckAllowed]="true"` para manter a correção ortográfica.

**Efeito:** `autocomplete="off"` sempre; `spellcheck="false"` exceto em texto livre. Não muda a aparência: o campo segue o `mat-form-field` outline (borda 1px `mat-sys-outline`, raio 4px, rótulo em `mat-sys-on-surface-variant`).

**Use** em todo campo de chave, protocolo e relato do portal. Combine com `FormFieldError` quando houver validação.
