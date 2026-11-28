import { TestBed } from '@angular/core/testing';
import { AuditFiltersForm } from './audit-filters-form';
import { NO_AUDIT_FILTERS } from './audit-filters';
import type { AuditFilters } from './audit.types';

/** Formulário de filtros (research R3; contracts/audit-screens.md). */
describe('AuditFiltersForm', () => {
  const ACTOR = '0193a7b0-0000-7000-8000-0000000000a2';

  function render(filters: AuditFilters = NO_AUDIT_FILTERS) {
    const fixture = TestBed.createComponent(AuditFiltersForm);
    fixture.componentRef.setInput('filters', filters);
    const applied: AuditFilters[] = [];
    let cleared = 0;
    fixture.componentInstance.apply.subscribe((f) => applied.push(f));
    fixture.componentInstance.clear.subscribe(() => (cleared += 1));
    fixture.autoDetectChanges();
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    const type = (id: string, value: string) => {
      const input = el.querySelector<HTMLInputElement | HTMLSelectElement>(`#audit-filter-${id}`)!;
      input.value = value;
      input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input'));
      input.dispatchEvent(new Event('blur'));
    };
    const button = (name: string) =>
      [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === name);
    return { fixture, el, applied, cleared: () => cleared, type, button };
  }

  it('rótulos e opções com "Todas" e "Todos"; "Limpar filtros" só com filtro aplicado', async () => {
    const { el, button, fixture } = render();
    await fixture.whenStable();
    const labels = [...el.querySelectorAll('mat-label')].map((l) => l.textContent?.trim());
    expect(labels).toEqual([
      'Pessoa da equipe (id)',
      'Ação',
      'Tipo de recurso',
      'Identificador do recurso',
      'De',
      'Até',
    ]);
    expect(el.querySelector('#audit-filter-action option')?.textContent?.trim()).toBe('Todas');
    expect(el.querySelector('#audit-filter-resourceType option')?.textContent?.trim()).toBe(
      'Todos',
    );
    expect(button('Limpar filtros')).toBeUndefined();
    fixture.componentRef.setInput('filters', { ...NO_AUDIT_FILTERS, action: 'USER_CREATED' });
    await fixture.whenStable();
    expect(button('Limpar filtros')).toBeDefined();
    expect(el.querySelector<HTMLSelectElement>('#audit-filter-action')!.value).toBe('USER_CREATED');
  });

  it('com erro: mensagens do contrato, nada emitido e foco no primeiro campo inválido', async () => {
    const { el, applied, type, button, fixture } = render();
    type('actorUserId', 'nao-e-uuid');
    type('resourceId', 'com espaço');
    type('from', '2026-11-21');
    type('to', '2026-11-20');
    button('Aplicar filtros')!.click();
    await fixture.whenStable();
    expect(applied).toEqual([]);
    expect(el.textContent).toContain('Use o identificador completo da pessoa (UUID).');
    expect(el.textContent).toContain('Use até 64 letras, números ou os sinais _ . : -');
    expect(el.textContent).toContain('A data final não pode ser anterior à inicial.');
    expect(document.activeElement?.id).toBe('audit-filter-actorUserId');
    expect(el.querySelector('#audit-filter-actorUserId')?.getAttribute('aria-invalid')).toBe(
      'true',
    );
  });

  it('válido: emite os filtros, sem espaços nas pontas e com vazio como null', async () => {
    const { applied, type, button, fixture } = render();
    type('actorUserId', `  ${ACTOR} `);
    type('action', 'REPORT_VIEWED');
    type('from', '2026-11-20');
    button('Aplicar filtros')!.click();
    await fixture.whenStable();
    expect(applied).toEqual([
      { ...NO_AUDIT_FILTERS, actorUserId: ACTOR, action: 'REPORT_VIEWED', from: '2026-11-20' },
    ]);
  });

  it('"Limpar filtros" avisa a tela', async () => {
    const { button, cleared, fixture } = render({ ...NO_AUDIT_FILTERS, resourceId: 'x' });
    await fixture.whenStable();
    button('Limpar filtros')!.click();
    expect(cleared()).toBe(1);
  });
});
