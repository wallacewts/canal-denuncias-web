import type { ParamMap, Params } from '@angular/router';

/** Período dos indicadores e da exportação (feature 017, R4): datas `AAAA-MM-DD`, inclusivas, no fuso do canal (D69). */
export interface Period {
  readonly from: string;
  readonly to: string;
}

export type PeriodError = 'invalid-date' | 'start-after-end' | 'too-long';

/** Limite da API (REPT-01 e REPT-03): até 366 dias, contando o início e o fim. */
export const MAX_PERIOD_DAYS = 366;
const DEFAULT_DAYS = 30;
const DAY_MS = 86_400_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const realDate = (s: string): boolean =>
  DATE.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
const addDays = (s: string, n: number): string =>
  new Date(Date.parse(`${s}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const dayCount = (p: Period): number =>
  Math.round((Date.parse(`${p.to}T00:00:00Z`) - Date.parse(`${p.from}T00:00:00Z`)) / DAY_MS) + 1;

/** Hoje no fuso `America/Sao_Paulo`, o mesmo em que a API agrega por dia. */
export function todayInSaoPaulo(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now);
}

/** Os últimos 30 dias até hoje (o mesmo padrão da API sem `from`/`to`). */
export function defaultPeriod(today: string): Period {
  return { from: addDays(today, -(DEFAULT_DAYS - 1)), to: today };
}

export function validatePeriod(p: Period): PeriodError | null {
  if (!realDate(p.from) || !realDate(p.to)) return 'invalid-date';
  if (p.from > p.to) return 'start-after-end';
  if (dayCount(p) > MAX_PERIOD_DAYS) return 'too-long';
  return null;
}

/** Lê o período da query string; inválido, incompleto ou fora do limite volta ao padrão, sem erro. */
export function periodFromParams(params: ParamMap, today: string): Period {
  const from = params.get('from');
  const to = params.get('to');
  if (from !== null && to !== null && validatePeriod({ from, to }) === null) return { from, to };
  return defaultPeriod(today);
}

export function periodToParams(p: Period): Params {
  return { from: p.from, to: p.to };
}
