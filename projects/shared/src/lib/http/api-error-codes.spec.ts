import { errorCodes, errorDetail, fieldErrorCodes } from './api-error-codes';

describe('códigos e detalhes de erro da API (D56)', () => {
  it('errorCodes lê o código de domínio no topo e os de validação em message', () => {
    expect(errorCodes({ statusCode: 409, message: 'm', code: 'LAST_ACTIVE_ADMIN' })).toEqual([
      'LAST_ACTIVE_ADMIN',
    ]);
    expect(
      errorCodes({ message: [{ code: 'invalid_type', path: 'email', message: 'm' }] }),
    ).toEqual(['invalid_type']);
    expect(errorCodes({ code: 42 })).toEqual([]);
    expect(errorCodes('texto')).toEqual([]);
    expect(errorCodes(null)).toEqual([]);
  });

  it('fieldErrorCodes só lê os itens de message, nunca o texto', () => {
    expect(fieldErrorCodes({ message: 'Já existe' })).toEqual([]);
    expect(fieldErrorCodes({ message: [{ code: 'X', path: 'p', message: 'm' }, 'solto'] })).toEqual(
      ['X'],
    );
  });

  it('errorDetail devolve só inteiros não negativos de details', () => {
    const body = (details: unknown) => ({ code: 'USER_HAS_ASSIGNED_REPORTS', details });
    expect(errorDetail(body({ assignedReports: 3 }), 'assignedReports')).toBe(3);
    expect(errorDetail(body({ assignedReports: 0 }), 'assignedReports')).toBe(0);
    expect(errorDetail(body({ assignedReports: 1 }), 'assignedReports')).toBe(1);
    expect(errorDetail(body({ assignedReports: '3' }), 'assignedReports')).toBeNull();
    expect(errorDetail(body({ assignedReports: -1 }), 'assignedReports')).toBeNull();
    expect(errorDetail(body({ assignedReports: 2.5 }), 'assignedReports')).toBeNull();
    expect(errorDetail(body({ outro: 3 }), 'assignedReports')).toBeNull();
    expect(errorDetail(body('3'), 'assignedReports')).toBeNull();
    expect(errorDetail(body(null), 'assignedReports')).toBeNull();
    expect(errorDetail(null, 'assignedReports')).toBeNull();
  });
});
