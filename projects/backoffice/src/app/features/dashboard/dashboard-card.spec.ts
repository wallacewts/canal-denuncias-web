import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { cardsFor, type DashboardCardDef, type DashboardCardState } from './dashboard-cards';
import { DashboardCard } from './dashboard-card';

const [assigned, triage] = cardsFor((a) => a === 'reports.treat' || a === 'reports.triage');

@Component({
  imports: [DashboardCard],
  template: `<app-dashboard-card
    [def]="def()"
    [state]="state()"
    (retry)="retries = retries + 1"
  />`,
})
class Host {
  readonly def = signal<DashboardCardDef>(assigned);
  readonly state = signal<DashboardCardState>({ status: 'loading' });
  retries = 0;
}

function setup(def: DashboardCardDef, state: DashboardCardState) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.def.set(def);
  fixture.componentInstance.state.set(state);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const link = (name: string) =>
    [...el.querySelectorAll('a')].find((a) => a.textContent?.trim() === name) ?? null;
  return { fixture, el, link };
}

describe('DashboardCard', () => {
  it('carregando: título e carregamento anunciado', () => {
    const { el } = setup(assigned, { status: 'loading' });
    expect(el.querySelector('h2')?.textContent).toContain('Atribuídas a você');
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Carregando');
    expect(el.querySelector('[data-testid="count"]')).toBeNull();
  });

  it('pronto: número, frase, link com os filtros da caixa e as vencidas com o link próprio', () => {
    const { el, link } = setup(assigned, {
      status: 'ready',
      total: { count: 7, more: false },
      overdue: { count: 2, more: false },
    });
    expect(el.querySelector('[data-testid="count"]')?.textContent?.trim()).toBe('7');
    expect(el.querySelector('[data-testid="overdue"]')?.textContent).toContain('2 vencidas');
    expect(link('Ver atribuídas a você')?.getAttribute('href')).toBe('/denuncias?assignedTo=me');
    expect(link('Ver vencidas atribuídas a você')?.getAttribute('href')).toBe(
      '/denuncias?assignedTo=me&overdue=true',
    );
  });

  it('"100 ou mais" e singular das vencidas', () => {
    const { el } = setup(assigned, {
      status: 'ready',
      total: { count: 100, more: true },
      overdue: { count: 1, more: false },
    });
    expect(el.querySelector('[data-testid="count"]')?.textContent?.trim()).toBe('100 ou mais');
    expect(el.querySelector('[data-testid="overdue"]')?.textContent).toContain('1 vencida');
  });

  it('zero: "Nada pendente aqui." e o link continua', () => {
    const { el, link } = setup(triage, {
      status: 'ready',
      total: { count: 0, more: false },
      overdue: null,
    });
    expect(el.querySelector('[data-testid="count"]')?.textContent?.trim()).toBe('0');
    expect(el.textContent).toContain('Nada pendente aqui.');
    expect(el.querySelector('[data-testid="overdue"]')).toBeNull();
    expect(link('Ver aguardando triagem')?.getAttribute('href')).toBe('/denuncias?status=RECEIVED');
  });

  it('falha: frase local e "Tentar de novo" emite retry', () => {
    const { el, fixture } = setup(triage, { status: 'error' });
    expect(el.textContent).toContain('Não foi possível carregar este número.');
    const button = [...el.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Tentar de novo'),
    )!;
    button.click();
    expect(fixture.componentInstance.retries).toBe(1);
  });
});
