# SessionExpiryBanner

Faixa do backoffice, logo abaixo da toolbar, que avisa 1 minuto antes de a sessão da equipe terminar; não é modal e não move o foco (`role="alert"`).

**Onde:** `app-session-expiry-banner` no shell do backoffice (padrão de tela).

**Variantes:** inatividade ("Sua sessão vai terminar em 1 minuto por falta de uso.", com "Continuar" e "Sair") e limite de 8 horas ("… (limite de 8 horas). Salve o que estiver fazendo.", só "Sair": esse limite não se renova).

**Aparência:** largura toda, fundo `mat-sys-tertiary-container`, texto `mat-sys-on-tertiary-container` (7,26:1), padding `space-075` e margem lateral `gutter-inline`; "Continuar" é `mat-flat-button`, "Sair" é `mat-button`. Quebra linha em telas estreitas (texto com base de 16rem).

**Diferença do portal:** o portal usa o par de erro com borda (o acesso do denunciante não renova); o backoffice usa o contêiner terciário, sem borda. Os horários vêm da API, nunca de um prazo escrito no front.
