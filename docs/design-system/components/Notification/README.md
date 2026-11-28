# Notification

Avisos de erro e de sucesso do `NotificationService`: o texto é anunciado pelo LiveAnnouncer e aparece num snackbar com o botão "Fechar".

**Uso:** `inject(NotificationService).error(texto)` (assertivo, 10 s) ou `.success(texto)` (educado, 5 s) (`@canal/shared`). O snackbar fica com `politeness: 'off'` para o leitor de tela não ler duas vezes, e só é carregado no primeiro aviso.

**O consumidor fornece:** o texto, que diz o que aconteceu e o que fazer (veja a tabela de erros no README). O tratamento de erros HTTP já usa estes textos e acrescenta "Código para o suporte: …" quando a API manda um.

**Aparência (Material 3):** fundo `mat-sys-inverse-surface`, texto `mat-sys-inverse-on-surface` em `mat-sys-body-medium`, ação em `mat-sys-inverse-primary`, raio 4px. Contraste: texto ≥10:1; o botão "Fechar" no escuro do backoffice fica em 4,97:1.

**Não** use para o fim do acesso do denunciante ou da sessão: esse motivo aparece na tela de consulta ou de entrada. **Não** ponha protocolo, chave ou relato no texto.
