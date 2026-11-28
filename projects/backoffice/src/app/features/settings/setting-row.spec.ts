import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { SettingRow } from './setting-row';
import { SettingsApi } from './settings.api';
import type { Setting } from './settings.types';
import { setting } from './settings.testing';

describe('SettingRow (BADM-06, contracts/admin-screens.md)', () => {
  const update = vi.fn();

  function render(value: Setting) {
    TestBed.configureTestingModule({ providers: [{ provide: SettingsApi, useValue: { update } }] });
    const fixture = TestBed.createComponent(SettingRow);
    fixture.componentRef.setInput('setting', value);
    const saved: Setting[] = [];
    const stale: unknown[] = [];
    fixture.componentInstance.saved.subscribe((s) => saved.push(s));
    fixture.componentInstance.stale.subscribe((s) => stale.push(s));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const input = () => el.querySelector('input') as HTMLInputElement | null;
    const button = () => el.querySelector('button[type="submit"]') as HTMLButtonElement | null;
    const type = (v: string) => {
      const i = input()!;
      i.value = v;
      i.dispatchEvent(new Event('input'));
      i.dispatchEvent(new Event('blur'));
      fixture.detectChanges();
    };
    const submit = () => {
      el.querySelector('form')!.dispatchEvent(new Event('submit'));
      fixture.detectChanges();
    };
    const error = () => el.querySelector('lib-form-field-error')?.textContent?.trim() ?? '';
    return { fixture, el, input, button, type, submit, saved, stale, error };
  }

  beforeEach(() => update.mockReset());

  it('editável: rótulo com o nome, unidade, limites, ajuda e data da alteração, sem maxlength', () => {
    const { el, input } = render(setting());
    expect(el.querySelector('mat-label')?.textContent).toContain('Prazo de triagem');
    expect(el.textContent).toContain('horas');
    expect(el.textContent).toContain('De 1 a 720 horas.');
    expect(el.textContent).toContain('Tempo para uma denúncia recebida entrar em triagem.');
    expect(el.textContent).toMatch(/Alterado em \d{2}\/\d{2}\/2026 \d{2}:\d{2}:\d{2}/);
    expect(input()?.value).toBe('72');
    expect(input()?.hasAttribute('maxlength')).toBe(false);
  });

  it('só leitura quando editable é falso: sem campo nem botão', () => {
    const { el, input, button } = render(setting({ editable: false }));
    expect(input()).toBeNull();
    expect(button()).toBeNull();
    expect(el.textContent).toContain('72 horas');
    expect(el.textContent).toContain('Prazo de triagem');
  });

  it('"Salvar" fica indisponível sem mudança e com valor inválido', () => {
    const { button, type } = render(setting());
    expect(button()?.disabled).toBe(true);
    type('48');
    expect(button()?.disabled).toBe(false);
    type('0');
    expect(button()?.disabled).toBe(true);
  });

  it.each([
    ['', 'Informe um valor.'],
    ['1.5', 'Use um número inteiro.'],
    ['0', 'Use um valor de 1 a 720 horas.'],
    ['721', 'Use um valor de 1 a 720 horas.'],
  ])('valor "%s" mostra "%s" e não chama a API', (v, message) => {
    const { type, submit, error } = render(setting());
    type(v);
    submit();
    expect(error()).toBe(message);
    expect(update).not.toHaveBeenCalled();
  });

  it('sucesso envia só a chave, troca pela resposta e emite saved; envio único', () => {
    const response = new Subject<Setting>();
    update.mockReturnValue(response);
    const { type, submit, saved, button, fixture } = render(setting());
    type('48');
    submit();
    submit();
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith('sla.triageHours', 48);
    expect(button()?.disabled).toBe(true);
    response.next(setting({ value: 48, updatedAt: '2026-11-28T12:00:00.000Z' }));
    response.complete();
    fixture.detectChanges();
    expect(saved).toEqual([setting({ value: 48, updatedAt: '2026-11-28T12:00:00.000Z' })]);
  });

  it('400 mantém o valor digitado com o erro no campo', () => {
    update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400 })));
    const { type, submit, input, error } = render(setting());
    type('48');
    submit();
    expect(input()?.value).toBe('48');
    expect(error()).toBe('Valor não aceito. Use um valor de 1 a 720 horas.');
  });

  it.each([403, 404])('%s emite stale (a página avisa e recarrega)', (status) => {
    update.mockReturnValue(throwError(() => new HttpErrorResponse({ status })));
    const { type, submit, stale } = render(setting());
    type('48');
    submit();
    expect(stale).toHaveLength(1);
  });

  it('outros erros não emitem nada (a base de erros avisa)', () => {
    update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    const { type, submit, stale, saved, button } = render(setting());
    type('48');
    submit();
    expect(stale).toHaveLength(0);
    expect(saved).toHaveLength(0);
    expect(button()?.disabled).toBe(false);
  });

  it('nova versão do parâmetro (entrada) atualiza o campo', () => {
    const { fixture, input } = render(setting());
    fixture.componentRef.setInput('setting', setting({ value: 10 }));
    fixture.detectChanges();
    expect(input()?.value).toBe('10');
    void of;
  });
});
