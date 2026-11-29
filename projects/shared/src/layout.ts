/**
 * Entrada secundária do contêiner de página (feature 018). Fica fora do barril `@canal/shared` porque o `PageContainer`
 * entra no bundle inicial do portal (`App`), e o barril não pode ir para lá (`check:build`). Só o contêiner: os padrões
 * de tela (seção, lista de dados, aviso, erro, ações e contador) ficam no barril, para que o `App` não arraste para o
 * bundle inicial o que eles importam (como o botão do Material).
 */
export { PageContainer, type PageWidth } from './lib/layout/page-container';
