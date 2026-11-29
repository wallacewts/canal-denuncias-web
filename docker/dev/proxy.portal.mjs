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
    // Anexos (feature 014): o http-proxy repassa o corpo em fluxo, sem limite de tamanho (o nginx aceita até 11 MB só
    // na rota de envio de anexo); a espera da resposta é a mesma do nginx (proxy_read_timeout 60s).
    proxyTimeout: 60_000,
    // Corpos com `Expect: 100-continue` (curl em envios grandes; navegadores não mandam): o proxy do Vite envia os
    // cabeçalhos antes do `proxyReq`, que não chega a removê-los. Os valores vazios aqui substituem os recebidos já na
    // montagem da requisição (o `proxyReq` remove os cabeçalhos de vez nos demais casos). Achado da feature 014.
    headers: Object.fromEntries(REMOVED_REQUEST_HEADERS.map((header) => [header, ''])),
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
