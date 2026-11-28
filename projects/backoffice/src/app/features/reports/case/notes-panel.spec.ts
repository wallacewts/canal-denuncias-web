import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { CaseApi } from '../case.api';
import { note } from '../case.testing';
import type { InternalNote, NotesPage } from '../case.types';
import type { CaseResult } from './case-result';
import { NotesPanel } from './notes-panel';

const ID = '0193a7b0-0000-7000-8000-000000000001';

async function setup(canWrite = true) {
  const pages: { after: string | null; s: Subject<NotesPage> }[] = [];
  const adds: Subject<InternalNote>[] = [];
  const api = {
    notes: vi.fn((_: string, after: string | null) => {
      const s = new Subject<NotesPage>();
      pages.push({ after, s });
      return s;
    }),
    addNote: vi.fn(() => {
      const s = new Subject<InternalNote>();
      adds.push(s);
      return s;
    }),
  };
  TestBed.configureTestingModule({ providers: [{ provide: CaseApi, useValue: api }] });
  const fixture = TestBed.createComponent(NotesPanel);
  fixture.componentRef.setInput('reportId', ID);
  fixture.componentRef.setInput('canWrite', canWrite);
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
  const answer = async (page: NotesPage) => {
    pages.at(-1)!.s.next(page);
    pages.at(-1)!.s.complete();
    await render();
  };
  const items = () =>
    [...el.querySelectorAll('[data-testid="note-item"]')].map((i) =>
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
  return { el, api, pages, adds, results, render, activate, answer, items, button, type };
}

describe('NotesPanel (US6, R11)', () => {
  it('aviso fixo; só busca ao abrir a aba; lista com autor, data e hora', async () => {
    const p = await setup();
    expect(p.el.textContent).toContain('Notas internas não são vistas pelo denunciante.');
    expect(p.api.notes).not.toHaveBeenCalled();
    await p.activate();
    expect(p.api.notes).toHaveBeenCalledWith(ID, null);
    await p.answer({
      items: [note(1), note(2, { body: 'Texto com <b>marcação</b>' })],
      nextCursor: null,
    });
    expect(p.items()[0]).toContain('Gestora Lima');
    expect(p.items()[0]).toMatch(/21\/11\/2026 \d\d:\d\d:\d\d/);
    expect(p.items()[1]).toContain('Texto com <b>marcação</b>');
    expect(p.el.querySelector('[data-testid="note-item"] b')).toBeNull();
  });

  it('vazia; "Carregar mais" sem repetir nem buscar duas vezes, com anúncio; cursor recusado recomeça', async () => {
    const p = await setup();
    await p.activate();
    await p.answer({ items: [note(1)], nextCursor: 'SIMULADA.1' });
    p.button('Carregar mais')!.click();
    p.button('Carregar mais')!.click();
    await p.render();
    expect(p.api.notes).toHaveBeenCalledTimes(2);
    expect(p.pages[1].after).toBe('SIMULADA.1');
    await p.answer({ items: [note(2)], nextCursor: 'SIMULADA.2' });
    expect(p.items().length).toBe(2);
    expect(p.el.querySelector('[data-testid="notes-announcer"]')?.textContent).toBe(
      '1 nota carregada.',
    );
    p.button('Carregar mais')!.click();
    p.pages[2].s.error(new HttpErrorResponse({ status: 400, error: { statusCode: 400 } }));
    await p.render();
    expect(p.pages.at(-1)!.after).toBeNull();
    await p.answer({ items: [], nextCursor: null });
    expect(p.el.textContent).toContain('Nenhuma nota registrada.');
  });

  it('campo só com reports.treat', async () => {
    const p = await setup(false);
    await p.activate();
    await p.answer({ items: [], nextCursor: null });
    expect(p.el.querySelector('textarea')).toBeNull();
    expect(p.button('Registrar nota')).toBeUndefined();
  });

  it('vazio, só espaços e acima de 5.000: erro e nada enviado', async () => {
    const p = await setup();
    await p.activate();
    await p.answer({ items: [], nextCursor: null });
    expect(p.el.textContent).toContain('0 de 5.000 caracteres');
    p.button('Registrar nota')!.click();
    await p.render();
    expect(p.el.textContent).toContain('Escreva a nota.');
    await p.type('   ');
    p.button('Registrar nota')!.click();
    await p.type('x'.repeat(5001));
    expect(p.el.textContent).toContain('Use no máximo 5.000 caracteres.');
    p.button('Registrar nota')!.click();
    expect(p.api.addNote).not.toHaveBeenCalled();
  });

  it('201 acrescenta ao fim, limpa o campo e anuncia; envio único; 503 mantém o texto; 410 vira gone', async () => {
    const p = await setup();
    await p.activate();
    await p.answer({ items: [note(1)], nextCursor: null });
    await p.type('  Nova nota  ');
    p.button('Registrar nota')!.click();
    p.button('Registrar nota')!.click();
    expect(p.api.addNote).toHaveBeenCalledTimes(1);
    expect(p.api.addNote).toHaveBeenCalledWith(ID, 'Nova nota');
    p.adds[0].next(note(9, { body: 'Nova nota' }));
    p.adds[0].complete();
    await p.render();
    expect(p.items().at(-1)).toContain('Nova nota');
    expect(p.el.querySelector('textarea')!.value).toBe('');
    expect(p.el.querySelector('[data-testid="notes-announcer"]')?.textContent).toBe(
      'Nota registrada.',
    );

    await p.type('Texto mantido');
    p.button('Registrar nota')!.click();
    p.adds[1].error(new HttpErrorResponse({ status: 503 }));
    await p.render();
    expect(p.el.querySelector('textarea')!.value).toBe('Texto mantido');
    p.button('Registrar nota')!.click();
    p.adds[2].error(
      new HttpErrorResponse({ status: 410, error: { statusCode: 410, code: 'REPORT_SHREDDED' } }),
    );
    expect(p.results).toEqual([{ kind: 'gone', view: 'shredded' }]);
  });

  it('erro ao carregar: "Tentar de novo"', async () => {
    const p = await setup();
    await p.activate();
    p.pages[0].s.error(new HttpErrorResponse({ status: 500 }));
    await p.render();
    expect(p.el.textContent).toContain('Não foi possível carregar as notas.');
    p.button('Tentar de novo')!.click();
    expect(p.api.notes).toHaveBeenCalledTimes(2);
  });
});
