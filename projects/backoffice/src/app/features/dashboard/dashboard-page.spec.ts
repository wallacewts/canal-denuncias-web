import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { StaffSession } from '../auth/staff-session';
import { summary } from '../reports/reports.testing';
import type { ReportFilters, ReportPage } from '../reports/reports.types';
import { DashboardApi } from './dashboard.api';
import { DashboardPage } from './dashboard-page';

interface Call {
  filters: ReportFilters;
  response: Subject<ReportPage>;
}

async function setup(abilities: string[]) {
  const calls: Call[] = [];
  const api = {
    page: vi.fn((filters: ReportFilters) => {
      const response = new Subject<ReportPage>();
      calls.push({ filters, response });
      return response;
    }),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: DashboardApi, useValue: api },
      {
        provide: StaffSession,
        useValue: { can: (a: string) => abilities.includes(a), user: signal(null) },
      },
    ],
  });
  const fixture = TestBed.createComponent(DashboardPage);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const card = (kind: string) => el.querySelector<HTMLElement>(`[data-card="${kind}"]`);
  const call = (pred: (f: ReportFilters) => boolean) =>
    calls.filter((c) => pred(c.filters)).at(-1)!;
  const answer = async (pred: (f: ReportFilters) => boolean, page: ReportPage) => {
    const c = call(pred);
    c.response.next(page);
    c.response.complete();
    await render();
  };
  const fail = async (pred: (f: ReportFilters) => boolean) => {
    call(pred).response.error(new HttpErrorResponse({ status: 503 }));
    await render();
  };
  return { el, api, calls, card, answer, fail, render };
}

const mine = (f: ReportFilters) => f.mine;
const received = (f: ReportFilters) => f.status === 'RECEIVED';
const overdue = (f: ReportFilters) => f.overdue && !f.mine;
const page = (n: number, overdueN = 0): ReportPage => ({
  items: Array.from({ length: n }, (_, i) => summary(i + 1, { overdue: i < overdueN })),
  nextCursor: null,
});

describe('DashboardPage (US1)', () => {
  it('Gestora: três cartões, uma consulta por cartão ao mesmo tempo, e o atalho dos relatórios', async () => {
    const { el, api, card, answer } = await setup([
      'reports.list',
      'reports.treat',
      'reports.triage',
      'dashboard.read',
    ]);
    expect(api.page).toHaveBeenCalledTimes(3);
    expect(el.querySelector('h1')?.textContent).toContain('Painel');
    await answer(mine, page(4, 1));
    await answer(received, page(2));
    await answer(overdue, page(5, 5));
    expect(card('assigned')?.querySelector('[data-testid="count"]')?.textContent?.trim()).toBe('4');
    expect(card('assigned')?.querySelector('[data-testid="overdue"]')?.textContent).toContain(
      '1 vencida',
    );
    expect(
      card('awaitingTriage')?.querySelector('[data-testid="count"]')?.textContent?.trim(),
    ).toBe('2');
    expect(card('overdue')?.querySelector('[data-testid="count"]')?.textContent?.trim()).toBe('5');
    const reportsLink = [...el.querySelectorAll('a')].find(
      (a) => a.textContent?.trim() === 'Ver relatórios',
    );
    expect(reportsLink?.getAttribute('href')).toBe('/relatorios');
    // Só contagens: nada dos itens da caixa vai para a tela.
    expect(el.textContent).not.toContain('DV-');
    expect(el.textContent).not.toContain('Ana Analista');
  });

  it('a falha de um cartão não afeta os outros, e "Tentar de novo" refaz só ele', async () => {
    const { el, api, card, answer, fail, render } = await setup([
      'reports.treat',
      'reports.triage',
    ]);
    await fail(received);
    await answer(mine, page(1));
    await answer(overdue, page(0));
    expect(card('awaitingTriage')?.textContent).toContain('Não foi possível carregar este número.');
    expect(card('assigned')?.querySelector('[data-testid="count"]')?.textContent?.trim()).toBe('1');
    expect(card('overdue')?.querySelector('[data-testid="count"]')?.textContent?.trim()).toBe('0');
    const retry = [...card('awaitingTriage')!.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Tentar de novo'),
    )!;
    retry.click();
    await render();
    expect(api.page).toHaveBeenCalledTimes(4);
    expect(card('awaitingTriage')?.querySelector('[role="status"]')).not.toBeNull();
    await answer(received, page(3));
    expect(
      card('awaitingTriage')?.querySelector('[data-testid="count"]')?.textContent?.trim(),
    ).toBe('3');
    expect(el.querySelectorAll('[data-card]').length).toBe(3);
  });

  it('Analista: só "Atribuídas a você", sem atalho de relatórios', async () => {
    const { el, api, card } = await setup(['reports.list', 'reports.read', 'reports.treat']);
    expect(api.page).toHaveBeenCalledTimes(1);
    expect(card('assigned')).not.toBeNull();
    expect(el.textContent).not.toContain('Ver relatórios');
  });

  it('DPO: só o atalho dos relatórios, sem chamar a caixa', async () => {
    const { el, api } = await setup(['reports.list', 'reports.read', 'dashboard.read']);
    expect(api.page).not.toHaveBeenCalled();
    expect(el.querySelectorAll('[data-card]').length).toBe(0);
    expect(el.textContent).toContain('Ver relatórios');
    expect(el.textContent).not.toContain('Nada para mostrar no painel');
  });

  it('sem permissões de painel: orientação para usar o menu e nenhuma requisição', async () => {
    const { el, api } = await setup(['users.manage']);
    expect(api.page).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Nada para mostrar no painel');
    expect(el.textContent).toContain('Use o menu para abrir as telas do seu perfil.');
  });
});
