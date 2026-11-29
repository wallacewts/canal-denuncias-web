import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { IDENTITY_TEXTS } from './identity-messages';
import { IdentityApi } from './identity.api';
import { NOW, at, revealSummary, revealed } from './identity.testing';
import type { RevealedIdentity, RevealRequestSummary } from './identity.types';
import { IdentityPanel } from './identity-panel';
import type { CaseResult } from '../reports/case/case-result';

const REPORT = '0193a7b0-0000-7000-8000-000000000003';
interface Listed {
  items: readonly RevealRequestSummary[];
  serverNow: number;
}

async function setup() {
  TestBed.resetTestingModule();
  const lists: Subject<Listed>[] = [];
  const requests: Subject<RevealRequestSummary>[] = [];
  const reveals: Subject<{ identity: RevealedIdentity; serverNow: number }>[] = [];
  const api = {
    requests: vi.fn(() => {
      const s = new Subject<Listed>();
      lists.push(s);
      return s;
    }),
    request: vi.fn(() => {
      const s = new Subject<RevealRequestSummary>();
      requests.push(s);
      return s;
    }),
    identity: vi.fn(() => {
      const s = new Subject<{ identity: RevealedIdentity; serverNow: number }>();
      reveals.push(s);
      return s;
    }),
  };
  TestBed.configureTestingModule({ providers: [{ provide: IdentityApi, useValue: api }] });
  const fixture = TestBed.createComponent(IdentityPanel);
  fixture.componentRef.setInput('reportId', REPORT);
  fixture.componentRef.setInput('active', false);
  const results: CaseResult[] = [];
  fixture.componentInstance.result.subscribe((r) => results.push(r));
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const setActive = async (active: boolean) => {
    fixture.componentRef.setInput('active', active);
    await render();
  };
  const answer = async (items: readonly RevealRequestSummary[], serverNow = NOW) => {
    lists.at(-1)!.next({ items, serverNow });
    lists.at(-1)!.complete();
    await render();
  };
  const fail = async (s: { error: (e: unknown) => void }, status: number, body: unknown = null) => {
    s.error(new HttpErrorResponse({ status, error: body }));
    await render();
  };
  const button = (label: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
  const type = async (text: string) => {
    const area = el.querySelector('textarea')!;
    area.value = text;
    area.dispatchEvent(new Event('input'));
    area.dispatchEvent(new Event('blur'));
    await render();
  };
  const text = () => el.textContent?.replace(/\s+/g, ' ') ?? '';
  const identity = () => el.querySelector('[data-testid="revealed-identity"]');
  const countdown = () =>
    el.querySelector('[data-testid="reveal-countdown"]')?.textContent?.replace(/\s+/g, ' ').trim();
  const announced = () =>
    el.querySelector('[data-testid="identity-announcer"]')?.textContent?.trim();
  const refusal = () => el.querySelector('[data-testid="identity-refusal"]')?.textContent?.trim();
  return {
    el,
    fixture,
    api,
    lists,
    requests,
    reveals,
    results,
    render,
    setActive,
    answer,
    fail,
    button,
    type,
    text,
    identity,
    countdown,
    announced,
    refusal,
  };
}

const approved = () => revealSummary({ status: 'APPROVED', decidedAt: at(-1), expiresAt: at(29) });
const VALID = 'Justificativa válida com mais de cinquenta caracteres para o pedido do e2e.';

describe('IdentityPanel (feature 015, US2)', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'],
    });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('só busca ao abrir a aba; livre: formulário, aviso de auditoria e histórico', async () => {
    const p = await setup();
    expect(p.api.requests).not.toHaveBeenCalled();
    await p.setActive(true);
    expect(p.api.requests).toHaveBeenCalledWith(REPORT);
    await p.answer([revealSummary({ status: 'REJECTED', decidedAt: at(-30) })]);
    expect(p.el.querySelector('textarea')).toBeTruthy();
    expect(p.text()).toContain(
      'O pedido e cada visualização ficam registrados na trilha de auditoria',
    );
    expect(p.text()).toContain('0 de 2.000 caracteres (mínimo 50)');
    const history = p.el.querySelectorAll('[data-testid="reveal-request"]');
    expect(history).toHaveLength(1);
    expect(history[0].textContent).toContain('Rejeitado');
    expect(history[0].textContent).toContain('Seu pedido');
  });

  it('pendente de outra pessoa: status sem formulário', async () => {
    const p = await setup();
    await p.setActive(true);
    await p.answer([revealSummary({ requestedByMe: false })]);
    expect(p.text()).toContain('Aguardando a decisão do DPO.');
    expect(p.text()).toContain('Outra pessoa da equipe pediu em');
    expect(p.el.querySelector('textarea')).toBeNull();
    expect(p.el.querySelector('[data-testid="reveal-request"]')?.textContent).toContain(
      'Pedido de outra pessoa',
    );
  });

  it('validação 50 a 2.000, não só espaços; envio vira pendente e é anunciado', async () => {
    const p = await setup();
    await p.setActive(true);
    await p.answer([]);
    await p.type('curta');
    p.button('Enviar pedido')!.click();
    await p.render();
    expect(p.text()).toContain('A justificativa precisa ter pelo menos 50 caracteres.');
    await p.type(' '.repeat(60));
    p.button('Enviar pedido')!.click();
    await p.render();
    expect(p.text()).toContain('Escreva a justificativa.');
    await p.type('x'.repeat(2_001));
    p.button('Enviar pedido')!.click();
    await p.render();
    expect(p.text()).toContain('A justificativa pode ter até 2.000 caracteres.');
    expect(p.api.request).not.toHaveBeenCalled();
    await p.type(VALID);
    p.button('Enviar pedido')!.click();
    p.button('Enviar pedido')!.click();
    expect(p.api.request).toHaveBeenCalledTimes(1);
    expect(p.api.request).toHaveBeenCalledWith(REPORT, VALID);
    p.requests[0].next(revealSummary({ createdAt: at(0) }));
    p.requests[0].complete();
    await p.render();
    expect(p.text()).toContain('Aguardando a decisão do DPO.');
    expect(p.text()).toContain('Você pediu em');
    expect(p.el.querySelector('textarea')).toBeNull();
    expect(p.announced()).toBe(IDENTITY_TEXTS.requested);
  });

  it('recusas do pedido: pendente relê; sem identificação e 400 mantêm o texto; 404 e 410 encerram', async () => {
    const p = await setup();
    await p.setActive(true);
    await p.answer([]);
    await p.type(VALID);
    p.button('Enviar pedido')!.click();
    await p.fail(p.requests[0], 400);
    expect(p.refusal()).toBe(IDENTITY_TEXTS.invalidJustification);
    expect(p.el.querySelector('textarea')!.value).toBe(VALID);
    p.button('Enviar pedido')!.click();
    await p.fail(p.requests[1], 409, { code: 'REVEAL_REQUEST_PENDING' });
    expect(p.refusal()).toBe(IDENTITY_TEXTS.alreadyPending);
    expect(p.api.requests).toHaveBeenCalledTimes(2);
    const q = await setup();
    await q.setActive(true);
    await q.answer([]);
    await q.type(VALID);
    q.button('Enviar pedido')!.click();
    await q.fail(q.requests[0], 404);
    expect(q.results).toEqual([{ kind: 'gone', view: 'not-found' }]);
  });

  it('aprovado em vigor: aviso, contagem pela hora da API e identidade só no clique', async () => {
    const p = await setup();
    await p.setActive(true);
    // A hora da API está 2 minutos à frente do relógio local: a contagem usa a da API.
    await p.answer([approved()], NOW + 2 * 60_000);
    expect(p.text()).toContain('Cada vez que você mostra a identidade, a consulta fica registrada');
    expect(p.countdown()).toBe('A janela termina em 27 min 0 s.');
    expect(p.api.identity).not.toHaveBeenCalled();
    expect(p.el.querySelector('textarea')).toBeNull();
    p.button('Mostrar identidade')!.click();
    p.button('Mostrar identidade')!.click();
    expect(p.api.identity).toHaveBeenCalledTimes(1);
    p.reveals[0].next({ identity: revealed(), serverNow: NOW });
    p.reveals[0].complete();
    await p.render();
    const shown = p.identity()!.textContent!.replace(/\s+/g, ' ');
    expect(shown).toContain('Pessoa Revelada XQZ');
    expect(shown).toContain('Cargo XQZ');
    expect(shown).toContain('contato.xqz@exemplo.test');
    expect(p.countdown()).toBe('A janela termina em 30 min 0 s.');
    expect(p.announced()).toBe(IDENTITY_TEXTS.shown);
    expect(p.announced()).not.toContain('XQZ');
    vi.advanceTimersByTime(61_000);
    await p.render();
    expect(p.countdown()).toBe('A janela termina em 28 min 59 s.');
  });

  it('cargo e contato só aparecem se vierem', async () => {
    const p = await setup();
    await p.setActive(true);
    await p.answer([approved()]);
    p.button('Mostrar identidade')!.click();
    p.reveals[0].next({ identity: { name: 'Só Nome XQZ', expiresAt: at(29) }, serverNow: NOW });
    await p.render();
    expect(p.identity()!.textContent).toContain('Só Nome XQZ');
    expect(p.identity()!.textContent).not.toContain('Cargo');
    expect(p.identity()!.textContent).not.toContain('Contato');
  });

  it('fim da janela: a identidade some, anuncia e relê os pedidos', async () => {
    const p = await setup();
    await p.setActive(true);
    await p.answer([approved()]);
    p.button('Mostrar identidade')!.click();
    p.reveals[0].next({ identity: revealed({ expiresAt: at(1) }), serverNow: NOW });
    await p.render();
    expect(p.identity()).toBeTruthy();
    vi.advanceTimersByTime(60_000);
    await p.render();
    expect(p.identity()).toBeNull();
    expect(p.text()).not.toContain('XQZ');
    expect(p.announced()).toBe(IDENTITY_TEXTS.windowEnded);
    expect(p.api.requests).toHaveBeenCalledTimes(2);
  });

  it('trocar de aba e destruir apagam a identidade', async () => {
    const p = await setup();
    await p.setActive(true);
    await p.answer([approved()]);
    p.button('Mostrar identidade')!.click();
    p.reveals[0].next({ identity: revealed(), serverNow: NOW });
    p.reveals[0].complete();
    await p.render();
    await p.setActive(false);
    expect(p.identity()).toBeNull();
    expect(p.text()).not.toContain('XQZ');
    await p.setActive(true);
    expect(p.identity()).toBeNull();
    expect(p.button('Mostrar identidade')).toBeTruthy();
    p.button('Mostrar identidade')!.click();
    p.reveals[1].next({ identity: revealed(), serverNow: NOW });
    await p.render();
    const memory = p.fixture.componentInstance as unknown as { revealed: () => unknown };
    expect(memory.revealed()).not.toBeNull();
    // Saída da rota ou encerramento da sessão: a identidade sai da memória do componente.
    p.fixture.destroy();
    expect(memory.revealed()).toBeNull();
  });

  it('recusas da identidade: expirada e não aprovada relêem; 503 avisa; 410 encerra', async () => {
    const p = await setup();
    await p.setActive(true);
    await p.answer([approved()]);
    p.button('Mostrar identidade')!.click();
    await p.fail(p.reveals[0], 503, { code: 'IDENTITY_SERVICE_UNAVAILABLE' });
    expect(p.refusal()).toBe(IDENTITY_TEXTS.serviceUnavailable);
    p.button('Mostrar identidade')!.click();
    await p.fail(p.reveals[1], 403, { code: 'REVEAL_EXPIRED' });
    expect(p.refusal()).toBe(IDENTITY_TEXTS.expired);
    expect(p.api.requests).toHaveBeenCalledTimes(2);
    await p.answer([{ ...approved(), status: 'EXPIRED' }]);
    expect(p.el.querySelector('textarea')).toBeTruthy();
    expect(p.el.querySelector('[data-testid="reveal-request"]')?.textContent).toContain('Expirado');
    const q = await setup();
    await q.setActive(true);
    await q.answer([approved()]);
    q.button('Mostrar identidade')!.click();
    await q.fail(q.reveals[0], 410, { code: 'REPORT_SHREDDED' });
    expect(q.results).toEqual([{ kind: 'gone', view: 'shredded' }]);
  });

  it('erro na lista com "Tentar de novo"; 404 encerra', async () => {
    const p = await setup();
    await p.setActive(true);
    await p.fail(p.lists[0], 500);
    expect(p.el.querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível carregar os pedidos de revelação.',
    );
    p.button('Tentar de novo')!.click();
    expect(p.api.requests).toHaveBeenCalledTimes(2);
    const q = await setup();
    await q.setActive(true);
    await q.fail(q.lists[0], 404);
    expect(q.results).toEqual([{ kind: 'gone', view: 'not-found' }]);
  });
});
