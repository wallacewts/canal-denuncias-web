import { randomUUID } from 'node:crypto';
import type { APIRequestContext, Page } from '@playwright/test';

/** Servidor simulado da API (tools/mock-api), acessado direto pela rede do e2e, sem passar pelo app. */
const MOCK = 'http://e2e-api:3000';

export interface MockScenario {
  /** Categorias: lista vazia, 500 ou 503 sem `code` (feature 009). */
  categories?: 'ok' | 'empty' | 'error' | 'unavailable';
  /** Envio: 400, 500, 409 `PROTOCOL_UNAVAILABLE`, 413, 503 sem `code` ou 201 depois de esperar. */
  submit?:
    | 'ok'
    | 'invalid'
    | 'error'
    | 'conflict'
    | 'too-large'
    | 'unavailable'
    | 'slow'
    | 'identity-unavailable';
  /**
   * Anexos do denunciante (feature 014): 503 `ATTACHMENTS_BUSY`, 503 `ANTIVIRUS_UNAVAILABLE`, 503 sem `code`, 429
   * `TOO_MANY_ATTACHMENTS` (`Retry-After: 600`) ou 201 depois de 2 s.
   */
  attachments?: 'ok' | 'busy' | 'antivirus-down' | 'unavailable' | 'rate-limited' | 'slow';
  /** Abertura do acesso: 401 `INVALID_CREDENTIALS`, 429 `TOO_MANY_ATTEMPTS` com ou sem `Retry-After`, 503, 500. */
  access?:
    'ok' | 'invalid' | 'rate-limited' | 'rate-limited-no-header' | 'unavailable' | 'error' | 'slow';
  /** Guarda do denunciante: 401 `REPORTER_UNAUTHORIZED` ou 503 sem `code`. */
  me?: 'ok' | 'unauthorized' | 'unavailable';
  /** Encerramento do acesso no servidor (`DELETE /tracking/sessions/current`): 204 ou 503. */
  close?: 'ok' | 'error';
  report?:
    | 'received'
    | 'in-review'
    | 'awaiting'
    | 'awaiting-overdue'
    | 'concluded-substantiated'
    | 'concluded-partial'
    | 'concluded-unsubstantiated'
    | 'closed'
    | 'error';
  /** Leitura das mensagens (MSG-02): `error` é 500 e `unavailable`, 503 sem `code`. */
  messages?: 'some' | 'empty' | 'error' | 'unavailable';
  /**
   * Envio (MSG-01): `closed` é 409 `REPORT_CLOSED`, `limit` é 409 `MESSAGE_LIMIT_REACHED`, `rate-limited` é 429
   * `TOO_MANY_MESSAGES` com `Retry-After: 90` e `unavailable`, 503 sem `code`.
   */
  send?: 'ok' | 'closed' | 'limit' | 'rate-limited' | 'invalid' | 'error' | 'unavailable' | 'slow';
  /** Etapa da senha do backoffice: 429 `TOO_MANY_ATTEMPTS` com `Retry-After` (feature 010, BAUTH-08). */
  signIn?: 'ok' | 'rate-limited';
  /** Desafio do segundo fator: código recusado, bloqueio temporário (423) ou 429 com `Retry-After`. */
  challenge?: 'ok' | 'invalid' | 'locked' | 'rate-limited';
  /** Espera do 429 da entrada em segundos (padrão 840) ou `none` para o 429 sem `Retry-After` (feature 010). */
  rateLimitRetryAfter?: number | 'none';
  /** Parâmetros (feature 010): 500 na lista. */
  settings?: 'ok' | 'error';
  /** Sessões da própria pessoa (feature 010): 500 na lista. */
  sessions?: 'ok' | 'error';
  /** Equipe (feature 005): mais de uma página de pessoas, ou só uma Administradora ativa. */
  users?: 'default' | 'many' | 'only-admin';
  /** Caixa de denúncias (feature 007): vazia ou com erro 500. */
  reports?: 'default' | 'empty' | 'error';
  /** Detalhe da denúncia: erro 500 ou cofre indisponível (503). */
  reportDetail?: 'ok' | 'error' | 'unavailable';
  /** Tratativa (feature 008): a próxima escrita do caso responde 409 REPORT_CHANGED ou 503, uma vez. */
  caseWrite?: 'ok' | 'changed' | 'unavailable';
  /** Notas internas: 120 na denúncia 1. */
  notes?: 'some' | 'many';
  /** Acrescenta um código desconhecido às condições pendentes (texto genérico na tela). */
  unmet?: 'known' | 'unknown';
  /** Mensagens da equipe (feature 012): 130 na denúncia 2 ou erro 500 na leitura. */
  staffMessages?: 'some' | 'many' | 'error';
  /** Categorias do filtro da caixa (feature 012): erro 500. */
  reportCategories?: 'ok' | 'error';
  /** Trilha de auditoria (feature 011): lista vazia ou erro 500. */
  audit?: 'default' | 'empty' | 'error';
  /** Verificação da cadeia: quebrada, ancorada depois de expurgo, erro 500 ou íntegra depois de 1,5 s. */
  verification?: 'ok' | 'broken' | 'anchored' | 'error' | 'slow';
  /** Anexos no backoffice (feature 015): lista vazia ou erro 500. */
  staffAttachments?: 'default' | 'empty' | 'error';
  /** Envio de anexo pela equipe (feature 015): a recusa forçada do contrato. */
  staffUpload?:
    | 'ok'
    | 'infected'
    | 'type'
    | 'too-large'
    | 'limit'
    | 'empty'
    | 'closed'
    | 'antivirus-down'
    | 'busy'
    | 'unavailable';
  /** Download de anexo pela equipe (feature 015): 404 do anexo. */
  staffDownload?: 'ok' | 'missing';
  /** Fila do DPO (feature 015): 45 pedidos a mais na denúncia 6 ou erro 500. */
  revealQueue?: 'default' | 'many' | 'error';
  /** Janela da revelação em segundos (aprovações e o pedido semeado da denúncia 10), para o e2e do fim da janela. */
  revealWindowSeconds?: number;
  /** Serviço de identidade: 503 `IDENTITY_SERVICE_UNAVAILABLE` na visualização. */
  identityService?: 'ok' | 'unavailable';
  /** Indicadores (feature 017): período sem denúncias, todo grupo `"<3"` ou erro 500. */
  reporting?: 'default' | 'empty' | 'suppressed' | 'error';
  /** Série mensal (feature 017): meses alternados com `"<3"` ou erro 500. */
  monthly?: 'default' | 'suppressed' | 'error';
  /** Exportação CSV (feature 017): erro 500. */
  reportingExport?: 'ok' | 'error';
}

/** Contadores do simulador (contracts/mock-api-tracking.md). */
export interface MockStats {
  submissions: number;
  sessions: number;
  /** Chamadas ao encerramento do acesso no servidor (PUB-04). */
  closes: number;
  messages: number;
  messageReads: number;
  /** Envios de anexo recebidos (feature 014). */
  uploads: number;
  /** `messageId` de cada anexo aceito, ou `null`. */
  uploadMessageIds: (string | null)[];
  /** Nomes dos cabeçalhos do último envio de anexo (prova do proxy, sem valores). */
  uploadHeaders: string[];
  /** Chamadas aos indicadores (feature 017), com os parâmetros recebidos. */
  reportingCalls: { route: 'summary' | 'monthly' | 'export'; params: Record<string, string> }[];
}

/** Contas e credenciais do simulador de autenticação (specs/004-backoffice-sign-in/contracts/auth-api.md). */
export const STAFF = {
  pronta: 'pronta.SIMULADA@canal.test',
  primeiroAcesso: 'primeiro-acesso.SIMULADA@canal.test',
  bloqueada: 'bloqueada.SIMULADA@canal.test',
  desativada: 'desativada.SIMULADA@canal.test',
  semPermissoes: 'sem-permissoes.SIMULADA@canal.test',
  trocaComAutenticador: 'troca-com-autenticador.SIMULADA@canal.test',
  admin: 'admin.SIMULADA@canal.test',
  admin2: 'admin-2.SIMULADA@canal.test',
  analistaComDenuncias: 'analista-com-denuncias.SIMULADA@canal.test',
  /** Denúncias (feature 007): Gestora com duas atribuídas e DPO só de leitura. */
  gestora: 'gestora.SIMULADA@canal.test',
  dpo: 'dpo.SIMULADA@canal.test',
  /** Tratativa (feature 008): segunda Analista, elegível como responsável. */
  analista2: 'analista-2.SIMULADA@canal.test',
  /** Trilha de auditoria (feature 011): Auditora, a única com `audit.read`. */
  auditora: 'auditora.SIMULADA@canal.test',
  password: 'senha-correta-SIMULADA',
  provisionalPassword: 'provisoria-SIMULADA',
  totp: '123456',
  recoveryCode: 'SIMULADA-REC-0001',
} as const;

/** Valores que o simulador devolve (contracts/mock-api.md). */
export const MOCK_RECEIPT = {
  protocol: 'DV-SIMUL-ADO00',
  accessKey: 'SIMULADA-K7Q2-M9XR-4TPA-W3ZN',
} as const;

/** Início de toda credencial simulada (opaca, 43 caracteres): os testes conferem que nunca vai para URL ou armazenamento. */
export const MOCK_TOKEN_SENTINEL = 'SIMULADA_';

/** Espera do 429 simulado (`Retry-After`, segundos): 14 minutos. */
export const MOCK_RETRY_AFTER_SECONDS = 840;

/**
 * Isola o teste numa sessão própria do simulador: as requisições do app levam o cabeçalho x-mock-session (o proxy
 * /api do portal o repassa), e o cenário e o contador ficam separados dos outros testes em paralelo.
 */
export async function useMockSession(
  page: Page,
  request: APIRequestContext,
  scenario: MockScenario = {},
) {
  const session = randomUUID();
  const headers = { 'x-mock-session': session };
  await page.setExtraHTTPHeaders(headers);
  await request.post(`${MOCK}/__mock/reset`, { headers });
  if (Object.keys(scenario).length) {
    await request.post(`${MOCK}/__mock/scenario`, { headers, data: scenario });
  }
  const stats = async () =>
    (await (await request.get(`${MOCK}/__mock/stats`, { headers })).json()) as MockStats;
  return {
    setScenario: (next: MockScenario) =>
      request.post(`${MOCK}/__mock/scenario`, { headers, data: next }),
    submissions: async () => (await stats()).submissions,
    stats,
    /** Status da guarda do denunciante para uma credencial (prova que o "Sair" a encerrou no servidor). */
    reportStatusWith: async (authorization: string) =>
      (
        await request.get(`${MOCK}/api/public/v1/me/report`, {
          headers: { ...headers, authorization },
        })
      ).status(),
    /** A próxima leitura de mensagens traz uma mensagem nova da equipe. */
    newTeamMessage: () => request.post(`${MOCK}/__mock/new-team-message`, { headers }),
    /** Avança o relógio do simulador (horários de expiração da sessão da equipe). */
    advanceClock: (ms: number) =>
      request.post(`${MOCK}/__mock/clock`, { headers, data: { advanceMs: ms } }),
    /** Encerra todas as sessões da equipe no simulador: a próxima chamada recebe 401. */
    revokeStaffSessions: () => request.post(`${MOCK}/__mock/auth/revoke`, { headers }),
    /** Sessões vivas de uma pessoa da equipe (prova que bloquear e redefinir o segundo fator as encerram). */
    userSessions: async (email: string) =>
      (
        (await (
          await request.get(`${MOCK}/__mock/users/${encodeURIComponent(email)}/sessions`, {
            headers,
          })
        ).json()) as { sessions: number }
      ).sessions,
    authStats: async () =>
      (await (await request.get(`${MOCK}/__mock/auth/stats`, { headers })).json()) as {
        sessions: number;
        crossOriginRejections: number;
      },
    session,
  };
}
