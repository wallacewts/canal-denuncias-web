import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialog } from '@canal/shared';
import { Subject, of, throwError } from 'rxjs';
import { StaffSession } from '../../auth/staff-session';
import { CaseApi } from '../case.api';
import { caseState, transition } from '../case.testing';
import { detail } from '../reports.testing';
import type { ReportDetail } from '../reports.types';
import { CaseActions } from './case-actions';
import type { CaseResult } from './case-result';
import { AssigneeDialog } from './assignee-dialog';
import { SelfConflictDialog } from './self-conflict-dialog';
import { TransitionDialog } from './transition-dialog';

export interface CaseActionsHarness {
  el: HTMLElement;
  results: CaseResult[];
  open: ReturnType<typeof vi.fn>;
  closed: Subject<CaseResult | undefined>;
  confirm: ReturnType<typeof vi.fn>;
  api: Record<string, ReturnType<typeof vi.fn>>;
  render: () => Promise<void>;
  setReport: (r: ReportDetail) => Promise<void>;
  button: (label: string) => HTMLButtonElement | undefined;
  destroy: () => void;
}

export async function setupActions(
  report: ReportDetail,
  abilities: readonly string[] = [],
  api: Record<string, ReturnType<typeof vi.fn>> = {},
  confirmed = true,
): Promise<CaseActionsHarness> {
  const closed = new Subject<CaseResult | undefined>();
  const refs: { close: ReturnType<typeof vi.fn> }[] = [];
  const open = vi.fn(() => {
    const ref = { afterClosed: () => closed, close: vi.fn() };
    refs.push(ref);
    return ref;
  });
  const confirm = vi.fn(() => of(confirmed));
  TestBed.configureTestingModule({
    providers: [
      { provide: MatDialog, useValue: { open } },
      { provide: ConfirmDialog, useValue: { open: confirm } },
      { provide: CaseApi, useValue: api },
      {
        provide: StaffSession,
        useValue: {
          user: signal({ id: 'self' }),
          can: (ability: string) => abilities.includes(ability),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(CaseActions);
  fixture.componentRef.setInput('report', report);
  const results: CaseResult[] = [];
  fixture.componentInstance.result.subscribe((r) => results.push(r));
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  return {
    el,
    results,
    open,
    closed,
    confirm,
    api,
    render,
    setReport: async (r) => {
      fixture.componentRef.setInput('report', r);
      await render();
    },
    button: (label) =>
      [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === label),
    destroy: () => {
      fixture.destroy();
      expect(refs.at(-1)?.close).toHaveBeenCalled();
    },
  };
}

const statusButtons = (el: HTMLElement) =>
  [...el.querySelectorAll('[data-testid="status-actions"] button')].map((b) =>
    b.textContent?.trim(),
  );

describe('CaseActions: mudança de status (US1)', () => {
  it('um botão por transição da API, na ordem, e nenhum grupo com a lista vazia', async () => {
    const h = await setupActions(
      detail({
        status: 'UNDER_INVESTIGATION',
        allowedTransitions: [
          transition('AWAITING_REPORTER'),
          transition('CONCLUDED', { requires: ['OUTCOME', 'JUSTIFICATION'] }),
        ],
      }),
      ['reports.read', 'reports.treat'],
    );
    expect(statusButtons(h.el)).toEqual(['Aguardar o denunciante', 'Concluir']);
    await h.setReport(detail({ allowedTransitions: [] }));
    expect(h.el.querySelector('[data-testid="status-actions"]')).toBeNull();
  });

  it('condição pendente: botão desabilitado com o motivo ligado; código desconhecido com texto genérico', async () => {
    const h = await setupActions(
      detail({
        status: 'IN_TRIAGE',
        assignedTo: null,
        allowedTransitions: [
          transition('UNDER_INVESTIGATION', { unmet: ['ASSIGNEE'] }),
          transition('INVALID', { requires: ['JUSTIFICATION'] }),
        ],
      }),
      ['reports.read', 'reports.triage', 'reports.treat'],
    );
    const forward = h.button('Encaminhar para apuração')!;
    expect(forward.disabled).toBe(true);
    const hint = h.el.querySelector(`#${forward.getAttribute('aria-describedby')}`);
    expect(hint?.textContent?.trim()).toBe('Defina o responsável antes.');
    expect(h.button('Marcar como inválida')!.disabled).toBe(false);

    await h.setReport(
      detail({
        status: 'IN_TRIAGE',
        allowedTransitions: [
          transition('UNDER_INVESTIGATION', {
            unmet: ['SIMULADA_DESCONHECIDA' as unknown as 'ASSIGNEE'],
          }),
        ],
      }),
    );
    expect(h.el.querySelector('[data-testid="transition-unmet"]')?.textContent?.trim()).toBe(
      'Falta cumprir uma condição antes desta mudança.',
    );
  });

  it('abre o diálogo da transição com o status mostrado e repassa o resultado à página', async () => {
    const report = detail({
      status: 'UNDER_INVESTIGATION',
      allowedTransitions: [transition('AWAITING_REPORTER')],
    });
    const h = await setupActions(report, ['reports.treat']);
    h.button('Aguardar o denunciante')!.click();
    expect(h.open).toHaveBeenCalledWith(
      TransitionDialog,
      expect.objectContaining({
        data: {
          reportId: report.id,
          from: 'UNDER_INVESTIGATION',
          transition: transition('AWAITING_REPORTER'),
        },
      }),
    );
    const applied: CaseResult = {
      kind: 'applied',
      state: caseState({ status: 'AWAITING_REPORTER', allowedTransitions: [] }),
      message: 'Status alterado para Aguardando o denunciante.',
    };
    h.closed.next(applied);
    h.closed.complete();
    expect(h.results).toEqual([applied]);
  });

  it('diálogo cancelado não emite nada; a tela fecha os diálogos ao ser destruída', async () => {
    const h = await setupActions(detail({ allowedTransitions: [transition('IN_TRIAGE')] }), [
      'reports.triage',
    ]);
    h.button('Iniciar triagem')!.click();
    h.closed.next(undefined);
    expect(h.results).toEqual([]);
    h.button('Iniciar triagem')!.click();
    h.destroy();
  });

  it('DPO (só leitura): nenhum botão no bloco', async () => {
    const h = await setupActions(detail({ allowedTransitions: [] }), [
      'reports.read',
      'reports.list',
    ]);
    expect(h.el.querySelectorAll('button').length).toBe(0);
  });
});

describe('CaseActions: responsável (US3)', () => {
  const triage = ['reports.read', 'reports.triage', 'reports.treat'];

  it('controles só com reports.triage e em denúncia aberta; remover só com responsável', async () => {
    const h = await setupActions(detail(), triage);
    expect(h.button('Alterar responsável')).toBeDefined();
    expect(h.button('Remover responsável')).toBeDefined();
    await h.setReport(detail({ assignedTo: null }));
    expect(h.button('Remover responsável')).toBeUndefined();
    await h.setReport(detail({ closedAt: '2026-11-25T10:00:00.000Z', status: 'CONCLUDED' }));
    expect(h.button('Alterar responsável')).toBeUndefined();
  });

  it('Analista e DPO veem o responsável sem os controles', async () => {
    const h = await setupActions(detail(), ['reports.read', 'reports.treat']);
    expect(h.el.textContent).toContain('Ana Analista');
    expect(h.button('Alterar responsável')).toBeUndefined();
  });

  it('"Alterar responsável" abre o diálogo com a responsável atual', async () => {
    const report = detail();
    const h = await setupActions(report, triage);
    h.button('Alterar responsável')!.click();
    expect(h.open).toHaveBeenCalledWith(
      AssigneeDialog,
      expect.objectContaining({ data: { reportId: report.id, currentId: report.assignedTo!.id } }),
    );
  });

  it('remover: confirmação com os textos do contrato e DELETE só se confirmado', async () => {
    const unassign = vi.fn(() => of(caseState({ assignedTo: null })));
    const h = await setupActions(detail(), triage, { unassign });
    h.button('Remover responsável')!.click();
    await h.render();
    expect(h.confirm).toHaveBeenCalledWith({
      title: 'Remover o responsável?',
      message:
        'Ana Analista deixa de ser responsável. Se for Analista, deixa de ver esta denúncia.',
      confirmLabel: 'Remover',
      cancelLabel: 'Manter',
    });
    expect(unassign).toHaveBeenCalledWith(detail().id);
    expect(h.results).toEqual([
      { kind: 'applied', state: caseState({ assignedTo: null }), message: 'Responsável removido.' },
    ]);
  });

  it('remover cancelado não chama a API; recusa por encerrada vira changed', async () => {
    const unassign = vi.fn(() =>
      throwError(
        () =>
          new HttpErrorResponse({ status: 409, error: { statusCode: 409, code: 'REPORT_CLOSED' } }),
      ),
    );
    const cancelled = await setupActions(detail(), triage, { unassign }, false);
    cancelled.button('Remover responsável')!.click();
    await cancelled.render();
    expect(unassign).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    const h = await setupActions(detail(), triage, { unassign });
    h.button('Remover responsável')!.click();
    await h.render();
    expect(h.results).toEqual([
      { kind: 'changed', message: 'A denúncia foi encerrada. A tela foi atualizada.' },
    ]);
  });
});

describe('CaseActions: autodeclaração de conflito (US4)', () => {
  it('só para quem tria ou trata; o DPO não vê; abre o diálogo e repassa left', async () => {
    const report = detail();
    const dpo = await setupActions(report, ['reports.read', 'reports.list']);
    expect(dpo.button('Declarar conflito de interesse')).toBeUndefined();
    TestBed.resetTestingModule();
    const analyst = await setupActions(report, ['reports.read', 'reports.treat']);
    analyst.button('Declarar conflito de interesse')!.click();
    expect(analyst.open).toHaveBeenCalledWith(
      SelfConflictDialog,
      expect.objectContaining({ data: { reportId: report.id } }),
    );
    analyst.closed.next({ kind: 'left' });
    expect(analyst.results).toEqual([{ kind: 'left' }]);
  });
});

describe('CaseActions: prioridade (US5)', () => {
  const triage = ['reports.read', 'reports.triage', 'reports.treat'];
  const select = (el: HTMLElement) => el.querySelector<HTMLSelectElement>('#case-priority')!;
  const choose = async (h: CaseActionsHarness, value: string) => {
    select(h.el).value = value;
    select(h.el).dispatchEvent(new Event('change'));
    await h.render();
  };

  it('as quatro opções; "Sem prioridade" só quando não há, desabilitada; salvar só quando muda', async () => {
    const h = await setupActions(detail({ priority: null }), triage);
    const options = [...select(h.el).options].map((o) => [o.textContent?.trim(), o.disabled]);
    expect(options).toEqual([
      ['Sem prioridade', true],
      ['Baixa', false],
      ['Média', false],
      ['Alta', false],
      ['Crítica', false],
    ]);
    expect(h.button('Salvar prioridade')!.disabled).toBe(true);
    await h.setReport(detail({ priority: 'HIGH' }));
    expect([...select(h.el).options].map((o) => o.value)).toEqual([
      'LOW',
      'MEDIUM',
      'HIGH',
      'CRITICAL',
    ]);
    expect(select(h.el).value).toBe('HIGH');
    expect(h.button('Salvar prioridade')!.disabled).toBe(true);
  });

  it('salva (envio único), aplica e anuncia; REPORT_CLOSED vira changed', async () => {
    const calls: Subject<ReturnType<typeof caseState>>[] = [];
    const priority = vi.fn(() => {
      const s = new Subject<ReturnType<typeof caseState>>();
      calls.push(s);
      return s;
    });
    const h = await setupActions(detail({ priority: 'HIGH' }), triage, { priority });
    await choose(h, 'CRITICAL');
    h.button('Salvar prioridade')!.click();
    h.button('Salvar prioridade')!.click();
    expect(priority).toHaveBeenCalledTimes(1);
    expect(priority).toHaveBeenCalledWith(detail().id, 'CRITICAL');
    calls[0].next(caseState({ priority: 'CRITICAL' }));
    calls[0].complete();
    expect(h.results.at(-1)).toEqual({
      kind: 'applied',
      state: caseState({ priority: 'CRITICAL' }),
      message: 'Prioridade alterada.',
    });
    await h.render();
    await choose(h, 'LOW');
    h.button('Salvar prioridade')!.click();
    calls[1].error(
      new HttpErrorResponse({ status: 409, error: { statusCode: 409, code: 'REPORT_CLOSED' } }),
    );
    expect(h.results.at(-1)).toEqual({
      kind: 'changed',
      message: 'A denúncia foi encerrada. A tela foi atualizada.',
    });
  });

  it('Analista, DPO e encerrada sem o controle', async () => {
    const h = await setupActions(detail(), ['reports.read', 'reports.treat']);
    expect(h.el.querySelector('#case-priority')).toBeNull();
    await h.setReport(detail({ closedAt: '2026-11-25T10:00:00.000Z' }));
    expect(h.el.querySelector('#case-priority')).toBeNull();
  });
});

describe('CaseActions: mensagem ao denunciante antes de aguardar (feature 012 da API)', () => {
  it('unmet REPORTER_MESSAGE do tipo gerado: botão indisponível com o texto próprio', async () => {
    const h = await setupActions(
      detail({
        status: 'UNDER_INVESTIGATION',
        allowedTransitions: [transition('AWAITING_REPORTER', { unmet: ['REPORTER_MESSAGE'] })],
      }),
      ['reports.treat'],
    );
    expect(h.button('Aguardar o denunciante')!.disabled).toBe(true);
    expect(h.el.querySelector('[data-testid="transition-unmet"]')?.textContent?.trim()).toBe(
      'Envie uma mensagem ao denunciante antes.',
    );
  });
});
