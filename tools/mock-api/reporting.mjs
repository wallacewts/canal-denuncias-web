// Indicadores agregados simulados (REPT-01 a REPT-03 da API), conforme
// specs/017-backoffice-dashboard-reporting/contracts/mock-reporting-api.md e openapi/admin.json. Só para
// desenvolvimento e e2e: o build dos apps nunca importa este arquivo. Todo nome de categoria leva a sentinela SIMULADA.
import { currentSession } from './auth.mjs';

const BASE = '/api/admin/v1/reporting';
const SUMMARY = `${BASE}/summary`;
const MONTHLY = `${BASE}/monthly`;
const EXPORT = `${BASE}/export.csv`;
const TIME_ZONE = 'America/Sao_Paulo';
const MAX_DAYS = 366;
const DAY_MS = 86_400_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const BOM = '﻿';

const STATUSES = [
  'RECEIVED',
  'IN_TRIAGE',
  'UNDER_INVESTIGATION',
  'AWAITING_REPORTER',
  'CONCLUDED',
  'INVALID',
  'ARCHIVED',
];
const REPORTER_TYPES = ['EMPLOYEE', 'PARTNER', 'THIRD_PARTY'];
const OUTCOMES = ['SUBSTANTIATED', 'PARTIALLY_SUBSTANTIATED', 'UNSUBSTANTIATED'];
const uuid = (n) => `0193a7b0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const CATEGORIES = [
  { id: uuid(901), code: 'SIMULADA_VAZAMENTO', name: 'Vazamento de dados SIMULADA', active: true },
  {
    id: uuid(902),
    code: 'SIMULADA_PRATICA',
    name: 'Prática inadequada SIMULADA',
    active: true,
  },
  { id: uuid(903), code: 'SIMULADA_ATIVIDADE', name: 'Atividade suspeita SIMULADA', active: true },
  { id: uuid(904), code: 'SIMULADA_ANTIGA', name: 'Categoria desativada SIMULADA', active: false },
];

/** Números fixos do cenário padrão: há pelo menos um `"<3"` e um `0` em cada agrupamento. */
const DEFAULT_COUNTS = {
  total: 42,
  overdue: '<3',
  status: [5, '<3', 12, 0, 14, 3, 6],
  category: [30, 9, '<3', '<3'],
  reporterType: [20, 15, 7],
  outcome: [8, '<3', 0],
};
const MONTHLY_DEFAULT = [
  [0, 0],
  [7, '<3'],
  [12, 4],
  [9, 6],
  [15, 11],
  [3, 0],
  [0, 0],
  [8, 5],
  [11, 9],
  [6, '<3'],
  [10, 7],
  [13, 3],
];

/** Data de hoje (AAAA-MM-DD) no fuso do canal, como a API (D69). */
export const todayInSaoPaulo = (now = Date.now()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date(now));

const realDate = (s) => DATE.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
const addDays = (s, n) =>
  new Date(Date.parse(`${s}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (a, b) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);

/** Período da query string: os dois ou nenhum; datas reais; `from <= to`; até 366 dias. `null` = inválido. */
function periodOf(url, allowed) {
  const keys = [...url.searchParams.keys()];
  if (keys.some((k) => !allowed.has(k))) return null;
  const from = url.searchParams.get('from');
  const to = url.searchParams.get('to');
  if (from === null && to === null) {
    const today = todayInSaoPaulo();
    return { from: addDays(today, -29), to: today };
  }
  if (from === null || to === null || !realDate(from) || !realDate(to)) return null;
  const days = daysBetween(from, to) + 1;
  if (days < 1 || days > MAX_DAYS) return null;
  return { from, to };
}

function summaryBody(period, mode) {
  const zero = mode === 'empty';
  const low = mode === 'suppressed';
  const pick = (list, i) => (zero ? 0 : low ? '<3' : list[i]);
  const categories = zero ? CATEGORIES.filter((c) => c.active) : CATEGORIES;
  return {
    period: { ...period, timeZone: TIME_ZONE },
    generatedAt: new Date().toISOString(),
    total: zero ? 0 : low ? 5 : DEFAULT_COUNTS.total,
    overdue: zero ? 0 : DEFAULT_COUNTS.overdue,
    byStatus: STATUSES.map((status, i) => ({ status, count: pick(DEFAULT_COUNTS.status, i) })),
    byCategory: categories.map((category, i) => ({
      category,
      count: pick(DEFAULT_COUNTS.category, i),
    })),
    byReporterType: REPORTER_TYPES.map((reporterType, i) => ({
      reporterType,
      count: pick(DEFAULT_COUNTS.reporterType, i),
    })),
    byOutcome: OUTCOMES.map((outcome, i) => ({ outcome, count: pick(DEFAULT_COUNTS.outcome, i) })),
    timeToTriage:
      zero || low
        ? { medianSeconds: null, sample: zero ? 0 : '<3' }
        : { medianSeconds: 9000, sample: 40 },
    timeToClose: zero ? { medianSeconds: null, sample: 0 } : { medianSeconds: null, sample: '<3' },
  };
}

function monthlyBody(months, mode) {
  const today = todayInSaoPaulo();
  let year = Number(today.slice(0, 4));
  let month = Number(today.slice(5, 7));
  const list = [];
  for (let i = 0; i < months; i++) {
    list.unshift(`${year}-${String(month).padStart(2, '0')}`);
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  return {
    months,
    timeZone: TIME_ZONE,
    generatedAt: new Date().toISOString(),
    items: list.map((m, i) => {
      const [received, closed] = MONTHLY_DEFAULT[(MONTHLY_DEFAULT.length - months + i + 24) % 12];
      return mode === 'suppressed' && i % 2 === 0
        ? { month: m, received: '<3', closed: '<3' }
        : { month: m, received, closed };
    }),
  };
}

function csvBody(period) {
  const lines = ['date,metric,group,count'];
  const days = daysBetween(period.from, period.to) + 1;
  for (let i = 0; i < days; i++) {
    const date = addDays(period.from, i);
    const received = i % 3 === 0 ? 0 : 3 + (i % 4);
    lines.push(`${date},received,total,${received}`);
    if (received > 0) {
      lines.push(`${date},received_by_category,${CATEGORIES[0].name},3`);
      lines.push(`${date},received_by_reporter_type,EMPLOYEE,<3`);
    }
    lines.push(`${date},closed,total,0`);
  }
  return `${BOM}${lines.join('\r\n')}\r\n`;
}

/**
 * Trata as três rotas dos indicadores. Devolve false se a rota não for delas.
 * `helpers`: { json, apiError, scenario, calls } (`calls` guarda os parâmetros de cada chamada, para o e2e).
 */
export function handleReporting(req, res, url, auth, helpers) {
  const { json, apiError, scenario, calls } = helpers;
  const path = url.pathname;
  if (req.method !== 'GET' || ![SUMMARY, MONTHLY, EXPORT].includes(path)) return false;
  const noStore = { 'Cache-Control': 'no-store' };
  const fail = (status, error, message, extra = {}) => (
    json(res, status, { ...apiError(status, error, message), ...extra }, noStore),
    true
  );

  const cur = currentSession(req, auth);
  if (!cur || cur.s.mfa !== 'verified') return fail(401, 'Unauthorized', 'Não autenticado.');
  if (!cur.acc.abilities.includes('dashboard.read'))
    return fail(403, 'Forbidden', 'Acesso negado.', { code: 'ACCESS_DENIED' });

  const route = path === SUMMARY ? 'summary' : path === MONTHLY ? 'monthly' : 'export';
  calls?.push({ route, params: Object.fromEntries(url.searchParams) });
  // Mensagem fixa, sem ecoar o valor recebido (como a API).
  const invalid = () => fail(400, 'Bad Request', 'Requisição inválida.');

  if (route === 'monthly') {
    if ([...url.searchParams.keys()].some((k) => k !== 'months')) return invalid();
    const raw = url.searchParams.get('months');
    const months = raw === null ? 12 : Number(raw);
    if (!/^\d{1,2}$/.test(raw ?? '12') || !Number.isInteger(months) || months < 1 || months > 24)
      return invalid();
    if (scenario.monthly === 'error') return fail(500, 'Internal Server Error', 'Erro interno.');
    return (json(res, 200, monthlyBody(months, scenario.monthly), noStore), true);
  }

  const period = periodOf(url, new Set(['from', 'to']));
  if (!period) return invalid();
  if (route === 'summary') {
    if (scenario.reporting === 'error') return fail(500, 'Internal Server Error', 'Erro interno.');
    return (json(res, 200, summaryBody(period, scenario.reporting), noStore), true);
  }
  if (scenario.reportingExport === 'error')
    return fail(500, 'Internal Server Error', 'Erro interno.');
  res.writeHead(200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="indicadores-${period.from}-a-${period.to}.csv"`,
    'X-Content-Type-Options': 'nosniff',
    ...noStore,
  });
  res.end(csvBody(period));
  return true;
}
