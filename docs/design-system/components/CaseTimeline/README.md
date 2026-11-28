# CaseTimeline (Linha do tempo da equipe)

Aba "Linha do tempo" do detalhe da denúncia no backoffice (feature 008, BREP-03). Diferente da linha do tempo do
denunciante (portal: só data e status público), a da equipe tem autor, hora exata e justificativa.

**Onde:** `app-history-panel` (backoffice). Não é componente da lib.

**Estrutura:**

- Lista ordenada (`ol`) em ordem cronológica, com uma linha vertical de 2px (`border-strong`) em `var(--canal-border)`
  à esquerda.
- Cada evento: o que aconteceu em negrito ("Status: Em apuração → Concluída", "Ana Analista passou a ser
  responsável", "Bia Souza foi bloqueada por conflito de interesse"); autor e data e hora (`staffDateTime`) em
  `mat-sys-body-small` com `mat-sys-on-surface-variant`; desfecho e justificativa quando houver (justificativa com
  quebras preservadas).
- Autor: nome da pessoa da equipe, "Denunciante" ou "Sistema" (nunca dado do denunciante).
- Tipo de evento que a tela não conhece: "Evento registrado", com autor e data.
- O motivo do bloqueio por conflito nunca aparece aqui (fica só na aba de conflitos da Gestora).
