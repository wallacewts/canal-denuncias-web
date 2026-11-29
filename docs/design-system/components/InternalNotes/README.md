# InternalNotes (Notas internas)

Aba "Notas internas" do detalhe da denúncia no backoffice (feature 008, BCASE-05).

**Onde:** `app-notes-panel` (backoffice). Não é componente da lib.

**Estrutura:**

- Aviso fixo no topo, em negrito, numa faixa com borda `var(--canal-border)` sobre `mat-sys-surface-container`:
  "Notas internas não são vistas pelo denunciante.".
- Lista ordenada (`ol`) da mais antiga para a mais nova; cada nota num cartão com borda `canal-border` e raio
  `mat-sys-corner-small`: autor em negrito e data e hora exatas (`staffDateTime`) em `mat-sys-body-small` com
  `mat-sys-on-surface-variant`, e o texto com quebras preservadas (`pre-wrap`, interpolado, nunca marcação).
- "Carregar mais" pelo cursor da API, com a quantidade nova anunciada em `role="status"`.
- Campo "Nova nota" (`textarea`, contador `CharCounter` "N / 5.000", sem `maxlength`) e "Registrar nota", só para quem
  trata a denúncia; o DPO só lê.
- A lista só é buscada quando a aba abre: cada leitura entra na trilha de auditoria da API.

**Não** mostre notas em notificação, título ou URL: o texto fica só na memória da aba.
