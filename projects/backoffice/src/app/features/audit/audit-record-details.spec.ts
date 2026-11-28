import { TestBed } from '@angular/core/testing';
import { AuditRecordDetails } from './audit-record-details';
import type { AuditRecord } from './audit.types';
import {
  REPORTER_IP,
  REPORTER_UA,
  STAFF_ID,
  reporterRecord,
  staffRecord,
  systemRecord,
} from './audit.testing';

/** Detalhes de um registro (FR-004 a FR-006; research R5). */
describe('AuditRecordDetails', () => {
  function render(record: AuditRecord): HTMLElement {
    const fixture = TestBed.createComponent(AuditRecordDetails);
    fixture.componentRef.setInput('record', record);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }
  const terms = (el: HTMLElement) =>
    [...el.querySelectorAll(':scope > dl > div > dt')].map((dt) => dt.textContent?.trim());

  it('ação da equipe: pessoa, IP e navegador, e a metadata em lista', () => {
    const el = render(staffRecord());
    expect(terms(el)).toEqual(['Pessoa da equipe', 'IP', 'Navegador', 'Detalhes do registro']);
    expect(el.textContent).toContain(STAFF_ID);
    expect(el.textContent).toContain('198.51.100.10');
    expect(el.textContent).toContain('Mozilla/5.0 Teste');
    const items = [...el.querySelectorAll('dl dl > div')].map((d) =>
      d.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(items).toEqual(['De RECEIVED', 'Para IN_TRIAGE']);
  });

  it('ação da equipe sem IP nem navegador registrados', () => {
    const el = render(staffRecord({ ip: null, userAgent: null, actorUserId: null }));
    expect(el.textContent?.match(/Não registrado/g)).toHaveLength(3);
  });

  it('denunciante e sistema: nunca mostram IP nem navegador, mesmo com valor na resposta', () => {
    for (const record of [reporterRecord(), systemRecord()]) {
      const el = render(record);
      expect(terms(el)).toEqual(['Detalhes do registro']);
      expect(el.textContent).not.toContain(REPORTER_IP);
      expect(el.textContent).not.toContain(REPORTER_UA);
      expect(el.textContent).not.toContain('10.0.0.1');
      expect(el.textContent).not.toContain('rotina');
      expect(el.textContent).not.toMatch(/IP|Navegador/);
    }
  });

  it('metadata aninhada em sublista; sem metadata, o texto próprio', () => {
    const nested = render(
      staffRecord({ metadata: { filters: { status: 'RECEIVED', overdue: true }, count: 12 } }),
    );
    expect(nested.querySelectorAll('dl dl dl > div')).toHaveLength(2);
    expect(nested.textContent).toContain('Filtros');
    expect(nested.textContent).toContain('Vencidas');
    expect(render(staffRecord({ metadata: null })).textContent).toContain(
      'Sem detalhes adicionais',
    );
  });
});
