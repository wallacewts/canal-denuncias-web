import { AttemptsWait, tooManyAttempts } from './too-many-attempts';

describe('tooManyAttempts (429 da entrada, BAUTH-08)', () => {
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
});

describe('AttemptsWait (espera só em memória)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('com espera: bloqueia até o fim e limpa a mensagem sozinha', () => {
    const wait = new AttemptsWait();
    wait.start('120');
    expect(wait.blocked()).toBe(true);
    expect(wait.message()).toContain('Aguarde 2 minutos');
    vi.advanceTimersByTime(119_999);
    expect(wait.blocked()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(wait.blocked()).toBe(false);
    expect(wait.message()).toBeNull();
  });

  it('sem espera: mensagem padrão e botão disponível; clear apaga', () => {
    const wait = new AttemptsWait();
    wait.start(null);
    expect(wait.blocked()).toBe(false);
    expect(wait.message()).toContain('alguns minutos');
    wait.clear();
    expect(wait.message()).toBeNull();
  });

  it('clear cancela o timer (componente destruído)', () => {
    const wait = new AttemptsWait();
    wait.start('60');
    wait.clear();
    expect(vi.getTimerCount()).toBe(0);
    expect(wait.blocked()).toBe(false);
  });
});
