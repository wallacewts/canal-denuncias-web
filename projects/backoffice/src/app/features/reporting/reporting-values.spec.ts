import { OUTCOME_LABELS, REPORTER_TYPE_LABELS, STATUS_LABELS } from '../reports/report-labels';
import {
  countText,
  durationText,
  monthLabel,
  monthLongLabel,
  outcomeLabel,
  reporterTypeLabel,
  sampleText,
  statusLabel,
} from './reporting-values';

describe('valores dos relatórios (R5)', () => {
  it('contagem: número em pt-BR, "<3" como "Menos de 3", o resto como "Indisponível"', () => {
    expect(countText(0)).toBe('0');
    expect(countText(1234)).toBe('1.234');
    expect(countText('<3')).toBe('Menos de 3');
    for (const odd of [null, undefined, '5', -1, 1.5, Number.NaN, {}])
      expect(countText(odd)).toBe('Indisponível');
  });

  it('mediana: nula sem dados suficientes; dias, horas e minutos em texto, arredondando para baixo', () => {
    expect(durationText(null)).toBe('Sem dados suficientes no período');
    expect(durationText(30)).toBe('menos de 1 minuto');
    expect(durationText(60)).toBe('1 minuto');
    expect(durationText(45 * 60 + 59)).toBe('45 minutos');
    expect(durationText(9000)).toBe('2 horas e 30 minutos');
    expect(durationText(3600)).toBe('1 hora');
    expect(durationText(86_400)).toBe('1 dia');
    expect(durationText(2 * 86_400 + 4 * 3600 + 59 * 60)).toBe('2 dias e 4 horas');
  });

  it('amostra da mediana', () => {
    expect(sampleText(40)).toBe('em 40 denúncias');
    expect(sampleText('<3')).toBe('em menos de 3 denúncias');
    expect(sampleText(0)).toBe('em 0 denúncias');
  });

  it('rótulos exaustivos sobre os códigos da caixa e texto genérico para código novo', () => {
    for (const [code, label] of Object.entries(STATUS_LABELS))
      expect(statusLabel(code)).toBe(label);
    for (const [code, label] of Object.entries(REPORTER_TYPE_LABELS))
      expect(reporterTypeLabel(code)).toBe(label);
    for (const [code, label] of Object.entries(OUTCOME_LABELS))
      expect(outcomeLabel(code)).toBe(label);
    expect(statusLabel('NOVO')).toBe('Valor não reconhecido (NOVO)');
    expect(outcomeLabel('toString')).toBe('Valor não reconhecido (toString)');
  });

  it('meses', () => {
    expect(monthLabel('2026-11')).toBe('nov/2026');
    expect(monthLabel('2025-12')).toBe('dez/2025');
    expect(monthLongLabel('2026-03')).toBe('março de 2026');
    expect(monthLabel('2026-13')).toBe('2026-13');
  });
});
