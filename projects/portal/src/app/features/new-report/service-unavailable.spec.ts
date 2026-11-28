import { HttpErrorResponse } from '@angular/common/http';
import { SERVICE_UNAVAILABLE_STATUSES, isServiceUnavailable } from './service-unavailable';

describe('isServiceUnavailable (PINF-04)', () => {
  it('502, 503 e 504 são indisponibilidade do canal', () => {
    expect([...SERVICE_UNAVAILABLE_STATUSES]).toEqual([502, 503, 504]);
    for (const status of [502, 503, 504]) {
      expect(isServiceUnavailable(new HttpErrorResponse({ status }))).toBe(true);
    }
  });

  it('falta de conexão, erro interno, conflito e erro que não é HTTP não são', () => {
    for (const status of [0, 500, 409, 404]) {
      expect(isServiceUnavailable(new HttpErrorResponse({ status }))).toBe(false);
    }
    expect(isServiceUnavailable(new Error('503'))).toBe(false);
    expect(isServiceUnavailable(undefined)).toBe(false);
  });
});
