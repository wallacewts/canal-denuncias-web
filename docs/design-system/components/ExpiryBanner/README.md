# ExpiryBanner

Faixa do portal que avisa que o acesso ao acompanhamento vai terminar: aparece 2 minutos antes, não é modal e é anunciada uma vez (`role="alert"`).

**Onde:** `app-expiry-banner`, na tela de acompanhamento (padrão de tela do portal). O acesso dura 15 minutos e **não pode ser renovado**: a faixa não tem botão.

**Texto:** "Seu acesso termina em N minutos. O texto que você ainda não enviou será perdido." (singular para 1 minuto).

**Aparência:** fundo `mat-sys-error-container`, texto `mat-sys-on-error-container` em peso 700 (7,24:1 em todos os temas), borda `border-strong` (2px) em `mat-sys-error`, raio 8px, padding `space-075` `space-100`.

**Não** tire o foco de quem está digitando. Quando o acesso termina, a pessoa volta para "Consultar" e o motivo aparece lá, nunca num snackbar.
