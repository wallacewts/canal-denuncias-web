import { TestBed } from '@angular/core/testing';
import { AuditTable } from './audit-table';
import type { AuditRecord } from './audit.types';
import {
  REPORTER_IP,
  REPORT_ID,
  STAFF_ID,
  reporterRecord,
  staffRecord,
  systemRecord,
} from './audit.testing';

/** Tabela da trilha (padrão "Tabela de dados"; research R5). */
describe('AuditTable', () => {
  function render(items: AuditRecord[], expanded: ReadonlySet<string> = new Set()) {
    const fixture = TestBed.createComponent(AuditTable);
    fixture.componentRef.setInput('items', items);
    fixture.componentRef.setInput('expanded', expanded);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }
  const cells = (row: Element) =>
    [...row.querySelectorAll('td')].map((td) => td.textContent?.replace(/\s+/g, ' ').trim());

  it('cabeçalhos, legenda e região rolável', () => {
    const { el } = render([staffRecord()]);
    expect([...el.querySelectorAll('th')].map((th) => th.textContent?.trim())).toEqual([
      'Registro',
      'Data e hora',
      'Ator',
      'Ação',
      'Recurso',
      'Resultado',
      'Detalhes',
    ]);
    expect(el.querySelector('caption')?.textContent?.trim()).toBe('Registros da trilha');
    const region = el.querySelector('[role="region"]');
    expect(region?.getAttribute('aria-label')).toBe('Tabela da trilha de auditoria');
    expect(region?.getAttribute('tabindex')).toBe('0');
  });

  it('linhas com data e hora exatas, ator, ação, recurso e resultado por rótulo', () => {
    const { el } = render([staffRecord(), reporterRecord(), systemRecord()]);
    const rows = el.querySelectorAll('tr[data-testid="audit-row"]');
    const [staff, reporter, system] = [...rows].map(cells);
    expect(staff[0]).toBe('120');
    expect(staff[1]).toMatch(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:05$/);
    expect(staff[2]).toBe(`Equipe ${STAFF_ID}`);
    expect(staff[3]).toBe('Status da denúncia alterado');
    expect(staff[4]).toBe(`Denúncia ${REPORT_ID}`);
    expect(staff[5]).toBe('Sucesso');
    expect(reporter[2]).toBe('Denunciante');
    expect(reporter[4]).toBe('Mensagem');
    expect(system[2]).toBe('Sistema');
    expect(system[5]).toBe('Falha');
  });

  it('código fora do catálogo aparece com o texto genérico', () => {
    const odd = {
      ...staffRecord(),
      action: 'NOVA_ACAO',
      resourceType: 'planeta',
    } as unknown as AuditRecord;
    const { el } = render([odd]);
    const row = cells(el.querySelector('tr[data-testid="audit-row"]')!);
    expect(row[3]).toBe('Ação não reconhecida (NOVA_ACAO)');
    expect(row[4]).toContain('Recurso não reconhecido (planeta)');
  });

  it('botão de detalhes emite o id, com aria-expanded e a linha de detalhes quando aberta', () => {
    const { fixture, el } = render([staffRecord(), reporterRecord()]);
    const toggled: string[] = [];
    fixture.componentInstance.toggleDetails.subscribe((id) => toggled.push(id));
    const button = el.querySelector<HTMLButtonElement>('button[aria-controls="audit-details-7"]')!;
    expect(button.textContent?.trim()).toBe('Detalhes');
    expect(button.getAttribute('aria-label')).toBe('Detalhes do registro 7');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    button.click();
    expect(toggled).toEqual(['7']);
    expect(el.querySelector('#audit-details-7')).toBeNull();

    fixture.componentRef.setInput('expanded', new Set(['7']));
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    const details = el.querySelector('#audit-details-7');
    expect(details?.querySelector('app-audit-record-details')).not.toBeNull();
    expect(details?.querySelector('td')?.getAttribute('colspan')).toBe('7');
    expect(el.textContent).not.toContain(REPORTER_IP);
  });
});
