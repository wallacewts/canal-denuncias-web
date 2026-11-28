/** Estilos comuns das etapas do wizard (lista de opções e barra de ações). */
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
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--canal-space-075) var(--canal-space-100);
    align-items: center;
    margin-block-start: var(--canal-space-150);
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
