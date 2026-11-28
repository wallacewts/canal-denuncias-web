import { TestBed } from '@angular/core/testing';
import { ReportDue } from './report-due';
import type { ReportStatus } from './reports.types';

function render(status: ReportStatus, dueAt: string | null, overdue = false) {
  const fixture = TestBed.createComponent(ReportDue);
  fixture.componentRef.setInput('status', status);
  fixture.componentRef.setInput('dueAt', dueAt);
  fixture.componentRef.setInput('overdue', overdue);
  fixture.detectChanges();
  return (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ').trim();
}

/** Prazo: o front não calcula nada, só traduz `dueAt`, `overdue` e o status (research R7, D23). */
describe('ReportDue', () => {
  it('mostra data e hora exatas e "Vencida" em texto quando a API diz que venceu', () => {
    expect(render('RECEIVED', '2026-11-20T15:04:05.000Z', true)).toMatch(
      /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}\s*Vencida$/,
    );
    expect(render('RECEIVED', '2026-12-20T15:04:05.000Z', false)).not.toContain('Vencida');
  });

  it('prazo nulo aguardando o denunciante: suspenso', () => {
    expect(render('AWAITING_REPORTER', null)).toBe('Suspenso (aguardando o denunciante)');
  });

  it.each(['CONCLUDED', 'INVALID', 'ARCHIVED', 'RECEIVED'] as const)(
    'prazo nulo em %s: "Sem prazo", sem lista de status encerrados',
    (status) => {
      expect(render(status, null)).toMatch(/^—\s*Sem prazo$/);
    },
  );
});
