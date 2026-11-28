# LoadingState

Carregamento: região `role="status"` com `aria-busy="true"` e o rótulo em texto para o leitor de tela.

**Seletor:** `<lib-loading-state>` (`@canal/shared`).

**O consumidor fornece:** `label` (obrigatório), dizendo o que carrega ("Carregando denúncias").

**Aparência:** `mat-progress-spinner` indeterminado de 32px (traço de 4px em `mat-sys-primary`, `aria-hidden`), gap `space-075`, padding `space-100`. O preview é estático: o spinner real gira.

**Não** mostre spinner sem texto.
