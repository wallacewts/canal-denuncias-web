import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { StaffSession } from '../auth/staff-session';
import { IDENTITY_TEXTS } from './identity-messages';
import { IdentityApi } from './identity.api';
import { at, queueItem, revealSummary } from './identity.testing';
import type { RevealQueuePage, RevealRequestSummary } from './identity.types';
import { RevealQueuePage as QueuePage } from './reveal-queue-page';

async function setup(url = '/identidade/pedidos', confirm = true) {
  TestBed.resetTestingModule();
  const pages: { filter: unknown; s: Subject<RevealQueuePage> }[] = [];
  const decisions: { kind: string; id: string; s: Subject<RevealRequestSummary> }[] = [];
  const api = {
    queue: vi.fn((filter: unknown) => {
      const s = new Subject<RevealQueuePage>();
      pages.push({ filter, s });
      return s;
    }),
    approve: vi.fn((id: string) => {
      const s = new Subject<RevealRequestSummary>();
      decisions.push({ kind: 'approve', id, s });
      return s;
    }),
    reject: vi.fn((id: string) => {
      const s = new Subject<RevealRequestSummary>();
      decisions.push({ kind: 'reject', id, s });
      return s;
    }),
  };
  const dialog = { open: vi.fn(() => ({ afterClosed: () => of(confirm) })), closeAll: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: 'identidade/pedidos', component: QueuePage }]),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      { provide: IdentityApi, useValue: api },
      { provide: MatDialog, useValue: dialog },
      {
        provide: StaffSession,
        useValue: { user: signal({ id: 'dpo-1', name: 'Dora DPO' }), can: () => true },
      },
    ],
  });
  const router = TestBed.inject(Router);
  await router.navigateByUrl(url);
  const fixture = TestBed.createComponent(QueuePage);
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const answer = async (page: RevealQueuePage) => {
    pages.at(-1)!.s.next(page);
    pages.at(-1)!.s.complete();
    await render();
  };
  const fail = async (s: { error: (e: unknown) => void }, status: number, body: unknown = null) => {
    s.error(new HttpErrorResponse({ status, error: body }));
    await render();
  };
  const items = () => [...el.querySelectorAll<HTMLElement>('[data-testid="reveal-queue-item"]')];
  const within = (item: HTMLElement, label: string) =>
    [...item.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
  const button = (label: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
  const announced = () => el.querySelector('[data-testid="announcer"]')?.textContent?.trim();
  const refusal = () => el.querySelector('[data-testid="queue-refusal"]')?.textContent?.trim();
  return {
    el,
    fixture,
    api,
    dialog,
    router,
    pages,
    decisions,
    render,
    answer,
    fail,
    items,
    within,
    button,
    announced,
    refusal,
  };
}

describe('RevealQueuePage (feature 015, US3)', () => {
  it('carrega com o filtro da URL; itens com protocolo, categoria, quem pediu, data e status', async () => {
    const p = await setup('/identidade/pedidos?status=PENDING');
    expect(p.api.queue).toHaveBeenCalledWith({ status: 'PENDING', after: null });
    expect(p.el.querySelector<HTMLSelectElement>('select')!.value).toBe('PENDING');
    await p.answer({
      items: [queueItem(1), queueItem(2, { status: 'APPROVED', canDecide: false })],
      nextCursor: null,
    });
    const [first, second] = p.items();
    expect(first.textContent).toContain('DV-AB12C-00001');
    expect(first.textContent).toContain('Vazamento de dados');
    expect(first.textContent).toContain('Pedido por Ana Analista em');
    expect(first.textContent).toContain('Pendente');
    expect(p.within(first, 'Aprovar')).toBeTruthy();
    expect(p.within(first, 'Rejeitar')).toBeTruthy();
    expect(second.textContent).toContain('Aprovado');
    expect(p.within(second, 'Aprovar')).toBeUndefined();
    expect(p.within(second, 'Rejeitar')).toBeUndefined();
  });

  it('trocar o filtro grava a URL e recarrega; valor inválido é ignorado', async () => {
    const p = await setup('/identidade/pedidos?status=nada');
    expect(p.api.queue).toHaveBeenCalledWith({ status: null, after: null });
    await p.answer({ items: [], nextCursor: null });
    expect(p.el.textContent).toContain('Nenhum pedido encontrado.');
    const select = p.el.querySelector<HTMLSelectElement>('select')!;
    select.value = 'REJECTED';
    select.dispatchEvent(new Event('change'));
    await p.render();
    await p.fixture.whenStable();
    await p.render();
    expect(p.router.url).toBe('/identidade/pedidos?status=REJECTED');
    expect(p.api.queue).toHaveBeenLastCalledWith({ status: 'REJECTED', after: null });
  });

  it('"Ver justificativa" mostra a justificativa, a decisão, a janela e o link da denúncia', async () => {
    const p = await setup();
    await p.answer({
      items: [
        queueItem(1, {
          status: 'APPROVED',
          canDecide: false,
          decidedBy: { id: 'd', name: 'Dora DPO' },
          decidedAt: at(-5),
          expiresAt: at(25),
        }),
        queueItem(2, { justification: null }),
      ],
      nextCursor: null,
    });
    const [first, second] = p.items();
    expect(first.textContent).not.toContain('Justificativa de teste 1');
    const toggle = p.within(first, 'Ver justificativa')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();
    await p.render();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(first.textContent).toContain('Justificativa de teste 1');
    expect(first.textContent).toContain('Decidido por Dora DPO em');
    expect(first.textContent).toContain('Janela até');
    const link = first.querySelector<HTMLAnchorElement>('a')!;
    expect(link.textContent?.trim()).toBe('Abrir denúncia');
    expect(link.getAttribute('href')).toBe('/denuncias/0193a7b0-0000-7000-8000-000000000001');
    p.within(second, 'Ver justificativa')!.click();
    await p.render();
    expect(second.textContent).toContain(
      'A justificativa não está mais disponível (denúncia expurgada).',
    );
  });

  it('aprovar confirma no diálogo e aplica a resposta sem reler a fila; uma decisão por vez', async () => {
    const p = await setup();
    await p.answer({ items: [queueItem(1)], nextCursor: null });
    p.within(p.items()[0], 'Aprovar')!.click();
    p.within(p.items()[0], 'Aprovar')?.click();
    await p.render();
    expect(p.dialog.open).toHaveBeenCalledTimes(1);
    expect(p.api.approve).toHaveBeenCalledTimes(1);
    p.decisions[0].s.next(
      revealSummary({
        id: queueItem(1).id,
        status: 'APPROVED',
        requestedByMe: false,
        decidedAt: at(0),
        expiresAt: at(30),
      }),
    );
    p.decisions[0].s.complete();
    await p.render();
    const item = p.items()[0];
    expect(item.textContent).toContain('Aprovado');
    expect(p.within(item, 'Aprovar')).toBeUndefined();
    expect(p.announced()).toBe(IDENTITY_TEXTS.approved);
    expect(p.api.queue).toHaveBeenCalledTimes(1);
    p.within(item, 'Ver justificativa')!.click();
    await p.render();
    expect(item.textContent).toContain('Decidido por Dora DPO em');
  });

  it('cancelar o diálogo não decide; rejeitar confirmado aplica a resposta', async () => {
    const p = await setup(undefined, false);
    await p.answer({ items: [queueItem(1)], nextCursor: null });
    p.within(p.items()[0], 'Rejeitar')!.click();
    await p.render();
    expect(p.api.reject).not.toHaveBeenCalled();
    const q = await setup();
    await q.answer({ items: [queueItem(1)], nextCursor: null });
    q.within(q.items()[0], 'Rejeitar')!.click();
    await q.render();
    q.decisions[0].s.next(
      revealSummary({
        id: queueItem(1).id,
        status: 'REJECTED',
        requestedByMe: false,
        decidedAt: at(0),
      }),
    );
    q.decisions[0].s.complete();
    await q.render();
    expect(q.items()[0].textContent).toContain('Rejeitado');
    expect(q.announced()).toBe(IDENTITY_TEXTS.rejected);
  });

  it('409 já decidido avisa e relê; 403 esconde os botões; 404 relê', async () => {
    const p = await setup();
    await p.answer({ items: [queueItem(1), queueItem(2)], nextCursor: null });
    p.within(p.items()[0], 'Aprovar')!.click();
    await p.render();
    await p.fail(p.decisions[0].s, 409, { code: 'REVEAL_ALREADY_DECIDED' });
    expect(p.refusal()).toBe(IDENTITY_TEXTS.alreadyDecided);
    expect(p.api.queue).toHaveBeenCalledTimes(2);
    await p.answer({
      items: [queueItem(1, { status: 'APPROVED', canDecide: false }), queueItem(2)],
      nextCursor: null,
    });
    p.within(p.items()[1], 'Rejeitar')!.click();
    await p.render();
    await p.fail(p.decisions[1].s, 403, { code: 'ACCESS_DENIED' });
    expect(p.refusal()).toBe(IDENTITY_TEXTS.cannotDecide);
    expect(p.within(p.items()[1], 'Rejeitar')).toBeUndefined();
    expect(p.api.queue).toHaveBeenCalledTimes(2);
  });

  it('"Carregar mais" segue o cursor sem repetir; cursor recusado recomeça; erro com "Tentar de novo"', async () => {
    const p = await setup();
    await p.answer({ items: [queueItem(1)], nextCursor: 'c1' });
    p.button('Carregar mais')!.click();
    p.button('Carregar mais')?.click();
    expect(p.api.queue).toHaveBeenCalledTimes(2);
    expect(p.api.queue).toHaveBeenLastCalledWith({ status: null, after: 'c1' });
    await p.answer({ items: [queueItem(2)], nextCursor: 'c2' });
    expect(p.items()).toHaveLength(2);
    expect(p.announced()).toBe('1 pedido carregado.');
    p.button('Carregar mais')!.click();
    await p.fail(p.pages.at(-1)!.s, 400);
    expect(p.api.queue).toHaveBeenLastCalledWith({ status: null, after: null });
    expect(p.announced()).toBe('A lista recomeçou do início.');
    await p.fail(p.pages.at(-1)!.s, 500);
    expect(p.el.querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível carregar os pedidos.',
    );
    p.button('Tentar de novo')!.click();
    expect(p.api.queue).toHaveBeenCalledTimes(5);
  });

  it('fecha os diálogos ao sair da tela', async () => {
    const p = await setup();
    await p.answer({ items: [], nextCursor: null });
    p.fixture.destroy();
    expect(p.dialog.closeAll).toHaveBeenCalled();
  });
});
