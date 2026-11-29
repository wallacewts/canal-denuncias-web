/** Estilos comuns das etapas do wizard (lista de opções; a barra de ações é o FormActions da lib). */
export const STEP_STYLES = `
  .options {
    display: flex;
    flex-direction: column;
    gap: var(--canal-space-075);
    margin-block: var(--canal-space-100);
  }
  .hint {
    display: block;
    color: var(--mat-sys-on-surface-variant);
    font: var(--mat-sys-body-small);
  }
  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    min-width: 0;
  }
  legend {
    font: var(--mat-sys-title-small);
    margin-block-end: var(--canal-space-025);
  }
`;
