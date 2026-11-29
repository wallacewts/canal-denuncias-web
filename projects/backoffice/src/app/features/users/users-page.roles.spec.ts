import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { ConfirmDialog } from '@canal/shared';
import { of } from 'rxjs';
import { StaffSession } from '../auth/staff-session';
import { EditRolesDialog } from './edit-roles-dialog';
import { UsersApi } from './users.api';
import { UsersPage } from './users-page';
import { staffUser } from './users.testing';
import type { StaffUser } from './users.types';

const SELF_ID = '0193a7b0-0000-7000-8000-0000000000aa';
const ANA = staffUser({ id: '0193a7b0-0000-7000-8000-000000000001', name: 'Ana Souza' });
const SELF = staffUser({ id: SELF_ID, name: 'Eu Mesma', roles: ['ADMIN'] });

describe('UsersPage: perfis (BADM-04)', () => {
  const list = vi.fn();
  const refresh = vi.fn().mockResolvedValue(undefined);
  let canManage = true;
  let dialogResult: unknown;
  const open = vi.fn();

  async function render(users: StaffUser[] = [ANA, SELF]) {
    list.mockReturnValue(of({ items: users, nextCursor: null }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: UsersApi, useValue: { list } },
        { provide: ConfirmDialog, useValue: { open: vi.fn() } },
        { provide: MatDialog, useValue: { open } },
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
    const choose = async (name: string, action: string) => {
      (card(name).querySelector('[data-testid="user-actions"]') as HTMLButtonElement).click();
      await settle();
      await vi.waitFor(() => expect(document.querySelector('.mat-mdc-menu-panel')).not.toBeNull());
      const item = [...document.querySelectorAll('.mat-mdc-menu-panel [mat-menu-item]')].find(
        (i) => i.textContent?.trim() === action,
      ) as HTMLElement | undefined;
      if (!item) throw new Error(`ação "${action}" não encontrada`);
      item.click();
      await settle();
    };
    const announced = () =>
      el.querySelector('[data-testid="announcer"]')?.textContent?.trim() ?? '';
    const alertText = () => el.querySelector('[data-testid="refusal"]')?.textContent?.trim() ?? '';
    return { el, settle, card, choose, announced, alertText };
  }

  beforeEach(() => {
    list.mockReset();
    refresh.mockClear();
    canManage = true;
    dialogResult = undefined;
    open.mockReset().mockImplementation(() => ({
      afterClosed: () => of(dialogResult),
      close: vi.fn(),
    }));
  });
  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = '')),
  );

  it('"Perfis" abre o diálogo para outra pessoa e, na própria linha, em modo leitura', async () => {
    const view = await render();
    await view.choose('Ana Souza', 'Perfis');
    expect(open).toHaveBeenLastCalledWith(
      EditRolesDialog,
      expect.objectContaining({ data: { user: ANA, self: false } }),
    );
    await view.choose('Eu Mesma', 'Perfis');
    expect(open).toHaveBeenLastCalledWith(
      EditRolesDialog,
      expect.objectContaining({ data: { user: SELF, self: true } }),
    );
  });

  it('perfis salvos: a linha recebe o estado da API e o sucesso é anunciado; fechar sem mudança não anuncia', async () => {
    const view = await render();
    await view.choose('Ana Souza', 'Perfis');
    expect(view.announced()).toBe('');
    dialogResult = { ...ANA, roles: ['ANALYST', 'AUDITOR'] };
    await view.choose('Ana Souza', 'Perfis');
    expect(view.card('Ana Souza').textContent).toContain('Analista, Auditor');
    expect(view.announced()).toBe('Perfis atualizados.');
  });

  it('404 avisa e recarrega; 403 relê o /me e vai ao acesso negado sem a permissão', async () => {
    const view = await render();
    dialogResult = 'not-found';
    await view.choose('Ana Souza', 'Perfis');
    expect(view.alertText()).toBe('Essa pessoa não foi encontrada. A lista foi atualizada.');
    expect(list).toHaveBeenCalledTimes(2);

    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    canManage = false;
    dialogResult = 'forbidden';
    await view.choose('Ana Souza', 'Perfis');
    await view.settle();
    expect(refresh).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/acesso-negado');
  });
});
