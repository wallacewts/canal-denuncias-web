import { HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { Subject } from 'rxjs';
import { ReportDetailPage } from './report-detail-page';
import { ReportDetailState } from './report-detail.state';
import { ReportsApi } from './reports.api';
import { detail } from './reports.testing';
import type { ReportDetail } from './reports.types';

const ID = '0193a7b0-0000-7000-8000-000000000001';

async function setup(state?: Record<string, unknown>) {
  const responses: Subject<ReportDetail>[] = [];
  const api = {
    detail: vi.fn(() => {
      const response = new Subject<ReportDetail>();
      responses.push(response);
      return response;
    }),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter(
        [
          { path: 'denuncias', children: [] },
          { path: 'denuncias/:id', component: ReportDetailPage, title: 'Denúncia | Backoffice' },
        ],
        withComponentInputBinding(),
      ),
      { provide: ReportsApi, useValue: api },
    ],
  });
  const router = TestBed.inject(Router);
  await router.navigateByUrl(`/denuncias/${ID}`, state ? { state } : {});
  const fixture = TestBed.createComponent(ReportDetailPage);
  fixture.componentRef.setInput('id', ID);
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const respond = async (value: ReportDetail) => {
    responses.at(-1)!.next(value);
    responses.at(-1)!.complete();
    await render();
  };
  const fail = async (status: number, body: unknown = null) => {
    responses.at(-1)!.error(new HttpErrorResponse({ status, error: body }));
    await render();
  };
  return { fixture, el, api, router, render, respond, fail, responses };
}

const field = (el: HTMLElement, label: string) => {
  const dt = [...el.querySelectorAll('dt')].find((d) => d.textContent?.trim() === label);
  return dt?.nextElementSibling?.textContent?.replace(/\s+/g, ' ').trim();
};

describe('ReportDetailPage (US3)', () => {
  it('mostra metadados e relato; ausente ou vazio é "Não informado"; marcação como texto', async () => {
    const { el, api, respond } = await setup();
    expect(api.detail).toHaveBeenCalledWith(ID);
    await respond(
      detail({
        status: 'CONCLUDED',
        outcome: 'PARTIALLY_SUBSTANTIATED',
        closedAt: '2026-11-25T10:00:00.000Z',
        dueAt: null,
        content: {
          description: 'Relato com <b>marcação</b>.',
          occurredOn: '2026-09',
          location: '',
          dataTypes: ['PERSONAL', 'CREDENTIALS'],
          involved: [{ name: 'Fulano', role: 'Gerente' }, { role: 'Diretor' }],
        },
      }),
    );
    expect(el.querySelector('h1')?.textContent).toContain('Denúncia DV-AB12C-00001');
    expect(field(el, 'Categoria')).toBe('Vazamento de dados');
    expect(field(el, 'Tipo de denunciante')).toBe('Colaborador');
    expect(field(el, 'Status')).toBe('Concluída');
    expect(field(el, 'Desfecho')).toBe('Parcialmente procedente');
    expect(field(el, 'Prioridade')).toBe('Alta');
    expect(field(el, 'Responsável')).toBe('Ana Analista');
    expect(field(el, 'Prazo')).toMatch(/Sem prazo/);
    expect(field(el, 'Encerrada em')).toMatch(/25\/11\/2026/);
    expect(field(el, 'Descrição')).toBe('Relato com <b>marcação</b>.');
    expect(el.querySelector('[data-testid="report-content"] b')).toBeNull();
    expect(field(el, 'Quando aconteceu')).toBe('setembro de 2026');
    expect(field(el, 'Onde aconteceu')).toBe('Não informado');
    expect(field(el, 'Sistemas afetados')).toBe('Não informado');
    expect(field(el, 'Tipos de dados')).toBe('Dados pessoais, Credenciais');
    const people = [...el.querySelectorAll('[data-testid="report-content"] li')].map((li) =>
      li.textContent?.trim(),
    );
    expect(people).toEqual(['Fulano · Gerente', 'Diretor']);
    expect(field(el, 'Como soube')).toBe('Não informado');
    expect(field(el, 'Evidências')).toBe('Não informado');
  });

  it('indica identificação sem dados; sem desfecho nem encerramento quando não há', async () => {
    const { el, respond } = await setup();
    await respond(detail({ hasIdentity: true }));
    expect(el.querySelector('[data-testid="identity-notice"]')?.textContent).toContain(
      'identidade fica lacrada',
    );
    expect(field(el, 'Desfecho')).toBeUndefined();
    expect(field(el, 'Encerrada em')).toBeUndefined();
    expect(field(el, 'Envolvidos')).toBe('Nenhum informado');
  });

  it('só leitura: nenhum botão de ação; foco no título', async () => {
    const { el, respond } = await setup();
    await respond(detail());
    expect(el.querySelectorAll('button').length).toBe(0);
    expect(document.activeElement).toBe(el.querySelector('h1'));
  });

  it('o relato some da memória quando a tela é destruída', async () => {
    const { fixture, respond } = await setup();
    await respond(detail());
    const state = fixture.debugElement.injector.get(ReportDetailState);
    expect(state.value()).not.toBeNull();
    fixture.destroy();
    expect(state.value()).toBeNull();
  });

  it('"Voltar para a caixa" leva os filtros do estado da navegação (saneados) e o id de origem', async () => {
    const { el, respond, router, render } = await setup({
      inboxFilters: { status: 'RECEIVED', priority: 'URGENTE', overdue: 'true' },
    });
    await respond(detail());
    const back = [...el.querySelectorAll('a')].find((a) => a.textContent?.includes('Voltar'))!;
    expect(back.getAttribute('href')).toBe('/denuncias?status=RECEIVED&overdue=true');
    back.click();
    await render();
    expect(router.url).toBe('/denuncias?status=RECEIVED&overdue=true');
    expect(TestBed.inject(Location).getState()).toMatchObject({ fromReport: ID });
  });

  it('aberto pelo endereço, sem estado: "Voltar para a caixa" vai a /denuncias', async () => {
    const { el, respond } = await setup();
    await respond(detail());
    const back = [...el.querySelectorAll('a')].find((a) => a.textContent?.includes('Voltar'))!;
    expect(back.getAttribute('href')).toBe('/denuncias');
  });

  it('erro de servidor: "Tentar de novo" sem dado parcial', async () => {
    const { el, api, fail, render } = await setup();
    await fail(503);
    expect(el.textContent).toContain('Não foi possível abrir a denúncia.');
    expect(el.querySelector('[data-testid="report-content"]')).toBeNull();
    [...el.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Tentar de novo'))!
      .click();
    await render();
    expect(api.detail).toHaveBeenCalledTimes(2);
  });
});

describe('ReportDetailPage (US4, inexistente, fora do alcance ou expurgada)', () => {
  it.each([404, 400])(
    '%i: a mesma mensagem, sem dados e com o caminho de volta',
    async (status) => {
      const { el, fail } = await setup();
      await fail(status, {
        statusCode: status,
        error: 'X',
        message: 'detalhe técnico',
        requestId: 'r',
      });
      expect(el.querySelector('[data-testid="report-unavailable"]')?.textContent?.trim()).toBe(
        'Denúncia não encontrada ou sem acesso.',
      );
      expect(el.textContent).not.toContain('detalhe técnico');
      expect(el.querySelector('[data-testid="report-content"]')).toBeNull();
      expect(el.querySelectorAll('button').length).toBe(0);
      expect([...el.querySelectorAll('a')].some((a) => a.textContent?.includes('Voltar'))).toBe(
        true,
      );
    },
  );

  it('410 REPORT_SHREDDED: denúncia expurgada pela política de retenção', async () => {
    const { el, fail } = await setup();
    await fail(410, {
      statusCode: 410,
      code: 'REPORT_SHREDDED',
      error: 'Gone',
      message: 'x',
      requestId: 'r',
    });
    expect(el.querySelector('[data-testid="report-unavailable"]')?.textContent?.trim()).toBe(
      'Denúncia expurgada pela política de retenção.',
    );
    expect(el.querySelector('[data-testid="report-content"]')).toBeNull();
  });

  it('500: erro genérico com "Tentar de novo", nunca a mensagem de não encontrada', async () => {
    const { el, fail } = await setup();
    await fail(500);
    expect(el.textContent).toContain('Não foi possível abrir a denúncia.');
    expect(el.querySelector('[data-testid="report-unavailable"]')).toBeNull();
  });
});
