/**
 * Rotas que existem hoje no portal (projects/portal/src/app/app.routes.ts). Sem acesso aberto, `/acompanhamento` leva
 * para `/consultar` (guard da feature 003); com acesso, ela é testada em `routes.spec.ts` e nos specs de acompanhamento.
 * O último caminho não existe: mostra a página não encontrada (feature 009), também coberta pelas guardas, axe e layout.
 */
export const PORTAL_ROUTES = [
  '/',
  '/privacidade',
  '/nova-denuncia/tipo',
  '/nova-denuncia/categoria',
  '/nova-denuncia/relato',
  '/nova-denuncia/envolvidos',
  '/nova-denuncia/anexos',
  '/nova-denuncia/identificacao',
  '/nova-denuncia/revisao',
  '/nova-denuncia/protocolo',
  '/consultar',
  '/acompanhamento',
  '/ajuda',
  '/pagina-que-nao-existe',
] as const;
