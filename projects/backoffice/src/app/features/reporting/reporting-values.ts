import { OUTCOME_LABELS, REPORTER_TYPE_LABELS, STATUS_LABELS } from '../reports/report-labels';

/**
 * Textos dos indicadores (feature 017, R5). Nenhuma função aqui soma, subtrai ou divide agregados: a tela mostra só os
 * números da resposta, e o `"<3"` da supressão da API vira "Menos de 3".
 */
export const SUPPRESSED = '<3';

export function countText(value: unknown): string {
  if (value === SUPPRESSED) return 'Menos de 3';
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0)
    return value.toLocaleString('pt-BR');
  return 'Indisponível';
}

export const isSuppressed = (value: unknown): boolean => value === SUPPRESSED;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Mediana em segundos (nula quando a amostra tem menos de 3 denúncias). Mostra as duas maiores unidades não nulas. */
export function durationText(seconds: number | null): string {
  if (seconds === null) return 'Sem dados suficientes no período';
  const minutesTotal = Math.floor(seconds / 60);
  if (minutesTotal < 1) return 'menos de 1 minuto';
  const days = Math.floor(minutesTotal / 1440);
  const hours = Math.floor((minutesTotal % 1440) / 60);
  const minutes = minutesTotal % 60;
  const parts = [
    days > 0 ? plural(days, 'dia', 'dias') : null,
    hours > 0 ? plural(hours, 'hora', 'horas') : null,
    minutes > 0 ? plural(minutes, 'minuto', 'minutos') : null,
  ].filter((p): p is string => p !== null);
  return parts.slice(0, 2).join(' e ');
}

export function sampleText(sample: unknown): string {
  return sample === SUPPRESSED ? 'em menos de 3 denúncias' : `em ${countText(sample)} denúncias`;
}

const labelFrom =
  (labels: Readonly<Record<string, string>>) =>
  (code: string): string =>
    Object.hasOwn(labels, code) ? labels[code] : `Valor não reconhecido (${code})`;

export const statusLabel = labelFrom(STATUS_LABELS);
export const reporterTypeLabel = labelFrom(REPORTER_TYPE_LABELS);
export const outcomeLabel = labelFrom(OUTCOME_LABELS);

const SHORT_MONTHS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
];
const LONG_MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];
const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function monthLabel(month: string): string {
  const m = MONTH.exec(month);
  return m ? `${SHORT_MONTHS[Number(m[2]) - 1]}/${m[1]}` : month;
}

export function monthLongLabel(month: string): string {
  const m = MONTH.exec(month);
  return m ? `${LONG_MONTHS[Number(m[2]) - 1]} de ${m[1]}` : month;
}
