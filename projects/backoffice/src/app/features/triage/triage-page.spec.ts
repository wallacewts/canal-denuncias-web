import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { CaseApi } from '../reports/case.api';
import { caseState } from '../reports/case.testing';
import type { ReportCaseState } from '../reports/case.types';
import { ReportsApi } from '../reports/reports.api';
import { summary } from '../reports/reports.testing';
import type { ReportFilters, ReportPage } from '../reports/reports.types';
import { TriagePage } from './triage-page';

interface ListCall {
  filters: ReportFilters;
  after: string | null;
  response: Subject<ReportPage>;
}

async function setup() {
  const lists: ListCall[] = [];
  const transitions: Subject<ReportCaseState>[] = [];
  const reports = {
    list: vi.fn((filters: ReportFilters, after: string | null = null) => {
      const response = new Subject<ReportPage>();
      lists.push({ filters, after, response });
      return response;
    }),
  };
  const cases = {
    transition: vi.fn(() => {
      const s = new Subject<ReportCaseState>();
      transitions.push(s);
      return s;
    }),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ReportsApi, useValue: reports },
      { provide: CaseApi, useValue: cases },
    ],
  });
  const fixture = TestBed.createComponent(TriagePage);
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const pending = (status: string, after: string | null = null) =>
    lists.filter((l) => l.filters.status === status && l.after === after).at(-1)!;
  const answer = async (status: string, page: ReportPage, after: string | null = null) => {
    const call = pending(status, after);
    call.response.next(page);
    call.response.complete();
    await render();
  };
  const section = (testid: string) => el.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!;
  const startButtons = () =>
    [...section('triage-received').querySelectorAll('button')].filter((b) =>
      b.textContent?.includes('Iniciar triagem'),
    );
  return { el, reports, cases, lists, transitions, render, answer, section, startButtons };
}

const received = (n: number) => summary(n, { status: 'RECEIVED' });
const inTriage = (n: number) => summary(n, { status: 'IN_TRIAGE' });

describe('TriagePage (US2, R13)', () => {
  it('duas listas, recebidas e em triagem, na ordem da API, com "Carregar mais" independente', async () => {
    const { el, reports, answer, section, render } = await setup();
    expect(reports.list).toHaveBeenCalledTimes(2);
    expect(reports.list.mock.calls.map((c) => (c[0] as ReportFilters).status).sort()).toEqual([
      'IN_TRIAGE',
      'RECEIVED',
    ]);
    await answer('RECEIVED', { items: [received(3), received(1)], nextCursor: 'SIMULADA.c' });
    await answer('IN_TRIAGE', { items: [inTriage(2)], nextCursor: null });
    expect(el.querySelector('h1')?.textContent).toContain('Triagem e atribuição');
    const protocols = (testid: string) =>
      [...section(testid).querySelectorAll('[data-testid="report-row"] a')].map((a) =>
        a.textContent?.trim(),
      );
    expect(protocols('triage-received')).toEqual(['DV-AB12C-00003', 'DV-AB12C-00001']);
    expect(protocols('triage-in-triage')).toEqual(['DV-AB12C-00002']);
    expect(section('triage-in-triage').textContent).not.toContain('Iniciar triagem');

    const more = [...section('triage-received').querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Carregar mais',
    )!;
    more.click();
    more.click();
    await render();
    expect(reports.list).toHaveBeenCalledTimes(3);
    await answer('RECEIVED', { items: [received(5)], nextCursor: null }, 'SIMULADA.c');
    expect(protocols('triage-received')).toEqual([
      'DV-AB12C-00003',
      'DV-AB12C-00001',
      'DV-AB12C-00005',
    ]);
    expect(el.querySelector('[data-testid="announcer"]')?.textContent).toBe(
      '1 denúncia carregada.',
    );
  });

  it('"Iniciar triagem": envia to e from, tira a linha, recarrega "Em triagem", anuncia e move o foco', async () => {
    const { el, cases, reports, transitions, answer, render, startButtons } = await setup();
    await answer('RECEIVED', { items: [received(1), received(3)], nextCursor: null });
    await answer('IN_TRIAGE', { items: [], nextCursor: null });
    const [first] = startButtons();
    expect(first.getAttribute('aria-label')).toBe('Iniciar triagem da denúncia DV-AB12C-00001');
    first.click();
    first.click();
    await render();
    expect(cases.transition).toHaveBeenCalledTimes(1);
    expect(cases.transition).toHaveBeenCalledWith(received(1).id, {
      to: 'IN_TRIAGE',
      from: 'RECEIVED',
    });
    transitions[0].next(caseState({ id: received(1).id, status: 'IN_TRIAGE' }));
    transitions[0].complete();
    await render();
    expect(startButtons().length).toBe(1);
    expect(reports.list).toHaveBeenCalledTimes(3);
    await answer('IN_TRIAGE', { items: [inTriage(1)], nextCursor: null });
    expect(el.querySelector('[data-testid="announcer"]')?.textContent).toBe('Triagem iniciada.');
    expect(document.activeElement).toBe(startButtons()[0]);
  });

  it.each([
    [409, 'REPORT_CHANGED'],
    [404, undefined],
  ])('%i: explica que mudou e recarrega as duas listas', async (status, code) => {
    const { el, reports, transitions, answer, render, startButtons } = await setup();
    await answer('RECEIVED', { items: [received(1)], nextCursor: null });
    await answer('IN_TRIAGE', { items: [], nextCursor: null });
    startButtons()[0].click();
    transitions[0].error(new HttpErrorResponse({ status, error: { statusCode: status, code } }));
    await render();
    expect(reports.list).toHaveBeenCalledTimes(4);
    expect(el.querySelector('[data-testid="announcer"]')?.textContent).toBe(
      'Essa denúncia mudou enquanto você trabalhava. A lista foi atualizada.',
    );
  });

  it('listas vazias e erro com "Tentar de novo"', async () => {
    const { el, reports, lists, answer, render, section } = await setup();
    await answer('RECEIVED', { items: [], nextCursor: null });
    lists
      .find((l) => l.filters.status === 'IN_TRIAGE')!
      .response.error(new HttpErrorResponse({ status: 500 }));
    await render();
    expect(section('triage-received').textContent).toContain('Nenhuma denúncia recebida.');
    expect(section('triage-in-triage').textContent).toContain('Não foi possível carregar a lista.');
    [...section('triage-in-triage').querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Tentar de novo'))!
      .click();
    await render();
    expect(reports.list).toHaveBeenCalledTimes(3);
    void el;
  });
});
