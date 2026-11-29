import { HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { By } from '@angular/platform-browser';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { Subject, of } from 'rxjs';
import { StaffSession } from '../auth/staff-session';
import { IdentityApi } from '../identity/identity.api';
import { IdentityPanel } from '../identity/identity-panel';
import { AttachmentsApi } from './attachments.api';
import { CaseApi } from './case.api';
import { caseState } from './case.testing';
import { AttachmentsPanel } from './case/attachments-panel';
import { CaseActions } from './case/case-actions';
import type { CaseResult } from './case/case-result';
import { ReportDetailPage } from './report-detail-page';
import { ReportDetailState } from './report-detail.state';
import { ReportsApi } from './reports.api';
import { detail } from './reports.testing';
import type { ReportDetail } from './reports.types';

const ID = '0193a7b0-0000-7000-8000-000000000001';

async function setup(state?: Record<string, unknown>, abilities: readonly string[] = []) {
  const responses: Subject<ReportDetail>[] = [];
  const attachments = { list: vi.fn(() => of([])) };
  const identity = { requests: vi.fn(() => of({ items: [], serverNow: Date.now() })) };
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
      {
        provide: StaffSession,
        useValue: {
          user: signal({ id: 'self' }),
          can: (ability: string) => abilities.includes(ability),
        },
      },
      {
        provide: CaseApi,
        useValue: {
          history: vi.fn(() => of([])),
          notes: vi.fn(() => of({ items: [], nextCursor: null })),
          messages: vi.fn(() => of({ items: [], nextCursor: null })),
          blocks: vi.fn(() => of([])),
        },
      },
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      { provide: AttachmentsApi, useValue: attachments },
      { provide: IdentityApi, useValue: identity },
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
  /** Resultado emitido pelo bloco da tratativa (ou por um painel), como a página recebe. */
  const emit = async (result: CaseResult) => {
    (
      fixture.debugElement.query(By.directive(CaseActions)).componentInstance as CaseActions
    ).result.emit(result);
    await render();
  };
  return {
    fixture,
    el,
    api,
    router,
    render,
    respond,
    fail,
    responses,
    emit,
    attachments,
    identity,
  };
}

/** Seleciona a aba pelo índice, como o `mat-tab-group` faz no clique. */
const selectTab = (fixture: { componentInstance: unknown }, index: number) =>
  (fixture.componentInstance as { tab: { set: (i: number) => void } }).tab.set(index);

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

describe('ReportDetailPage (tratativa: estrutura, feature 008)', () => {
  const tabs = (el: HTMLElement) =>
    [...el.querySelectorAll('[role="tab"]')].map((t) => t.textContent?.trim());

  it('bloco da tratativa com prazo de resposta e expurgo só quando existem', async () => {
    const { el, respond } = await setup();
    await respond(detail());
    expect(el.querySelector('[data-testid="case-actions"] h2')?.textContent).toBe('Tratativa');
    expect(field(el, 'Prazo de resposta do denunciante')).toBeUndefined();
    expect(field(el, 'Expurgo previsto em')).toBeUndefined();
  });

  it('aguardando o denunciante: prazo de resposta e prazo da equipe suspenso; encerrada: expurgo', async () => {
    const { el, respond, render, fixture } = await setup();
    await respond(
      detail({ status: 'AWAITING_REPORTER', dueAt: null, replyDueAt: '2026-12-01T15:00:00.000Z' }),
    );
    expect(field(el, 'Prazo de resposta do denunciante')).toMatch(/01\/12\/2026/);
    expect(field(el, 'Prazo')).toMatch(/Suspenso/);
    fixture.debugElement.injector.get(ReportDetailState).set(
      detail({
        status: 'CONCLUDED',
        dueAt: null,
        closedAt: '2026-11-25T10:00:00.000Z',
        retentionUntil: '2027-11-25T10:00:00.000Z',
      }),
    );
    await render();
    expect(field(el, 'Expurgo previsto em')).toMatch(/25\/11\/2027/);
  });

  it('abas: Relato, Mensagens, Anexos, Notas internas e Linha do tempo; Conflitos de interesse só com reports.triage', async () => {
    const reader = await setup(undefined, ['reports.read']);
    await reader.respond(detail());
    expect(tabs(reader.el)).toEqual([
      'Relato',
      'Mensagens',
      'Anexos',
      'Notas internas',
      'Linha do tempo',
    ]);
    reader.fixture.destroy();
    TestBed.resetTestingModule();
    const manager = await setup(undefined, ['reports.read', 'reports.triage', 'reports.treat']);
    await manager.respond(detail());
    expect(tabs(manager.el)).toEqual([
      'Relato',
      'Mensagens',
      'Anexos',
      'Notas internas',
      'Linha do tempo',
      'Conflitos de interesse',
    ]);
  });

  it('aba Identidade só com hasIdentity e identity.request; o DPO fica com o aviso do relato', async () => {
    const dpo = await setup(undefined, ['reports.read', 'identity.approve']);
    await dpo.respond(detail({ hasIdentity: true }));
    expect(tabs(dpo.el)).not.toContain('Identidade');
    expect(dpo.el.querySelector('[data-testid="identity-notice"]')).toBeTruthy();
    dpo.fixture.destroy();
    TestBed.resetTestingModule();
    const without = await setup(undefined, ['reports.read', 'reports.treat', 'identity.request']);
    await without.respond(detail({ hasIdentity: false }));
    expect(tabs(without.el)).not.toContain('Identidade');
    without.fixture.destroy();
    TestBed.resetTestingModule();
    const manager = await setup(undefined, [
      'reports.read',
      'reports.triage',
      'reports.treat',
      'identity.request',
    ]);
    await manager.respond(detail({ hasIdentity: true }));
    expect(tabs(manager.el)).toEqual([
      'Relato',
      'Mensagens',
      'Anexos',
      'Notas internas',
      'Linha do tempo',
      'Identidade',
      'Conflitos de interesse',
    ]);
  });

  it('cada painel só fica ativo com a própria aba, com os índices calculados', async () => {
    const page = await setup(undefined, [
      'reports.read',
      'reports.triage',
      'reports.treat',
      'identity.request',
    ]);
    await page.respond(detail({ hasIdentity: true }));
    const open = async (label: string) => {
      const labels = [...page.el.querySelectorAll('[role="tab"]')].map((t) =>
        t.textContent?.trim(),
      );
      selectTab(page.fixture, labels.indexOf(label));
      await page.render();
      await page.render();
    };
    await open('Anexos');
    expect(page.attachments.list).toHaveBeenCalledWith(ID);
    const attachments = page.fixture.debugElement.query(By.directive(AttachmentsPanel))
      .componentInstance as AttachmentsPanel;
    expect(attachments.canWrite()).toBe(true);
    expect(attachments.active()).toBe(true);
    expect(page.identity.requests).not.toHaveBeenCalled();
    await open('Identidade');
    expect(page.identity.requests).toHaveBeenCalledWith(ID);
    expect(attachments.active()).toBe(false);
    const identity = page.fixture.debugElement.query(By.directive(IdentityPanel))
      .componentInstance as IdentityPanel;
    expect(identity.active()).toBe(true);
    await open('Conflitos de interesse');
    expect(identity.active()).toBe(false);
  });

  it('o DPO lê os anexos sem envio', async () => {
    const page = await setup(undefined, ['reports.read']);
    await page.respond(detail());
    selectTab(page.fixture, 2);
    await page.render();
    await page.render();
    const attachments = page.fixture.debugElement.query(By.directive(AttachmentsPanel))
      .componentInstance as AttachmentsPanel;
    expect(attachments.canWrite()).toBe(false);
  });

  it('estado aplicado atualiza a tela sem nova leitura do detalhe e anuncia', async () => {
    const { el, api, respond, emit } = await setup();
    await respond(detail());
    await emit({
      kind: 'applied',
      state: caseState({ status: 'IN_TRIAGE', assignedTo: null, allowedTransitions: [] }),
      message: 'Status alterado para Em triagem.',
    });
    expect(field(el, 'Status')).toBe('Em triagem');
    expect(field(el, 'Responsável')).toBe('Sem responsável');
    expect(field(el, 'Descrição')).toContain('Relato de teste');
    expect(api.detail).toHaveBeenCalledTimes(1);
    expect(el.querySelector('[data-testid="announcer"]')?.textContent).toBe(
      'Status alterado para Em triagem.',
    );
  });

  it('refresh (feature 012): relê o detalhe sem "carregando", aplica só o estado do caso e anuncia', async () => {
    const { el, api, respond, emit, fail } = await setup();
    await respond(detail({ status: 'UNDER_INVESTIGATION' }));
    await emit({ kind: 'refresh', message: 'Mensagem enviada.' });
    expect(api.detail).toHaveBeenCalledTimes(2);
    expect(el.textContent).not.toContain('Abrindo a denúncia');
    expect(field(el, 'Descrição')).toContain('Relato de teste');
    await respond(
      detail({
        status: 'AWAITING_REPORTER',
        content: { description: 'Outro relato' } as ReportDetail['content'],
      }),
    );
    expect(field(el, 'Status')).toBe('Aguardando o denunciante');
    expect(field(el, 'Descrição')).toContain('Relato de teste');
    expect(el.querySelector('[data-testid="announcer"]')?.textContent).toBe('Mensagem enviada.');

    await emit({ kind: 'refresh', message: '' });
    await fail(500);
    expect(field(el, 'Status')).toBe('Aguardando o denunciante');
    await emit({ kind: 'refresh', message: '' });
    await fail(404);
    expect(el.querySelector('[data-testid="report-unavailable"]')?.textContent?.trim()).toBe(
      'Denúncia não encontrada ou sem acesso.',
    );
  });

  it('denúncia mudou: anuncia e recarrega o detalhe', async () => {
    const { el, api, respond, emit } = await setup();
    await respond(detail());
    await emit({ kind: 'changed', message: 'Essa denúncia mudou enquanto você trabalhava.' });
    expect(api.detail).toHaveBeenCalledTimes(2);
    await respond(detail({ status: 'IN_TRIAGE' }));
    expect(field(el, 'Status')).toBe('Em triagem');
    expect(el.querySelector('[data-testid="announcer"]')?.textContent).toContain('mudou');
  });

  it.each([
    ['not-found', 'Denúncia não encontrada ou sem acesso.'],
    ['shredded', 'Denúncia expurgada pela política de retenção.'],
  ] as const)('perdeu o acesso (%s): mensagem da 007 e relato descartado', async (view, text) => {
    const { el, fixture, respond, emit } = await setup();
    await respond(detail());
    await emit({ kind: 'gone', view });
    expect(el.querySelector('[data-testid="report-unavailable"]')?.textContent?.trim()).toBe(text);
    expect(fixture.debugElement.injector.get(ReportDetailState).value()).toBeNull();
    expect(el.querySelector('[data-testid="report-content"]')).toBeNull();
  });
});

describe('ReportDetailPage (saída por conflito, US4)', () => {
  it('left: limpa o relato e volta para a caixa com os filtros de origem e o aviso no estado', async () => {
    const { fixture, router, respond, emit, render } = await setup({
      inboxFilters: { status: 'RECEIVED' },
    });
    await respond(detail());
    const state = fixture.debugElement.injector.get(ReportDetailState);
    await emit({ kind: 'left' });
    expect(state.value()).toBeNull();
    await render();
    expect(router.url).toBe('/denuncias?status=RECEIVED');
    expect(TestBed.inject(Location).getState()).toMatchObject({
      notice: 'conflict',
      fromReport: ID,
    });
  });
});
