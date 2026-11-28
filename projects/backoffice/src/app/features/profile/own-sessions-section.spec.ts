import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ConfirmDialog } from '@canal/shared';
import { of, throwError } from 'rxjs';
import { StaffSession } from '../auth/staff-session';
import { OwnSessionsSection } from './own-sessions-section';
import { SessionsApi } from './sessions.api';
import type { OwnSession } from './sessions.types';

const CURRENT: OwnSession = {
  id: 'a'.repeat(32),
  createdAt: '2026-11-28T12:00:00.000Z',
  lastActiveAt: '2026-11-28T12:30:00.000Z',
  ip: '203.0.113.10',
  userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/140',
  current: true,
};
const OTHER: OwnSession = {
  id: 'b'.repeat(32),
  createdAt: '2026-11-27T09:00:00.000Z',
  lastActiveAt: '2026-11-27T10:00:00.000Z',
  ip: null,
  userAgent: null,
  current: false,
};

describe('OwnSessionsSection (BPRF-03, R7)', () => {
  const list = vi.fn();
  const revoke = vi.fn();
  const confirm = vi.fn();
  const signOut = vi.fn();

  function render() {
    TestBed.configureTestingModule({
      providers: [
        { provide: SessionsApi, useValue: { list, revoke } },
        { provide: ConfirmDialog, useValue: { open: confirm } },
        { provide: StaffSession, useValue: { signOut } },
      ],
    });
    const fixture = TestBed.createComponent(OwnSessionsSection);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const rows = () => [...el.querySelectorAll('[data-testid="session-row"]')] as HTMLElement[];
    const button = (text: string) =>
      [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
    const status = () => el.querySelector('[role="status"]')?.textContent?.trim();
    return { fixture, el, rows, button, status };
  }

  beforeEach(() => {
    list.mockReset().mockReturnValue(of([CURRENT, OTHER]));
    revoke.mockReset();
    confirm.mockReset();
    signOut.mockReset();
  });

  it('mostra criação, último uso, IP e navegador, "Não informado" e a atual em texto; o id nunca aparece', () => {
    const { el, rows } = render();
    expect(el.querySelector('h2')?.textContent?.trim()).toBe('Sessões abertas');
    expect(rows()).toHaveLength(2);
    expect(rows()[0].textContent).toContain('Esta sessão');
    expect(rows()[0].textContent).toContain('203.0.113.10');
    expect(rows()[0].textContent).toContain('Chrome/140');
    expect(rows()[0].textContent).toMatch(/\d{2}\/\d{2}\/2026 \d{2}:\d{2}:\d{2}/);
    expect(rows()[1].textContent).not.toContain('Esta sessão');
    expect(rows()[1].textContent?.match(/Não informado/g)).toHaveLength(2);
    expect(el.innerHTML).not.toContain(CURRENT.id);
    expect(el.innerHTML).not.toContain(OTHER.id);
  });

  it('encerrar outra pede confirmação; "Manter" não chama a API', () => {
    confirm.mockReturnValue(of(false));
    const { button } = render();
    button('Encerrar sessão')?.click();
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Encerrar esta sessão?',
        confirmLabel: 'Encerrar sessão',
        cancelLabel: 'Manter',
      }),
    );
    expect(revoke).not.toHaveBeenCalled();
  });

  it('encerrar confirmado remove a linha e anuncia', () => {
    confirm.mockReturnValue(of(true));
    revoke.mockReturnValue(of(undefined));
    const { button, rows, status, fixture } = render();
    button('Encerrar sessão')?.click();
    fixture.detectChanges();
    expect(revoke).toHaveBeenCalledWith(OTHER.id);
    expect(rows()).toHaveLength(1);
    expect(status()).toBe('Sessão encerrada.');
  });

  it('404 avisa que já estava encerrada e recarrega', () => {
    confirm.mockReturnValue(of(true));
    revoke.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    const { button, status, fixture } = render();
    button('Encerrar sessão')?.click();
    fixture.detectChanges();
    expect(status()).toBe('Essa sessão já estava encerrada.');
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('"Sair desta sessão" confirma e usa o "Sair" (nunca o encerramento por id)', () => {
    confirm.mockReturnValue(of(true));
    const { button } = render();
    button('Sair desta sessão')?.click();
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Sair do backoffice?',
        confirmLabel: 'Sair',
        cancelLabel: 'Ficar',
      }),
    );
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(revoke).not.toHaveBeenCalled();
  });

  it('"Ficar" não sai', () => {
    confirm.mockReturnValue(of(false));
    const { button } = render();
    button('Sair desta sessão')?.click();
    expect(signOut).not.toHaveBeenCalled();
  });

  it('erro ao carregar mostra "Tentar de novo"', () => {
    list.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    const { el, button, fixture, rows } = render();
    expect(el.textContent).toContain('Não foi possível carregar suas sessões.');
    list.mockReturnValue(of([CURRENT]));
    button('Tentar de novo')?.click();
    fixture.detectChanges();
    expect(rows()).toHaveLength(1);
  });
});
