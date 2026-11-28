import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { CaseApi } from '../case.api';
import { historyEvents } from '../case.testing';
import type { HistoryEvent } from '../case.types';
import type { CaseResult } from './case-result';
import { HistoryPanel } from './history-panel';

const ID = '0193a7b0-0000-7000-8000-000000000001';

async function setup() {
  const calls: Subject<readonly HistoryEvent[]>[] = [];
  const api = {
    history: vi.fn(() => {
      const s = new Subject<readonly HistoryEvent[]>();
      calls.push(s);
      return s;
    }),
  };
  TestBed.configureTestingModule({ providers: [{ provide: CaseApi, useValue: api }] });
  const fixture = TestBed.createComponent(HistoryPanel);
  fixture.componentRef.setInput('reportId', ID);
  fixture.componentRef.setInput('active', false);
  fixture.componentRef.setInput('version', 0);
  const results: CaseResult[] = [];
  fixture.componentInstance.result.subscribe((r) => results.push(r));
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const set = async (name: 'active' | 'version', value: boolean | number) => {
    fixture.componentRef.setInput(name, value);
    await render();
  };
  const answer = async (events: readonly HistoryEvent[]) => {
    calls.at(-1)!.next(events);
    calls.at(-1)!.complete();
    await render();
  };
  const items = () =>
    [...el.querySelectorAll('[data-testid="history-item"]')].map((i) =>
      i.textContent?.replace(/\s+/g, ' ').trim(),
    );
  return { el, api, calls, results, render, set, answer, items };
}

describe('HistoryPanel (US7, R12)', () => {
  it('só busca ao abrir; cada evento com texto, autor e data e hora; desfecho e justificativa', async () => {
    const p = await setup();
    expect(p.api.history).not.toHaveBeenCalled();
    await p.set('active', true);
    expect(p.api.history).toHaveBeenCalledWith(ID);
    await p.answer(historyEvents);
    const items = p.items();
    expect(items.length).toBe(8);
    expect(items[0]).toContain('Status: Recebida');
    expect(items[0]).toContain('Denunciante');
    expect(items[0]).toMatch(/20\/11\/2026 \d\d:\d\d:\d\d/);
    expect(items[1]).toContain('Ana Analista passou a ser responsável');
    expect(items[1]).toContain('Gestora Lima');
    expect(items[6]).toContain('Status: Em apuração → Concluída');
    expect(items[6]).toContain('Desfecho: Procedente');
    expect(items[6]).toContain('Justificativa: Fatos confirmados.');
    expect(items[7]).toContain('Sistema');
    expect(p.el.querySelector('ol')).not.toBeNull();
  });

  it('tipo desconhecido com "Evento registrado"; vazia com texto', async () => {
    const p = await setup();
    await p.set('active', true);
    await p.answer([
      {
        type: 'NOVO',
        at: '2026-11-20T12:00:00.000Z',
        actor: { type: 'SYSTEM' },
      } as unknown as HistoryEvent,
    ]);
    expect(p.items()[0]).toContain('Evento registrado');
    await p.set('version', 1);
    await p.answer([]);
    expect(p.el.textContent).toContain('Nenhum evento registrado.');
  });

  it('nova versão: recarrega só com a aba visível; oculta, recarrega ao voltar (L3)', async () => {
    const p = await setup();
    await p.set('active', true);
    await p.answer(historyEvents);
    await p.set('version', 1);
    expect(p.api.history).toHaveBeenCalledTimes(2);
    await p.answer(historyEvents);
    await p.set('active', false);
    await p.set('version', 2);
    expect(p.api.history).toHaveBeenCalledTimes(2);
    await p.set('active', true);
    expect(p.api.history).toHaveBeenCalledTimes(3);
    await p.set('active', false);
    await p.set('active', true);
    expect(p.api.history).toHaveBeenCalledTimes(3);
  });

  it('erro com "Tentar de novo"; 410 vira gone', async () => {
    const p = await setup();
    await p.set('active', true);
    p.calls[0].error(new HttpErrorResponse({ status: 500 }));
    await p.render();
    expect(p.el.textContent).toContain('Não foi possível carregar a linha do tempo.');
    [...p.el.querySelectorAll('button')].find((b) => b.textContent?.includes('Tentar'))!.click();
    expect(p.api.history).toHaveBeenCalledTimes(2);
    p.calls[1].error(
      new HttpErrorResponse({ status: 410, error: { statusCode: 410, code: 'REPORT_SHREDDED' } }),
    );
    expect(p.results).toEqual([{ kind: 'gone', view: 'shredded' }]);
  });
});
