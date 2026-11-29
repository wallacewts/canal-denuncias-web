# WizardProgress

Padrão do assistente de nova denúncia: resumo "Etapa N de 7 · Nome", lista das etapas com `aria-current="step"` na atual, uma pergunta por etapa e "Continuar" no fim.

**Onde:** `app-wizard-progress` e as etapas de `/nova-denuncia` no portal (padrão de tela, não exportado pela lib). As etapas vêm de uma tabela única: Tipo de denunciante, Categoria, Relato, Envolvidos (opcional), Anexos (opcional, `AttachmentPicker`), Identificação (opcional, `IdentityStep`), Revisão.

**O consumidor fornece:** o caminho da etapa atual (`currentPath`). A URL leva só o nome da etapa (`/nova-denuncia/categoria`), nunca dados.

**Aparência:** resumo em `mat-sys-label-large`; lista em `mat-sys-body-small`, `mat-sys-on-surface-variant`, gap `space-025` `space-100`, quebrando linha; etapa atual em `mat-sys-on-surface` e peso 700. Cada etapa: `PageHeader`, um `fieldset` com `legend` em `mat-sys-title-small`, dica `.hint` em `mat-sys-body-small`, opções com gap `space-075`, ações na `FormActions` (a `space-150` do conteúdo, botão principal com largura automática e com a largura toda abaixo de 600 px). Etapas, revisão e protocolo ficam na coluna do portal (`--canal-content-max-width`), e nenhum campo passa dela; contadores no formato `CharCounter` (feature 018).

**Comportamento:** ao trocar de etapa, o foco vai para o h1. Etapa obrigatória não pode ser pulada pela URL. O rascunho fica só em memória e é descartado após 30 minutos sem uso (aviso aos 25), ao recarregar ou ao sair (com aviso).

**Texto:** cada etapa diz o que é guardado e por quê.
