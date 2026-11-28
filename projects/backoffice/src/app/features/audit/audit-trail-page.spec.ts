import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { AuditApi } from './audit.api';
import { AuditTrailPage } from './audit-trail-page';
import { NO_AUDIT_FILTERS } from './audit-filters';
import { numbered, page, reporterRecord, staffRecord } from './audit.testing';
import type { AuditFilters, AuditPage, VerificationResult } from './audit.types';

interface Call {
  filters: AuditFilters;
  after: string | null;
  response: Subject<AuditPage>;
}

async function setup(url = '/auditoria') {
  const calls: Call[] = [];
  const api = {
    list: vi.fn((filters: AuditFilters, after: string | null = null) => {
      const response = new Subject<AuditPage>();
      calls.push({ filters, after, response });
      return response;
    }),
    verify: vi.fn(() => new Subject<VerificationResult>()),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: 'auditoria', component: AuditTrailPage }]),
      { provide: AuditApi, useValue: api },
    ],
  });
  const router = TestBed.inject(Router);
  await router.navigateByUrl(url);
  const fixture = TestBed.createComponent(AuditTrailPage);
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const respond = async (p: AuditPage, index = calls.length - 1) => {
    calls[index].response.next(p);
    calls[index].response.complete();
    await render();
  };
  const fail = async (status: number, index = calls.length - 1) => {
    calls[index].response.error(new HttpErrorResponse({ status }));
    await render();
  };
  const button = (text: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
  const rows = () => [...el.querySelectorAll('[data-testid="audit-row"]')];
  const announcer = () => el.querySelector('[data-testid="audit-announcer"]')?.textContent?.trim();
  return { fixture, el, api, calls, router, respond, fail, render, button, rows, announcer };
}

describe('AuditTrailPage (US1)', () => {
  afterEach(() => document.body.replaceChildren());

  it('cabeçalho e primeira página sem filtros, na ordem da API', async () => {
    const { el, calls, respond, rows } = await setup();
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Trilha de auditoria');
    expect(el.textContent).toContain('Carregando a trilha…');
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ filters: NO_AUDIT_FILTERS, after: null });
    await respond(page([staffRecord({ id: '9' }), reporterRecord()]));
    expect(rows().map((r) => r.id)).toEqual(['audit-row-9', 'audit-row-7']);
  });

  it('lê os filtros da URL e, ao aplicar, leva-os à query string e recomeça', async () => {
    const { calls, respond, router, render, button, el } = await setup(
      '/auditoria?action=REPORT_VIEWED&from=2026-11-20&action2=x',
    );
    expect(calls[0].filters).toEqual({
      ...NO_AUDIT_FILTERS,
      action: 'REPORT_VIEWED',
      from: '2026-11-20',
    });
    await respond(page([staffRecord()]));
    const select = el.querySelector<HTMLSelectElement>('#audit-filter-resourceType')!;
    select.value = 'report';
    select.dispatchEvent(new Event('change'));
    button('Aplicar filtros')!.click();
    await render();
    expect(router.url).toBe('/auditoria?action=REPORT_VIEWED&resourceType=report&from=2026-11-20');
    expect(calls.at(-1)!.filters.resourceType).toBe('report');
    expect(calls.at(-1)!.after).toBeNull();
  });

  it('"Carregar mais" acrescenta, anuncia e some no fim', async () => {
    const { calls, respond, rows, button, announcer } = await setup();
    await respond(page(numbered(120, 50), 'SIMULADA.71'));
    button('Carregar mais')!.click();
    expect(calls.at(-1)).toMatchObject({ after: 'SIMULADA.71' });
    await respond(page(numbered(70, 1)));
    expect(rows()).toHaveLength(51);
    expect(announcer()).toBe('1 registro carregado.');
    expect(button('Carregar mais')).toBeUndefined();
  });

  it('descarta a resposta antiga quando os filtros mudam', async () => {
    const { calls, respond, router, rows, render } = await setup();
    await router.navigateByUrl('/auditoria?resourceType=user');
    await render();
    expect(calls).toHaveLength(2);
    calls[0].response.next(page([staffRecord({ id: '1' })]));
    await respond(page([staffRecord({ id: '2' })]), 1);
    expect(rows().map((r) => r.id)).toEqual(['audit-row-2']);
  });

  it('400 na primeira página: mensagem de filtros e "Limpar filtros"', async () => {
    const { el, fail, button, router, render } = await setup('/auditoria?resourceType=user');
    await fail(400);
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível aplicar os filtros. Confira os valores e tente de novo.',
    );
    [...el.querySelectorAll('button')]
      .filter((b) => b.textContent?.trim() === 'Limpar filtros')
      .at(-1)!
      .click();
    await render();
    expect(router.url).toBe('/auditoria');
    expect(button('Carregar mais')).toBeUndefined();
  });

  it('400 no cursor recomeça do início e anuncia', async () => {
    const { calls, respond, fail, button, announcer } = await setup();
    await respond(page(numbered(120, 50), 'SIMULADA.71'));
    button('Carregar mais')!.click();
    await fail(400);
    expect(calls.at(-1)).toMatchObject({ after: null });
    expect(announcer()).toBe('A lista recomeçou do início.');
  });

  it('erro na primeira página e em "Carregar mais"', async () => {
    const { el, calls, respond, fail, button, rows } = await setup();
    await fail(500);
    expect(el.textContent).toContain('Não foi possível carregar a trilha.');
    button('Tentar de novo')!.click();
    expect(calls).toHaveLength(2);
    await respond(page(numbered(120, 50), 'SIMULADA.71'));
    button('Carregar mais')!.click();
    await fail(503);
    expect(rows()).toHaveLength(50);
    expect(el.textContent).toContain('Não foi possível carregar mais registros.');
    button('Tentar de novo')!.click();
    expect(calls.at(-1)).toMatchObject({ after: 'SIMULADA.71' });
  });

  it('lista vazia com e sem filtro', async () => {
    const empty = await setup();
    await empty.respond(page([]));
    expect(empty.el.textContent).toContain('Nenhum registro na trilha.');
    document.body.replaceChildren();
    TestBed.resetTestingModule();
    const filtered = await setup('/auditoria?action=USER_CREATED');
    await filtered.respond(page([]));
    expect(filtered.el.textContent).toContain('Nenhum registro com esses filtros.');
  });

  it('detalhes abrem e fecham, e fecham ao trocar os filtros', async () => {
    const { el, respond, router, render } = await setup();
    await respond(page([staffRecord({ id: '9' })]));
    el.querySelector<HTMLButtonElement>('[aria-controls="audit-details-9"]')!.click();
    await render();
    expect(el.querySelector('#audit-details-9')).not.toBeNull();
    el.querySelector<HTMLButtonElement>('[aria-controls="audit-details-9"]')!.click();
    await render();
    expect(el.querySelector('#audit-details-9')).toBeNull();
    el.querySelector<HTMLButtonElement>('[aria-controls="audit-details-9"]')!.click();
    await render();
    await router.navigateByUrl('/auditoria?resourceType=report');
    await render();
    await respond(page([staffRecord({ id: '9' })]));
    expect(el.querySelector('#audit-details-9')).toBeNull();
  });
});
