/**
 * Entrada secundária dos componentes de layout (feature 018): contêiner de página e padrões de tela. Fica fora do
 * barril `@canal/shared` porque o `PageContainer` entra no bundle inicial do portal (`App`), e o barril não pode ir
 * para lá (`check:build`). Um arquivo por componente: cada app leva só o que usa.
 */
export { PageContainer, type PageWidth } from './lib/layout/page-container';
export { PageSection } from './lib/layout/page-section';
export { DataList } from './lib/layout/data-list';
export { Notice } from './lib/layout/notice';
export { LoadError } from './lib/layout/load-error';
export { FormActions } from './lib/layout/form-actions';
export { CharCounter } from './lib/layout/char-counter';
