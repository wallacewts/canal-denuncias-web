import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MonthlyChart } from './monthly-chart';
import { monthlyOf } from './reporting.testing';
import type { MonthlyItem } from './reporting.types';

@Component({
  imports: [MonthlyChart],
  template: `<app-monthly-chart [items]="items()" />`,
})
class Host {
  readonly items = signal<readonly MonthlyItem[]>(monthlyOf().items);
}

function setup(items: readonly MonthlyItem[] = monthlyOf().items) {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.items.set(items);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const group = (month: string) => el.querySelector<SVGGElement>(`svg g[data-month="${month}"]`)!;
  const bar = (month: string, series: string) =>
    group(month).querySelector<SVGRectElement>(`rect.${series}`);
  const value = (month: string, series: string) =>
    group(month).querySelector(`text[data-series="${series}"]`)?.textContent?.trim();
  const cell = (month: string, series: string) =>
    el
      .querySelector(
        `[data-testid="monthly-table"] tr[data-month="${month}"] td[data-series="${series}"]`,
      )
      ?.textContent?.trim();
  return { el, group, bar, value, cell };
}

describe('MonthlyChart (US3, R6)', () => {
  it('svg acessível com título e descrição, e a legenda em texto', () => {
    const { el } = setup();
    const svg = el.querySelector('svg')!;
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-labelledby')).toBe('monthly-chart-title monthly-chart-desc');
    expect(svg.querySelector('title')?.textContent).toBe('Recebidas e encerradas por mês');
    expect(svg.querySelector('desc')?.textContent).toBe(
      'De set/2026 a nov/2026. Os números estão na tabela a seguir.',
    );
    expect(el.querySelector('.legend')?.textContent).toContain('Recebidas');
    expect(el.querySelector('.legend')?.textContent).toContain('Encerradas');
  });

  it('duas barras por mês, altura proporcional ao maior valor numérico', () => {
    const { bar } = setup();
    const big = Number(bar('2026-11', 'received')!.getAttribute('height'));
    const small = Number(bar('2026-11', 'closed')!.getAttribute('height'));
    const seven = Number(bar('2026-10', 'received')!.getAttribute('height'));
    expect(big).toBeCloseTo(160);
    expect(small).toBeCloseTo((4 / 14) * 160);
    expect(seven).toBeCloseTo(80);
    expect(Number(bar('2026-09', 'received')!.getAttribute('height'))).toBe(0);
  });

  it('mês suprimido sem barra inventada: "<3" no gráfico e "Menos de 3" na tabela', () => {
    const { bar, value, cell } = setup();
    expect(bar('2026-10', 'closed')).toBeNull();
    expect(value('2026-10', 'closed')).toBe('<3');
    expect(cell('2026-10', 'closed')).toBe('Menos de 3');
  });

  it('gráfico e tabela com os mesmos números, mês a mês', () => {
    const items = monthlyOf().items;
    const { value, cell, el } = setup(items);
    for (const item of items)
      for (const series of ['received', 'closed'] as const) {
        const raw = item[series];
        expect(value(item.month, series)).toBe(raw === '<3' ? '<3' : String(raw));
        expect(cell(item.month, series)).toBe(raw === '<3' ? 'Menos de 3' : String(raw));
      }
    expect(el.querySelector('caption')?.textContent?.trim()).toBe(
      'Recebidas e encerradas por mês (números)',
    );
    expect([...el.querySelectorAll('tbody th')].map((t) => t.textContent?.trim())).toEqual([
      'setembro de 2026',
      'outubro de 2026',
      'novembro de 2026',
    ]);
  });

  it('nenhum atributo style (CSP estrita)', () => {
    const { el } = setup();
    expect(el.querySelectorAll('[style]').length).toBe(0);
  });
});
