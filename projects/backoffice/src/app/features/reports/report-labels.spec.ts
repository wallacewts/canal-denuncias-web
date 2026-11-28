import {
  DATA_TYPE_LABELS,
  OUTCOME_LABELS,
  PRIORITIES,
  PRIORITY_LABELS,
  REPORTER_TYPE_LABELS,
  REPORT_STATUSES,
  STATUS_LABELS,
  occurredLabel,
  statusTone,
} from './report-labels';

describe('rótulos das denúncias (research R7)', () => {
  it('cada valor dos enums tem rótulo em português', () => {
    expect(REPORT_STATUSES).toEqual([
      'RECEIVED',
      'IN_TRIAGE',
      'UNDER_INVESTIGATION',
      'AWAITING_REPORTER',
      'CONCLUDED',
      'INVALID',
      'ARCHIVED',
    ]);
    expect(PRIORITIES).toEqual(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
    for (const labels of [
      STATUS_LABELS,
      PRIORITY_LABELS,
      REPORTER_TYPE_LABELS,
      OUTCOME_LABELS,
      DATA_TYPE_LABELS,
    ])
      for (const label of Object.values(labels)) expect(label).toMatch(/^[A-ZÁÉÍÓÚÃÕÇ]/);
    expect(STATUS_LABELS.AWAITING_REPORTER).toBe('Aguardando o denunciante');
  });

  it('tom do status: em andamento info, aguardando warning, concluída success, demais neutral', () => {
    expect(statusTone('RECEIVED')).toBe('info');
    expect(statusTone('IN_TRIAGE')).toBe('info');
    expect(statusTone('UNDER_INVESTIGATION')).toBe('info');
    expect(statusTone('AWAITING_REPORTER')).toBe('warning');
    expect(statusTone('CONCLUDED')).toBe('success');
    expect(statusTone('INVALID')).toBe('neutral');
    expect(statusTone('ARCHIVED')).toBe('neutral');
  });

  it('"quando aconteceu": dia, mês e ano ou só mês; ausente ou vazio é "Não informado"', () => {
    expect(occurredLabel('2026-10-12')).toBe('12/10/2026');
    expect(occurredLabel('2026-09')).toBe('setembro de 2026');
    expect(occurredLabel(undefined)).toBe('Não informado');
    expect(occurredLabel('')).toBe('Não informado');
  });
});
