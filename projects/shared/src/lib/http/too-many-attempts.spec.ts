import { TOO_MANY_MESSAGES_LEAD, tooManyAttempts } from './too-many-attempts';

describe('tooManyAttempts (429 com Retry-After, regra única do portal e do backoffice)', () => {
  it.each([
    ['1', 'Aguarde 1 minuto', 1_000],
    ['60', 'Aguarde 1 minuto', 60_000],
    ['61', 'Aguarde 2 minutos', 61_000],
    ['0', 'Aguarde 1 minuto', 0],
    [' 840 ', 'Aguarde 14 minutos', 840_000],
    ['900', 'Aguarde 15 minutos', 900_000],
  ])('Retry-After %s → "%s"', (header, expected, waitMs) => {
    expect(tooManyAttempts(header)).toEqual({
      message: `Muitas tentativas em pouco tempo. ${expected} e tente de novo.`,
      waitMs,
    });
  });

  it.each([null, '', 'XQZ', '-5', '1.5', 'Wed, 21 Oct 2026 07:28:00 GMT'])(
    'sem um número de segundos (%s): texto padrão, sem espera e sem repetir o valor',
    (header) => {
      const result = tooManyAttempts(header);
      expect(result).toEqual({
        message: 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.',
        waitMs: null,
      });
      expect(result.message).not.toContain('XQZ');
    },
  );

  it('envio de mensagem do portal: mesma voz, com a abertura das mensagens', () => {
    expect(tooManyAttempts('30', TOO_MANY_MESSAGES_LEAD)).toEqual({
      message: 'Muitas mensagens em pouco tempo. Aguarde 1 minuto e tente de novo.',
      waitMs: 30_000,
    });
    expect(tooManyAttempts(null, TOO_MANY_MESSAGES_LEAD).message).toBe(
      'Muitas mensagens em pouco tempo. Aguarde alguns minutos e tente de novo.',
    );
  });
});
