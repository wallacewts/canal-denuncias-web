# SessionExpiryBanner

Faixa do backoffice, logo abaixo da toolbar, que avisa 1 minuto antes de a sessão da equipe terminar; não é modal e não move o foco (`role="alert"`).

**Onde:** `app-session-expiry-banner` no shell do backoffice (padrão de tela).

**Variantes:** inatividade ("Sua sessão vai terminar em 1 minuto por falta de uso.", com "Continuar" e "Sair") e limite de 8 horas ("… (limite de 8 horas). Salve o que estiver fazendo.", só "Sair": esse limite não se renova).

**Aparência:** largura toda, fundo `canal-warning-container`, texto `canal-on-warning-container` (7,27:1; o texto `mat-sys-primary` do "Sair" passa de 4,98:1), padding `space-075` e margem lateral `gutter-inline`; "Continuar" é `mat-flat-button`, "Sair" é `mat-button`. Quebra linha em telas estreitas (texto com base de 16rem).

**Diferença do portal:** o portal usa o par de erro com borda (o acesso do denunciante não renova); o backoffice usa o par de atenção do canal, sem borda (até a feature 006 era o terciário, que agora é a cor de sucesso). Os horários vêm da API, nunca de um prazo escrito no front.
