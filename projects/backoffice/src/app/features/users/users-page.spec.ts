import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { StaffSession } from '../auth/staff-session';
import { UsersApi } from './users.api';
import { UsersPage } from './users-page';
import type { StaffUser, StaffUserPage } from './users.types';
import { staffUser } from './users.testing';

const SELF_ID = '0193a7b0-0000-7000-8000-0000000000aa';
const page = (items: StaffUser[], nextCursor: string | null = null): StaffUserPage => ({
  items,
  nextCursor,
});

describe('UsersPage: lista da equipe (BADM-01)', () => {
  const list = vi.fn();

  async function render() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: UsersApi, useValue: { list } },
        {
          provide: StaffSession,
          useValue: { user: signal({ id: SELF_ID }), refresh: vi.fn(), can: () => true },
        },
      ],
    });
    const fixture = TestBed.createComponent(UsersPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const cards = () => [...el.querySelectorAll('[data-testid="user-row"]')] as HTMLElement[];
    const button = (name: string) =>
      [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === name);
    const select = async (label: string, value: string) => {
      const field = [...el.querySelectorAll('select')].find(
        (s) => s.getAttribute('aria-label') === label || s.id === `filter-${label}`,
      ) as HTMLSelectElement;
      field.value = value;
      field.dispatchEvent(new Event('change'));
      await settle();
    };
    const status = () =>
      el.querySelector('[role="status"][data-testid="announcer"]')?.textContent?.trim();
    return { fixture, el, cards, button, select, settle, status };
  }

  beforeEach(() => list.mockReset());

  it('mostra nome, e-mail, perfis em português, status e segundo fator em texto, primeiro acesso e último acesso', async () => {
    list.mockReturnValue(
      of(
        page([
          staffUser(),
          staffUser({
            id: SELF_ID,
            name: 'Eu Mesma',
            roles: ['ADMIN', 'DPO'],
            status: 'BLOCKED',
            mfaEnabled: false,
            passwordChangeRequired: true,
            lastLoginAt: null,
          }),
        ]),
      ),
    );
    const { cards } = await render();
    expect(list).toHaveBeenCalledWith({ status: null, role: null }, null);
    const [ana, self] = cards();
    expect(ana.textContent).toContain('Ana Souza');
    expect(ana.textContent).toContain('ana@x.test');
    expect(ana.textContent).toContain('Analista');
    expect(ana.textContent).toContain('Ativa');
    expect(ana.textContent).toContain('Segundo fator cadastrado');
    // Na tabela, o cabeçalho da coluna dá o rótulo "Último acesso" (feature 018).
    expect(ana.textContent).toMatch(/20\/11\/2026 \d{2}:30:00/);
    expect(ana.textContent).not.toContain('Você');
    expect(ana.textContent).not.toContain('Aguardando o primeiro acesso');
    expect(self.textContent).toContain('Você');
    expect(self.textContent).toContain('Administrador, Encarregado de dados (DPO)');
    expect(self.textContent).toContain('Bloqueada');
    expect(self.textContent).toContain('Sem segundo fator');
    expect(self.textContent).toContain('Aguardando o primeiro acesso');
    expect(self.textContent).toContain('Nunca entrou');
  });

  it('design system: status da conta em tons diferentes e nenhum par success + info no mesmo cartão', async () => {
    list.mockReturnValue(
      of(
        page([
          staffUser({ id: 'a', status: 'ACTIVE' }),
          staffUser({
            id: 'b',
            status: 'BLOCKED',
            mfaEnabled: false,
            passwordChangeRequired: true,
          }),
          staffUser({ id: SELF_ID, status: 'DISABLED' }),
        ]),
      ),
    );
    const { cards } = await render();
    const tones = (card: HTMLElement) =>
      [...card.querySelectorAll('lib-status-chip')].map(
        (chip) => chip.className.match(/tone-(\w+)/)?.[1],
      );
    const statusTone = (card: HTMLElement) =>
      tones(card)[card.textContent?.includes('Você') ? 1 : 0];
    expect(new Set(cards().map(statusTone)).size).toBe(3);
    for (const card of cards()) {
      const used = tones(card);
      // O tema atual tem success e info com a mesma cor (docs/design-system): os dois nunca convivem num cartão.
      expect(used.includes('success') && used.includes('info')).toBe(false);
    }
  });

  it('filtros recomeçam a lista do início e podem ser limpos', async () => {
    list.mockReturnValue(of(page([staffUser()], 'c1')));
    const { select, cards, button } = await render();
    list.mockReturnValue(of(page([staffUser({ id: 'b', name: 'Bia', status: 'BLOCKED' })])));
    await select('status', 'BLOCKED');
    expect(list).toHaveBeenLastCalledWith({ status: 'BLOCKED', role: null }, null);
    expect(
      cards().map((c) => c.querySelector('[data-testid="user-name"]')?.textContent?.trim()),
    ).toEqual(['Bia']);
    await select('role', 'DPO');
    expect(list).toHaveBeenLastCalledWith({ status: 'BLOCKED', role: 'DPO' }, null);
    button('Limpar filtros')?.click();
    expect(list).toHaveBeenLastCalledWith({ status: null, role: null }, null);
  });

  it('"Carregar mais" acrescenta a página seguinte, anuncia e some sem próxima página', async () => {
    list.mockReturnValue(of(page([staffUser()], 'c1')));
    const { button, cards, settle, status } = await render();
    list.mockReturnValue(of(page([staffUser({ id: 'b', name: 'Bia' })], null)));
    button('Carregar mais')?.click();
    await settle();
    expect(list).toHaveBeenLastCalledWith({ status: null, role: null }, 'c1');
    expect(cards()).toHaveLength(2);
    expect(status()).toBe('Mais 1 pessoa carregada.');
    expect(button('Carregar mais')).toBeUndefined();
  });

  it('página que chega depois de trocar o filtro é descartada', async () => {
    const slow = new Subject<StaffUserPage>();
    list.mockReturnValue(slow.asObservable());
    const { select, cards, settle } = await render();
    list.mockReturnValue(of(page([staffUser({ id: 'b', name: 'Bia' })])));
    await select('status', 'BLOCKED');
    slow.next(page([staffUser({ id: 'velha', name: 'Velha' })]));
    await settle();
    expect(
      cards().map((c) => c.querySelector('[data-testid="user-name"]')?.textContent?.trim()),
    ).toEqual(['Bia']);
  });

  it('lista vazia com filtros oferece limpar; erro oferece tentar de novo', async () => {
    list.mockReturnValue(of(page([])));
    const { el, select, button, settle } = await render();
    await select('status', 'DISABLED');
    expect(el.textContent).toContain('Ninguém com esses filtros.');
    expect(button('Limpar filtros')).toBeDefined();

    list.mockReturnValue(throwError(() => new Error('rede')));
    await select('status', 'ACTIVE');
    expect(el.textContent).toContain('Não foi possível carregar a equipe.');
    list.mockReturnValue(of(page([staffUser()])));
    button('Tentar de novo')?.click();
    await settle();
    expect(list).toHaveBeenLastCalledWith({ status: 'ACTIVE', role: null }, null);
    expect(el.textContent).toContain('Ana Souza');
  });

  describe('cadastro (BADM-02)', () => {
    const PASSWORD = 'Kx7-q2Mz9pR4tWv8nB3c';
    const create = vi.fn();
    const body = () => document.body.textContent ?? '';
    const button = (name: string) =>
      [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === name);

    async function openAndCreate() {
      TestBed.overrideProvider(UsersApi, { useValue: { list, create } });
      const view = await render();
      create.mockReturnValue(
        of({ user: staffUser({ id: 'nova', name: 'Nova Pessoa' }), temporaryPassword: PASSWORD }),
      );
      view.button('Cadastrar pessoa')?.click();
      await vi.waitFor(() =>
        expect(document.querySelectorAll('app-create-user-dialog mat-checkbox')).toHaveLength(5),
      );
      const dialog = document.querySelector('app-create-user-dialog') as HTMLElement;
      const type = (name: string, value: string) => {
        const input = dialog.querySelector(`input[formcontrolname="${name}"]`) as HTMLInputElement;
        input.value = value;
        input.dispatchEvent(new Event('input'));
      };
      type('name', 'Nova Pessoa');
      type('email', 'nova@x.test');
      (
        [...dialog.querySelectorAll('mat-checkbox')]
          .find((c) => c.textContent?.includes('Analista'))
          ?.querySelector('input') as HTMLInputElement
      ).click();
      list.mockReturnValue(of(page([staffUser({ id: 'nova', name: 'Nova Pessoa' })])));
      dialog.querySelector('form')?.dispatchEvent(new Event('submit'));
      await vi.waitFor(() => expect(body()).toContain(PASSWORD));
      return view;
    }

    beforeEach(() => {
      create.mockReset();
      list.mockReturnValue(of(page([staffUser()])));
    });

    it('a senha vai direto para o aviso; ao fechar, some da tela e a lista recarrega com a pessoa nova', async () => {
      const view = await openAndCreate();
      button('Fechar')?.click();
      await vi.waitFor(() => expect(body()).not.toContain(PASSWORD));
      await view.settle();
      expect(list).toHaveBeenLastCalledWith({ status: null, role: null }, null);
      expect(
        view.cards().map((c) => c.querySelector('[data-testid="user-name"]')?.textContent?.trim()),
      ).toContain('Nova Pessoa');
      expect(view.status()).toBe('Pessoa cadastrada.');
      expect(view.el.textContent).not.toContain(PASSWORD);
      // O foco volta a "Cadastrar pessoa" (o diálogo do cadastro, que abriu o aviso, já fechou).
      await vi.waitFor(() =>
        expect(document.activeElement?.textContent?.trim()).toBe('Cadastrar pessoa'),
      );
    });

    it('encerramento da sessão com o aviso aberto (a página é destruída na ida ao login): a senha some', async () => {
      const view = await openAndCreate();
      view.fixture.destroy();
      await vi.waitFor(() => expect(body()).not.toContain(PASSWORD));
    });
  });
});
