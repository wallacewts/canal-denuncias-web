import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ConfirmDialog } from '@canal/shared';
import { Subject, of, throwError } from 'rxjs';
import { StaffSession } from '../auth/staff-session';
import { UsersApi } from './users.api';
import { UsersPage } from './users-page';
import { staffUser } from './users.testing';
import type { StaffUser } from './users.types';

const SELF_ID = '0193a7b0-0000-7000-8000-0000000000aa';
const ANA = staffUser({ id: '0193a7b0-0000-7000-8000-000000000001', name: 'Ana Souza' });
const RESET = 'Redefinir segundo fator';

describe('UsersPage: redefinir o segundo fator (BADM-05)', () => {
  const list = vi.fn();
  const resetMfa = vi.fn();
  const get = vi.fn();
  const confirm = vi.fn();

  async function render(users: StaffUser[] = [ANA]) {
    list.mockReturnValue(of({ items: users, nextCursor: null }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: UsersApi, useValue: { list, resetMfa, get } },
        { provide: ConfirmDialog, useValue: { open: confirm } },
        {
          provide: StaffSession,
          useValue: {
            user: signal({ id: SELF_ID }),
            refresh: vi.fn().mockResolvedValue(undefined),
            can: () => true,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(UsersPage);
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await settle();
    const card = (name: string) =>
      [...el.querySelectorAll('[data-testid="user-row"]')].find((c) =>
        c.querySelector('[data-testid="user-name"]')?.textContent?.includes(name),
      ) as HTMLElement;
    const menuItems = async (name: string) => {
      (card(name).querySelector('[data-testid="user-actions"]') as HTMLButtonElement).click();
      await settle();
      await vi.waitFor(() => expect(document.querySelector('.mat-mdc-menu-panel')).not.toBeNull());
      // O painel mais recente: o anterior pode continuar no DOM durante a animação de saída.
      const panel = [...document.querySelectorAll('.mat-mdc-menu-panel')].at(-1);
      return [...(panel?.querySelectorAll('[mat-menu-item]') ?? [])] as HTMLElement[];
    };
    const closeMenu = async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      document.querySelector<HTMLElement>('.cdk-overlay-backdrop')?.click();
      await settle();
    };
    const choose = async (name: string, action: string) => {
      const item = (await menuItems(name)).find((i) => i.textContent?.trim() === action);
      if (!item) throw new Error(`ação "${action}" não encontrada`);
      item.click();
      await settle();
    };
    const announced = () =>
      el.querySelector('[data-testid="announcer"]')?.textContent?.trim() ?? '';
    const alertText = () => el.querySelector('[data-testid="refusal"]')?.textContent?.trim() ?? '';
    return { el, settle, card, menuItems, closeMenu, choose, announced, alertText };
  }

  beforeEach(() => {
    for (const fn of [list, resetMfa, get, confirm]) fn.mockReset();
  });
  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = '')),
  );

  it('a ação só aparece com o segundo fator cadastrado e fora da própria linha', async () => {
    const view = await render([
      staffUser({ id: '1', name: 'Com Fator', mfaEnabled: true }),
      staffUser({ id: '2', name: 'Sem Fator', mfaEnabled: false }),
      staffUser({ id: SELF_ID, name: 'Eu Mesma', mfaEnabled: true }),
    ]);
    const has = async (name: string) => {
      const items = (await view.menuItems(name)).map((i) => i.textContent?.trim());
      await view.closeMenu();
      return items.includes(RESET);
    };
    expect(await has('Com Fator')).toBe(true);
    expect(await has('Sem Fator')).toBe(false);
    expect(await has('Eu Mesma')).toBe(false);
  });

  it('confirmação com o texto do contrato; sem confirmar, nada é enviado', async () => {
    confirm.mockReturnValue(of(false));
    const view = await render();
    await view.choose('Ana Souza', RESET);
    expect(confirm).toHaveBeenCalledWith({
      title: 'Redefinir o segundo fator de Ana Souza?',
      message:
        'O aplicativo autenticador e os códigos de recuperação atuais deixam de valer, e as sessões abertas dela são encerradas. No próximo login, ela vai cadastrar o autenticador de novo.',
      confirmLabel: 'Redefinir',
      cancelLabel: 'Manter o atual',
    });
    expect(resetMfa).not.toHaveBeenCalled();
  });

  it('confirmado: depois do 204 a linha é relida pela leitura de uma pessoa, o sucesso é anunciado e as ações ficam indisponíveis durante a chamada', async () => {
    confirm.mockReturnValue(of(true));
    const reply = new Subject<void>();
    resetMfa.mockReturnValue(reply.asObservable());
    get.mockReturnValue(of({ ...ANA, mfaEnabled: false }));
    const view = await render();
    await view.choose('Ana Souza', RESET);
    expect(resetMfa).toHaveBeenCalledWith(ANA.id);
    expect(get).not.toHaveBeenCalled();
    const trigger = view
      .card('Ana Souza')
      .querySelector('[data-testid="user-actions"]') as HTMLButtonElement;
    // Indisponível, mas ainda focável (o foco não cai no início da página): itens do menu desabilitados.
    expect(trigger.getAttribute('aria-disabled')).toBe('true');
    expect(trigger.disabled).toBe(false);
    const busyItems = await view.menuItems('Ana Souza');
    expect(busyItems.length).toBeGreaterThan(0);
    expect(busyItems.every((i) => (i as HTMLButtonElement).disabled)).toBe(true);
    await view.closeMenu();
    reply.next();
    reply.complete();
    await view.settle();
    expect(get).toHaveBeenCalledWith(ANA.id);
    expect(view.card('Ana Souza').textContent).toContain('Sem segundo fator');
    expect(
      (
        view.card('Ana Souza').querySelector('[data-testid="user-actions"]') as HTMLButtonElement
      ).getAttribute('aria-disabled'),
    ).toBeNull();
    expect(view.announced()).toBe('Segundo fator de Ana Souza redefinido.');
  });

  it('404 avisa que a pessoa não foi encontrada e recarrega a lista, sem anunciar sucesso', async () => {
    confirm.mockReturnValue(of(true));
    resetMfa.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    const view = await render();
    await view.choose('Ana Souza', RESET);
    expect(view.alertText()).toBe('Essa pessoa não foi encontrada. A lista foi atualizada.');
    expect(list).toHaveBeenCalledTimes(2);
    expect(view.announced()).toBe('');
  });
});
