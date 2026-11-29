import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ConfirmDialog } from '@canal/shared';
import { Subject, of, throwError } from 'rxjs';
import { StaffSession } from '../auth/staff-session';
import { UsersApi } from './users.api';
import { UsersPage } from './users-page';
import { staffUser } from './users.testing';
import type { StaffUser } from './users.types';

const SELF_ID = '0193a7b0-0000-7000-8000-0000000000aa';
const ANA = staffUser({ id: '0193a7b0-0000-7000-8000-000000000001', name: 'Ana Souza' });
const conflict = (code: string, details?: object) =>
  new HttpErrorResponse({
    status: 409,
    error: {
      statusCode: 409,
      error: 'Conflict',
      message: 'm',
      code,
      ...(details ? { details } : {}),
    },
  });

describe('UsersPage: nome e status (BADM-03)', () => {
  const list = vi.fn();
  const changeStatus = vi.fn();
  const updateName = vi.fn();
  const confirm = vi.fn();
  const refresh = vi.fn().mockResolvedValue(undefined);
  let canManage = true;

  async function render(users: StaffUser[] = [ANA]) {
    list.mockReturnValue(of({ items: users, nextCursor: null }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: UsersApi, useValue: { list, changeStatus, updateName } },
        { provide: ConfirmDialog, useValue: { open: confirm } },
        {
          provide: StaffSession,
          useValue: { user: signal({ id: SELF_ID }), refresh, can: () => canManage },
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
    const choose = async (name: string, action: string) => {
      const item = (await menuItems(name)).find((i) => i.textContent?.trim() === action);
      if (!item) throw new Error(`ação "${action}" não encontrada`);
      item.click();
      await settle();
    };
    const closeMenu = async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      document.querySelector<HTMLElement>('.cdk-overlay-backdrop')?.click();
      await settle();
    };
    const announced = () =>
      el.querySelector('[data-testid="announcer"]')?.textContent?.trim() ?? '';
    const alertText = () => el.querySelector('[data-testid="refusal"]')?.textContent?.trim() ?? '';
    return { el, settle, card, menuItems, choose, closeMenu, announced, alertText };
  }

  beforeEach(() => {
    for (const fn of [list, changeStatus, updateName, confirm]) fn.mockReset();
    refresh.mockClear();
    canManage = true;
  });
  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = '')),
  );

  it('ações conforme o status; a própria linha não tem ações de status', async () => {
    const users = [
      staffUser({ id: '1', name: 'Ativa A', status: 'ACTIVE' }),
      staffUser({ id: '2', name: 'Bloqueada B', status: 'BLOCKED' }),
      staffUser({ id: '3', name: 'Desativada C', status: 'DISABLED' }),
      staffUser({ id: SELF_ID, name: 'Eu Mesma', status: 'ACTIVE' }),
    ];
    const view = await render(users);
    const labels = async (name: string) => {
      const items = (await view.menuItems(name)).map((i) => i.textContent?.trim());
      await view.closeMenu();
      return items.filter((l) =>
        ['Corrigir nome', 'Bloquear', 'Desativar', 'Reativar'].includes(l ?? ''),
      );
    };
    expect(await labels('Ativa A')).toEqual(['Corrigir nome', 'Bloquear', 'Desativar']);
    expect(await labels('Bloqueada B')).toEqual(['Corrigir nome', 'Desativar', 'Reativar']);
    expect(await labels('Desativada C')).toEqual(['Corrigir nome', 'Reativar']);
    expect(await labels('Eu Mesma')).toEqual(['Corrigir nome']);
  });

  it('confirmação com o aviso de sessões; sem confirmar, nada é enviado', async () => {
    confirm.mockReturnValue(of(false));
    const view = await render();
    await view.choose('Ana Souza', 'Bloquear');
    expect(confirm).toHaveBeenCalledWith({
      title: 'Bloquear Ana Souza?',
      message:
        'A pessoa não consegue entrar enquanto estiver bloqueada, e as sessões abertas dela são encerradas agora. Você pode reativar depois.',
      confirmLabel: 'Bloquear',
      cancelLabel: 'Manter acesso',
    });
    expect(changeStatus).not.toHaveBeenCalled();
    await view.choose('Ana Souza', 'Desativar');
    expect(confirm.mock.lastCall?.[0]).toMatchObject({
      title: 'Desativar Ana Souza?',
      confirmLabel: 'Desativar',
      cancelLabel: 'Manter acesso',
    });
    expect(confirm.mock.lastCall?.[0].message).toContain(
      'sessões abertas dela são encerradas agora',
    );
  });

  it('confirmado: a linha recebe o estado da API (mesmo se diferente), anuncia, e as ações ficam indisponíveis durante a chamada', async () => {
    confirm.mockReturnValue(of(true));
    const reply = new Subject<StaffUser>();
    changeStatus.mockReturnValue(reply.asObservable());
    const view = await render();
    await view.choose('Ana Souza', 'Bloquear');
    expect(changeStatus).toHaveBeenCalledWith(ANA.id, 'BLOCKED');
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
    reply.next({ ...ANA, name: 'Ana Souza Lima', status: 'BLOCKED' });
    reply.complete();
    await view.settle();
    const updated = view.card('Ana Souza Lima');
    expect(updated.textContent).toContain('Bloqueada');
    expect(
      (updated.querySelector('[data-testid="user-actions"]') as HTMLButtonElement).getAttribute(
        'aria-disabled',
      ),
    ).toBeNull();
    expect(view.announced()).toBe('Ana Souza Lima foi bloqueada.');
  });

  it('recusas: denúncias atribuídas com a quantidade (singular e plural) e último administrador; o status não muda', async () => {
    confirm.mockReturnValue(of(true));
    const view = await render();
    changeStatus.mockReturnValue(
      throwError(() => conflict('USER_HAS_ASSIGNED_REPORTS', { assignedReports: 3 })),
    );
    await view.choose('Ana Souza', 'Desativar');
    expect(view.alertText()).toBe(
      'Essa pessoa tem 3 denúncias atribuídas. Peça ao gestor de compliance para reatribuí-las antes de desativar.',
    );
    expect(view.card('Ana Souza').textContent).toContain('Ativa');
    changeStatus.mockReturnValue(
      throwError(() => conflict('USER_HAS_ASSIGNED_REPORTS', { assignedReports: 1 })),
    );
    await view.choose('Ana Souza', 'Desativar');
    expect(view.alertText()).toContain('1 denúncia atribuída.');
    changeStatus.mockReturnValue(throwError(() => conflict('LAST_ACTIVE_ADMIN')));
    await view.choose('Ana Souza', 'Bloquear');
    expect(view.alertText()).toBe(
      'O sistema precisa ter ao menos um administrador ativo. Cadastre ou reative outro administrador antes.',
    );
    expect(view.announced()).toBe('');
  });

  it('404 avisa e recarrega a lista; 403 relê o /me e vai ao acesso negado sem a permissão', async () => {
    confirm.mockReturnValue(of(true));
    const view = await render();
    changeStatus.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    await view.choose('Ana Souza', 'Bloquear');
    expect(view.alertText()).toBe('Essa pessoa não foi encontrada. A lista foi atualizada.');
    expect(list).toHaveBeenCalledTimes(2);

    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    canManage = false;
    changeStatus.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 403 })));
    await view.choose('Ana Souza', 'Bloquear');
    await view.settle();
    expect(refresh).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/acesso-negado');
  });

  it('corrigir o nome atualiza a linha e anuncia; o próprio nome relê o /me', async () => {
    const view = await render([ANA, staffUser({ id: SELF_ID, name: 'Eu Mesma' })]);
    updateName.mockReturnValue(of({ ...ANA, name: 'Ana Maria' }));
    await view.choose('Ana Souza', 'Corrigir nome');
    await vi.waitFor(() =>
      expect(document.querySelector('app-edit-name-dialog input')).not.toBeNull(),
    );
    const input = document.querySelector('app-edit-name-dialog input') as HTMLInputElement;
    input.value = 'Ana Maria';
    input.dispatchEvent(new Event('input'));
    document.querySelector('app-edit-name-dialog form')?.dispatchEvent(new Event('submit'));
    await vi.waitFor(() => expect(view.card('Ana Maria')).toBeDefined());
    await view.settle();
    expect(view.announced()).toBe('Nome atualizado.');
    expect(refresh).not.toHaveBeenCalled();

    updateName.mockReturnValue(of(staffUser({ id: SELF_ID, name: 'Eu Nova' })));
    await view.choose('Eu Mesma', 'Corrigir nome');
    await vi.waitFor(() =>
      expect(document.querySelector('app-edit-name-dialog input')).not.toBeNull(),
    );
    const own = document.querySelector('app-edit-name-dialog input') as HTMLInputElement;
    own.value = 'Eu Nova';
    own.dispatchEvent(new Event('input'));
    document.querySelector('app-edit-name-dialog form')?.dispatchEvent(new Event('submit'));
    await vi.waitFor(() => expect(refresh).toHaveBeenCalled());
  });
});
