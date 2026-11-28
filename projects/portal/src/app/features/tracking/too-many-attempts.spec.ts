import { tooManyAttemptsMessage } from './too-many-attempts';

describe('tooManyAttemptsMessage (429 da abertura do acesso)', () => {
  it.each([
    ['1', 'Aguarde 1 minuto'],
    ['60', 'Aguarde 1 minuto'],
    ['61', 'Aguarde 2 minutos'],
    ['0', 'Aguarde 1 minuto'],
    [' 840 ', 'Aguarde 14 minutos'],
    ['900', 'Aguarde 15 minutos'],
  ])('Retry-After %s segundos → "%s"', (header, expected) => {
    expect(tooManyAttemptsMessage(header)).toBe(
      `Muitas tentativas em pouco tempo. ${expected} e tente de novo.`,
    );
  });

  it.each([null, '', 'XQZ', '-5', '1.5', 'Wed, 21 Oct 2026 07:28:00 GMT'])(
    'sem um número de segundos (%s), usa o texto padrão sem repetir o valor',
    (header) => {
      const message = tooManyAttemptsMessage(header);
      expect(message).toBe(
        'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.',
      );
      expect(message).not.toContain('XQZ');
    },
  );
});
