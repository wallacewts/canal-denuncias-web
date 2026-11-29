import { AttemptsWait } from './too-many-attempts';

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
