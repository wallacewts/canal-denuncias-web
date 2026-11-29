// Proxy /api do `ng serve` do backoffice no ambiente de desenvolvimento (docker-compose.dev.yml).
// Repete o que o nginx do backoffice garante (docker/nginx/backoffice.conf.template):
// - Host original com a porta (changeOrigin: false): a proteção da API por origem compara Origin com Host (AUTH-07);
// - o cookie de sessão vai e volta sem alteração;
// - o Date da resposta é o da API (o proxy copia os cabeçalhos da resposta e o Node não sobrescreve um Date já
//   definido), base da correção de relógio dos avisos de expiração;
// - X-Forwarded-For com o IP de quem chamou acrescentado ao fim (xfwd), como o $proxy_add_x_forwarded_for do nginx, e
//   X-Real-IP trocado pelo IP de quem chamou, como o $remote_addr (um valor forjado pelo cliente não passa).
// Destino: DEV_API_UPSTREAM (no compose, a API de dev no host ou o simulador); fora do container, localhost:3000.
export default {
  '/api': {
    target: process.env.DEV_API_UPSTREAM || 'http://localhost:3000',
    secure: false,
    changeOrigin: false,
    xfwd: true,
    // Anexos da equipe (feature 015): o http-proxy repassa o corpo em fluxo, sem limite de tamanho (o nginx aceita até
    // 11 MB só na rota de envio de anexos); a espera da resposta é a mesma do nginx (proxy_read_timeout 60s).
    timeout: 60_000,
    proxyTimeout: 60_000,
    configure(proxy) {
      proxy.on('proxyReq', (proxyReq, req) => {
        proxyReq.removeHeader('forwarded');
        proxyReq.setHeader('x-real-ip', req.socket.remoteAddress ?? '');
      });
    },
  },
};
