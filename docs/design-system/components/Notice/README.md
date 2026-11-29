# Notice (Aviso fixo)

Texto fixo de orientação que a tela sempre mostra (feature 018): notas internas, mensagens da equipe, antivírus,
identidade, retenção, metadados dos anexos, chave única do protocolo.

**Seletor:** `<lib-notice>` (`@canal/shared`).

**O consumidor fornece:** `tone`: `neutral` (padrão, `mat-sys-surface-container`) ou `warning` (par de atenção
`canal-warning-container` + `canal-on-warning-container`). Atributos de teste e de papel (`data-testid`,
`role="note"`) vão no próprio elemento.

**Aparência:** borda `var(--canal-border)` de 1px, raio `mat-sys-corner-small`, padding `space-075` `space-100`,
largura até `--canal-width-reading`, `space-100` abaixo. Avisos que precisam de destaque (notas internas, retenção)
põem `font-weight: 700` pela classe local.

**Não** use para erro (`role="alert"`, texto `mat-sys-error`) nem para aviso de tempo (faixas de expiração, que têm
padrão próprio).
