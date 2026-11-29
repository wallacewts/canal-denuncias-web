import { convertToParamMap } from '@angular/router';
import { queueStatusFromParams, queueStatusToParams } from './reveal-queue-filters';

/** Filtro da fila do DPO na query string (feature 015, R10). */
describe('reveal-queue-filters', () => {
  it('lê só os quatro status do contrato; outro valor é ignorado', () => {
    expect(queueStatusFromParams(convertToParamMap({ status: 'PENDING' }))).toBe('PENDING');
    expect(queueStatusFromParams(convertToParamMap({ status: 'EXPIRED' }))).toBe('EXPIRED');
    expect(queueStatusFromParams(convertToParamMap({ status: 'pending' }))).toBeNull();
    expect(queueStatusFromParams(convertToParamMap({ status: ['PENDING', 'APPROVED'] }))).toBe(
      'PENDING',
    );
    expect(queueStatusFromParams(convertToParamMap({}))).toBeNull();
  });

  it('grava o status ou nada', () => {
    expect(queueStatusToParams('REJECTED')).toEqual({ status: 'REJECTED' });
    expect(queueStatusToParams(null)).toEqual({});
  });
});
