import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { TemporaryPasswordDialog } from './temporary-password-dialog';

const PASSWORD = 'Kx7-q2Mz9pR4tWv8nB3c';

describe('TemporaryPasswordDialog (BADM-02, senha uma única vez)', () => {
  const close = vi.fn();

  async function render() {
    TestBed.configureTestingModule({
      providers: [
        { provide: MatDialogRef, useValue: { close } },
        {
          provide: MAT_DIALOG_DATA,
          useValue: { name: 'Ana Souza', email: 'ana@x.test', temporaryPassword: PASSWORD },
        },
      ],
    });
    const fixture = TestBed.createComponent(TemporaryPasswordDialog);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const button = (name: string) =>
      [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === name);
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { el, button, settle };
  }

  afterEach(() => {
    close.mockReset();
    vi.unstubAllGlobals();
  });

  it('mostra a senha selecionável, o aviso de canal seguro e nenhum download', async () => {
    const { el, button } = await render();
    expect(el.textContent).toContain('Senha provisória de Ana Souza');
    expect(el.textContent).toContain('canal seguro');
    expect(el.textContent).toContain('não pode ser vista de novo');
    const value = el.querySelector('[data-testid="temporary-password"]') as HTMLElement;
    expect(value.textContent?.trim()).toBe(PASSWORD);
    expect(
      [...el.querySelectorAll('button')].some((b) => /baixar/i.test(b.textContent ?? '')),
    ).toBe(false);
    expect(button('Copiar')).toBeDefined();
  });

  it('"Copiar" usa a área de transferência e anuncia; sem ela, orienta copiar à mão', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const first = await render();
    first.button('Copiar')?.click();
    await first.settle();
    expect(writeText).toHaveBeenCalledWith(PASSWORD);
    expect(first.el.querySelector('[role="status"]')?.textContent).toContain('Senha copiada.');

    TestBed.resetTestingModule();
    vi.stubGlobal('navigator', { ...navigator, clipboard: undefined });
    const second = await render();
    second.button('Copiar')?.click();
    await second.settle();
    expect(second.el.querySelector('[role="status"]')?.textContent).toContain(
      'Não foi possível copiar. Selecione a senha e copie manualmente.',
    );
  });

  it('"Fechar" fecha sem devolver nada', async () => {
    const { button } = await render();
    button('Fechar')?.click();
    expect(close).toHaveBeenCalledWith();
  });
});
