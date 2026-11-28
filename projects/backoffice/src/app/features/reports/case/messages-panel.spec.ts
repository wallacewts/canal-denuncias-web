import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { CaseApi } from '../case.api';
import { message } from '../case.testing';
import type { MessagesPage, StaffMessage } from '../case.types';
import type { CaseResult } from './case-result';
import { MessagesPanel } from './messages-panel';

const ID = '0193a7b0-0000-7000-8000-000000000001';

async function setup({ canWrite = true, closed = false } = {}) {
  const pages: { after: string | null; s: Subject<MessagesPage> }[] = [];
  const sends: Subject<StaffMessage>[] = [];
  const api = {
    messages: vi.fn((_: string, after: string | null) => {
      const s = new Subject<MessagesPage>();
      pages.push({ after, s });
      return s;
    }),
    sendMessage: vi.fn(() => {
      const s = new Subject<StaffMessage>();
      sends.push(s);
      return s;
    }),
  };
  TestBed.configureTestingModule({ providers: [{ provide: CaseApi, useValue: api }] });
  const fixture = TestBed.createComponent(MessagesPanel);
  fixture.componentRef.setInput('reportId', ID);
  fixture.componentRef.setInput('canWrite', canWrite);
  fixture.componentRef.setInput('closed', closed);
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
  const activate = async () => {
    fixture.componentRef.setInput('active', true);
    await render();
  };
  const answer = async (page: MessagesPage) => {
    pages.at(-1)!.s.next(page);
    pages.at(-1)!.s.complete();
    await render();
  };
  const items = () =>
    [...el.querySelectorAll('[data-testid="message-item"]')].map((i) =>
      i.textContent?.replace(/\s+/g, ' ').trim(),
    );
  const button = (label: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
  const type = async (text: string) => {
    const area = el.querySelector('textarea')!;
    area.value = text;
    area.dispatchEvent(new Event('input'));
    area.dispatchEvent(new Event('blur'));
    await render();
  };
  const announced = () => el.querySelector('[data-testid="messages-announcer"]')?.textContent;
  return {
    el,
    fixture,
    api,
    pages,
    sends,
    results,
    render,
    activate,
    answer,
    items,
    button,
    type,
    announced,
  };
}

describe('MessagesPanel (feature 012, US1)', () => {
  it('só busca ao abrir a aba; autor, data e hora, leitura só nas da equipe, texto como texto', async () => {
    const p = await setup();
    expect(p.api.messages).not.toHaveBeenCalled();
    await p.activate();
    expect(p.api.messages).toHaveBeenCalledWith(ID, null);
    await p.answer({
      items: [
        message(1, { body: 'Texto com <b>marcação</b>', read: true }),
        message(2, { read: true }),
        message(4),
      ],
      nextCursor: null,
    });
    const [reporter, read, unread] = p.items();
    expect(reporter).toContain('Denunciante');
    expect(reporter).toMatch(/21\/11\/2026 \d\d:\d\d:\d\d/);
    expect(reporter).not.toContain('Lida');
    expect(reporter).toContain('Texto com <b>marcação</b>');
    expect(read).toContain('Gestora Lima');
    expect(read).toContain('Lida pelo denunciante');
    expect(unread).toContain('Ainda não lida pelo denunciante');
    expect(p.el.querySelector('ol b')).toBeNull();
  });

  it('vazia; erro com "Tentar de novo"', async () => {
    const p = await setup();
    await p.activate();
    p.pages[0].s.error(new HttpErrorResponse({ status: 500 }));
    await p.render();
    expect(p.el.textContent).toContain('Não foi possível carregar as mensagens.');
    p.button('Tentar de novo')!.click();
    await p.answer({ items: [], nextCursor: null });
    expect(p.el.textContent).toContain('Nenhuma mensagem ainda.');
  });

  it('"Atualizar" busca de novo do início e anuncia as novas; clique duplo faz um pedido', async () => {
    const p = await setup();
    await p.activate();
    await p.answer({ items: [message(1)], nextCursor: null });
    p.button('Atualizar')!.click();
    p.button('Atualizar')!.click();
    expect(p.api.messages).toHaveBeenCalledTimes(2);
    expect(p.pages[1].after).toBeNull();
    await p.answer({ items: [message(1), message(3), message(5)], nextCursor: null });
    expect(p.items().length).toBe(3);
    expect(p.announced()).toBe('2 mensagens novas.');
    p.button('Atualizar')!.click();
    await p.answer({ items: [message(1), message(3), message(5)], nextCursor: null });
    expect(p.announced()).toBe('Nenhuma mensagem nova.');
  });

  it('"Carregar mais" segue o cursor; cursor recusado recomeça do início', async () => {
    const p = await setup();
    await p.activate();
    await p.answer({ items: [message(1)], nextCursor: 'C1' });
    p.button('Carregar mais')!.click();
    expect(p.pages[1].after).toBe('C1');
    await p.answer({ items: [message(2)], nextCursor: 'C2' });
    expect(p.items().length).toBe(2);
    expect(p.announced()).toBe('1 mensagem carregada.');
    p.button('Carregar mais')!.click();
    p.pages[2].s.error(new HttpErrorResponse({ status: 400 }));
    await p.render();
    expect(p.pages[3].after).toBeNull();
    expect(p.announced()).toBe('A conversa recomeçou do início.');
  });

  it('campo só com reports.treat e não encerrada; aviso de anonimato e contador', async () => {
    const dpo = await setup({ canWrite: false });
    await dpo.activate();
    expect(dpo.el.querySelector('textarea')).toBeNull();
    expect(dpo.el.textContent).not.toContain('Esta denúncia foi encerrada');
    TestBed.resetTestingModule();
    const closed = await setup({ closed: true });
    expect(closed.el.querySelector('textarea')).toBeNull();
    expect(closed.el.textContent).toContain(
      'Esta denúncia foi encerrada. A conversa fica disponível para leitura.',
    );
    TestBed.resetTestingModule();
    const p = await setup();
    expect(p.el.textContent).toContain(
      'O denunciante vê a mensagem como "Equipe de apuração", sem o seu nome.',
    );
    await p.type('Olá');
    expect(p.el.textContent).toContain('3 de 5.000 caracteres');
  });

  it('vazio, só espaços e acima de 5.000: erro e nada enviado', async () => {
    const p = await setup();
    p.button('Enviar mensagem')!.click();
    await p.render();
    expect(p.el.textContent).toContain('Escreva a mensagem.');
    await p.type('   ');
    p.button('Enviar mensagem')!.click();
    await p.type('x'.repeat(5_001));
    p.button('Enviar mensagem')!.click();
    await p.render();
    expect(p.el.textContent).toContain('Use no máximo 5.000 caracteres.');
    expect(p.api.sendMessage).not.toHaveBeenCalled();
  });

  it('201: acrescenta ao fim, limpa o campo e pede a releitura do estado do caso; envio único', async () => {
    const p = await setup();
    await p.activate();
    await p.answer({ items: [message(1)], nextCursor: null });
    await p.type('  Pergunta da equipe  ');
    p.button('Enviar mensagem')!.click();
    p.button('Enviar mensagem')!.click();
    expect(p.api.sendMessage).toHaveBeenCalledTimes(1);
    expect(p.api.sendMessage).toHaveBeenCalledWith(ID, 'Pergunta da equipe');
    p.sends[0].next(message(2, { body: 'Pergunta da equipe' }));
    p.sends[0].complete();
    await p.render();
    expect(p.items().at(-1)).toContain('Pergunta da equipe');
    expect(p.el.querySelector('textarea')!.value).toBe('');
    expect(p.results).toEqual([{ kind: 'refresh', message: 'Mensagem enviada.' }]);
  });

  it('recusas: 400 no formulário; 409 encerrada mantém o texto e desliga o envio; 503 mantém; 404 vira gone', async () => {
    const p = await setup();
    await p.type('Texto mantido');
    p.button('Enviar mensagem')!.click();
    p.sends[0].error(new HttpErrorResponse({ status: 400 }));
    await p.render();
    expect(p.el.querySelector('[role="alert"]')?.textContent).toContain(
      'A mensagem não foi aceita.',
    );
    p.button('Enviar mensagem')!.click();
    p.sends[1].error(new HttpErrorResponse({ status: 503 }));
    await p.render();
    expect(p.el.querySelector('textarea')!.value).toBe('Texto mantido');
    expect(p.results).toEqual([]);

    p.button('Enviar mensagem')!.click();
    p.sends[2].error(
      new HttpErrorResponse({ status: 409, error: { code: 'REPORT_CLOSED', statusCode: 409 } }),
    );
    await p.render();
    expect(p.results).toEqual([{ kind: 'refresh', message: '' }]);
    p.fixture.componentRef.setInput('closed', true);
    await p.render();
    expect(p.el.querySelector('textarea')!.value).toBe('Texto mantido');
    expect(p.el.querySelector('[role="alert"]')?.textContent).toContain(
      'A denúncia foi encerrada e a mensagem não foi enviada.',
    );
    expect(p.button('Enviar mensagem')!.disabled).toBe(true);

    TestBed.resetTestingModule();
    const gone = await setup();
    await gone.type('Texto');
    gone.button('Enviar mensagem')!.click();
    gone.sends[0].error(new HttpErrorResponse({ status: 404 }));
    await gone.render();
    expect(gone.results).toEqual([{ kind: 'gone', view: 'not-found' }]);
  });
});
