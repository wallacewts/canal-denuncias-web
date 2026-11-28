import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ReportTable } from './report-table';
import { summary } from './reports.testing';
import type { ReportSummary } from './reports.types';

@Component({
  imports: [ReportTable],
  template: `
    <app-report-table
      caption="Recebidas"
      regionLabel="Tabela de recebidas"
      [items]="items()"
      [linkState]="linkState"
      [actionHeader]="withAction() ? 'Ação' : null"
      [action]="withAction() ? action : null"
    />
    <ng-template #action let-report>
      <button type="button">Agir {{ report.protocol }}</button>
    </ng-template>
  `,
})
class Host {
  readonly items = signal<readonly ReportSummary[]>([
    summary(1, { priority: null, assignedTo: null }),
    summary(2, { status: 'AWAITING_REPORTER', dueAt: null }),
  ]);
  readonly withAction = signal(false);
  readonly linkState = (r: ReportSummary) => ({ fromReport: r.id });
}

describe('ReportTable (R13)', () => {
  async function setup() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('colunas, rótulos, prazo e link do protocolo, na região rolável rotulada', async () => {
    const { el } = await setup();
    expect(el.querySelector('[role="region"]')?.getAttribute('aria-label')).toBe(
      'Tabela de recebidas',
    );
    expect(el.querySelector('caption')?.textContent?.trim()).toBe('Recebidas');
    expect([...el.querySelectorAll('th')].map((th) => th.textContent?.trim())).toEqual([
      'Protocolo',
      'Categoria',
      'Tipo de denunciante',
      'Status',
      'Prioridade',
      'Responsável',
      'Recebida em',
      'Prazo',
    ]);
    const rows = el.querySelectorAll('[data-testid="report-row"]');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('Sem prioridade');
    expect(rows[0].textContent).toContain('Sem responsável');
    expect(rows[1].textContent).toContain('Suspenso');
    expect(rows[0].querySelector('a')?.getAttribute('href')).toBe(
      '/denuncias/0193a7b0-0000-7000-8000-000000000001',
    );
  });

  it('coluna de ação opcional com o modelo do consumidor', async () => {
    const { el, fixture } = await setup();
    expect(el.querySelectorAll('button').length).toBe(0);
    fixture.componentInstance.withAction.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect([...el.querySelectorAll('th')].at(-1)?.textContent?.trim()).toBe('Ação');
    expect(el.querySelector('button')?.textContent).toContain('Agir DV-AB12C-00001');
  });
});
