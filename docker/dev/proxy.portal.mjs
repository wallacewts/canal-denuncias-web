// Proxy /api do `ng serve` do portal no ambiente de desenvolvimento (docker-compose.dev.yml).
// Repete o que o nginx do portal garante (docker/nginx/portal.conf.template): o IP e os cookies do denunciante nunca
// chegam à API, nem cabeçalhos de IP forjados pelo cliente, e cookies emitidos pela API não chegam ao navegador.
// Destino: DEV_API_UPSTREAM (no compose, a API de dev no host ou o simulador); fora do container, localhost:3000.
const REMOVED_REQUEST_HEADERS = ['cookie', 'x-forwarded-for', 'x-real-ip', 'forwarded'];

export default {
  '/api': {
    target: process.env.DEV_API_UPSTREAM || 'http://localhost:3000',
    secure: false,
    changeOrigin: false,
    // Sem X-Forwarded-* acrescentados pelo próprio proxy.
    xfwd: false,
    configure(proxy) {
      proxy.on('proxyReq', (proxyReq) => {
        for (const header of REMOVED_REQUEST_HEADERS) proxyReq.removeHeader(header);
      });
      proxy.on('proxyRes', (proxyRes) => {
        delete proxyRes.headers['set-cookie'];
      });
    },
  },
};
