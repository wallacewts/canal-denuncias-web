import { convertToParamMap } from '@angular/router';
import {
  MAX_PERIOD_DAYS,
  defaultPeriod,
  periodFromParams,
  periodToParams,
  todayInSaoPaulo,
  validatePeriod,
} from './reporting-period';

describe('período dos relatórios (R4)', () => {
  it('hoje no fuso de São Paulo, também na virada do dia em UTC', () => {
    expect(todayInSaoPaulo(new Date('2026-11-29T15:00:00Z'))).toBe('2026-11-29');
    // 01:30 UTC de 30/11 ainda é 22:30 de 29/11 em São Paulo.
    expect(todayInSaoPaulo(new Date('2026-11-30T01:30:00Z'))).toBe('2026-11-29');
  });

  it('padrão: os últimos 30 dias até hoje', () => {
    expect(defaultPeriod('2026-11-29')).toEqual({ from: '2026-10-31', to: '2026-11-29' });
    expect(defaultPeriod('2026-03-01')).toEqual({ from: '2026-01-31', to: '2026-03-01' });
  });

  it('validação: datas reais, início até o fim, até 366 dias', () => {
    expect(MAX_PERIOD_DAYS).toBe(366);
    expect(validatePeriod({ from: '2026-11-01', to: '2026-11-29' })).toBeNull();
    expect(validatePeriod({ from: '2026-11-29', to: '2026-11-29' })).toBeNull();
    expect(validatePeriod({ from: '', to: '2026-11-29' })).toBe('invalid-date');
    expect(validatePeriod({ from: '2026-02-30', to: '2026-03-01' })).toBe('invalid-date');
    expect(validatePeriod({ from: '2026-11-30', to: '2026-11-29' })).toBe('start-after-end');
    expect(validatePeriod({ from: '2024-01-01', to: '2024-12-31' })).toBeNull(); // 366 dias (bissexto)
    expect(validatePeriod({ from: '2025-01-01', to: '2026-01-02' })).toBe('too-long'); // 367 dias
  });

  it('URL: período válido é lido; inválido, incompleto ou invertido volta ao padrão', () => {
    const today = '2026-11-29';
    const read = (q: Record<string, string>) => periodFromParams(convertToParamMap(q), today);
    expect(read({ from: '2026-01-01', to: '2026-01-31' })).toEqual({
      from: '2026-01-01',
      to: '2026-01-31',
    });
    const bads: Record<string, string>[] = [
      {},
      { from: '2026-01-01' },
      { from: 'ontem', to: '2026-01-31' },
      { from: '2026-02-01', to: '2026-01-31' },
      { from: '2020-01-01', to: '2026-01-31' },
    ];
    for (const bad of bads) expect(read(bad)).toEqual(defaultPeriod(today));
  });

  it('escreve só from e to na query string', () => {
    expect(periodToParams({ from: '2026-01-01', to: '2026-01-31' })).toEqual({
      from: '2026-01-01',
      to: '2026-01-31',
    });
  });
});
