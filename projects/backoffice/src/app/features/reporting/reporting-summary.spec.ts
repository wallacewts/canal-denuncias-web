import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ReportingSummaryView } from './reporting-summary';
import { summaryOf } from './reporting.testing';
import type { ReportingSummary } from './reporting.types';

@Component({
  imports: [ReportingSummaryView],
  template: `<app-reporting-summary [summary]="summary()" />`,
})
class Host {
  readonly summary = signal<ReportingSummary>(summaryOf());
}

function setup(summary: ReportingSummary = summaryOf()) {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.summary.set(summary);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const rows = (id: string) =>
    [...el.querySelectorAll(`[data-testid="group-${id}"] tbody tr`)].map((tr) => [
      tr.querySelector('th')?.textContent?.trim(),
      tr.querySelector('td')?.textContent?.trim(),
    ]);
  return { el, rows };
}

/** Todos os números inteiros da resposta, para provar que a tela não inventa nenhum (R5). */
function numbersIn(value: unknown): Set<number> {
  const found = new Set<number>();
  const walk = (v: unknown) => {
    if (typeof v === 'number') found.add(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(value);
  return found;
}

describe('ReportingSummaryView (US2)', () => {
  it('título com o período da API e destaques: total, vencidas, medianas com a amostra', () => {
    const { el } = setup();
    expect(el.querySelector('h2')?.textContent).toContain('Indicadores de 31/10/2026 a 29/11/2026');
    expect(el.querySelector('[data-testid="total"]')?.textContent?.trim()).toBe('42');
    expect(el.querySelector('[data-testid="overdue"]')?.textContent?.trim()).toBe('Menos de 3');
    const triage = el.querySelector('[data-testid="time-to-triage"]')?.textContent ?? '';
    expect(triage).toContain('2 horas e 30 minutos');
    expect(triage).toContain('em 40 denúncias');
    const close = el.querySelector('[data-testid="time-to-close"]')?.textContent ?? '';
    expect(close).toContain('Sem dados suficientes no período');
    expect(close).toContain('em menos de 3 denúncias');
  });

  it('quatro tabelas com legenda, rótulos em português, ordem da API e "Menos de 3"', () => {
    const { el, rows } = setup();
    expect([...el.querySelectorAll('caption')].map((c) => c.textContent?.trim())).toEqual([
      'Por status',
      'Por categoria',
      'Por tipo de denunciante',
      'Por desfecho',
    ]);
    expect(rows('status')[0]).toEqual(['Recebida', '5']);
    expect(rows('status')[1][1]).toBe('Menos de 3');
    expect(rows('status')[3][1]).toBe('0');
    expect(rows('category')).toEqual([
      ['Vazamento de dados', '31'],
      ['Categoria antiga (desativada)', 'Menos de 3'],
    ]);
    expect(rows('reporter-type').map((r) => r[1])).toEqual(['20', '17', 'Menos de 3']);
    expect(rows('outcome').map((r) => r[1])).toEqual(['8', 'Menos de 3', '0']);
    expect(el.querySelectorAll('th[scope="col"]').length).toBe(8);
  });

  it('nenhum número na tela que não esteja na resposta (nem total, diferença ou percentual)', () => {
    const summary = summaryOf();
    const { el } = setup(summary);
    const allowed = numbersIn(summary);
    // Números permitidos além da resposta: datas do título e os componentes da duração ("2 horas e 30 minutos").
    for (const n of [2026, 10, 11, 29, 31, 2, 30, 3]) allowed.add(n);
    const shown = (el.textContent ?? '').match(/\d+/g)?.map(Number) ?? [];
    expect(shown.filter((n) => !allowed.has(n))).toEqual([]);
    expect(el.textContent).not.toContain('%');
  });
});
