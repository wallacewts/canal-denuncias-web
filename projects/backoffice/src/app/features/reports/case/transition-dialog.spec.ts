import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { CaseApi } from '../case.api';
import { caseState, transition } from '../case.testing';
import type { CaseTransition, ReportCaseState } from '../case.types';
import { TransitionDialog, type TransitionDialogData } from './transition-dialog';

const ID = '0193a7b0-0000-7000-8000-000000000001';

async function setup(
  t: CaseTransition,
  from: TransitionDialogData['from'] = 'UNDER_INVESTIGATION',
) {
  const calls: Subject<ReportCaseState>[] = [];
  const api = {
    transition: vi.fn(() => {
      const s = new Subject<ReportCaseState>();
      calls.push(s);
      return s;
    }),
  };
  const ref = { close: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      { provide: CaseApi, useValue: api },
      { provide: MatDialogRef, useValue: ref },
      { provide: MAT_DIALOG_DATA, useValue: { reportId: ID, from, transition: t } },
    ],
  });
  const fixture = TestBed.createComponent(TransitionDialog);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const submit = async () => {
    el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await render();
  };
  const type = async (text: string) => {
    const area = el.querySelector('textarea')!;
    area.value = text;
    area.dispatchEvent(new Event('input'));
    area.dispatchEvent(new Event('blur'));
    await render();
  };
  const choose = async (label: string) => {
    const radio = [...el.querySelectorAll<HTMLInputElement>('input[type="radio"]')].find(
      (r) => r.closest('mat-radio-button')?.textContent?.trim() === label,
    )!;
    radio.click();
    await render();
  };
  const httpError = (status: number, code?: string) =>
    new HttpErrorResponse({ status, error: { statusCode: status, code, message: 'cru' } });
  return { el, api, ref, calls, render, submit, type, choose, httpError };
}

describe('TransitionDialog (US1, R4)', () => {
  it('sem exigência: só a confirmação com origem e destino; envia to e from', async () => {
    const { el, api, ref, calls, submit } = await setup(transition('AWAITING_REPORTER'));
    expect(el.querySelector('h2')?.textContent).toContain('Mudar para Aguardando o denunciante?');
    expect(el.textContent).toContain('De Em apuração para Aguardando o denunciante.');
    expect(el.querySelector('textarea')).toBeNull();
    expect(el.querySelector('mat-radio-group')).toBeNull();
    expect(el.querySelector('button[type="submit"]')?.textContent?.trim()).toBe(
      'Aguardar o denunciante',
    );
    await submit();
    expect(api.transition).toHaveBeenCalledWith(ID, {
      to: 'AWAITING_REPORTER',
      from: 'UNDER_INVESTIGATION',
    });
    const state = caseState({ status: 'AWAITING_REPORTER' });
    calls[0].next(state);
    calls[0].complete();
    expect(ref.close).toHaveBeenCalledWith({
      kind: 'applied',
      state,
      message: 'Status alterado para Aguardando o denunciante.',
    });
  });

  it('concluir: desfecho e justificativa obrigatórios, aviso D22, contador sem maxlength', async () => {
    const { el, api, submit, type, choose, render } = await setup(
      transition('CONCLUDED', { requires: ['OUTCOME', 'JUSTIFICATION'] }),
    );
    expect(el.textContent).toContain('O denunciante verá o desfecho no acompanhamento.');
    const area = el.querySelector('textarea')!;
    expect(area.hasAttribute('maxlength')).toBe(false);
    expect(el.textContent).toContain('0 de 2.000 caracteres');
    await submit();
    expect(api.transition).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Escolha o desfecho.');
    expect(el.textContent).toContain('Escreva a justificativa.');

    await type('   ');
    await submit();
    expect(api.transition).not.toHaveBeenCalled();
    await type('x'.repeat(2001));
    expect(el.textContent).toContain('2.001 de 2.000 caracteres');
    expect(el.textContent).toContain('Use no máximo 2.000 caracteres.');

    await choose('Procedente');
    await type('  Fatos confirmados.  ');
    await render();
    await submit();
    expect(api.transition).toHaveBeenCalledWith(ID, {
      to: 'CONCLUDED',
      from: 'UNDER_INVESTIGATION',
      outcome: 'SUBSTANTIATED',
      justification: 'Fatos confirmados.',
    });
  });

  it('envio único enquanto espera a resposta', async () => {
    const { api, submit } = await setup(transition('AWAITING_REPORTER'));
    await submit();
    await submit();
    expect(api.transition).toHaveBeenCalledTimes(1);
  });

  it('400 de requisito: continua aberto com o texto e a mensagem em alerta', async () => {
    const { el, ref, calls, submit, type, render, httpError } = await setup(
      transition('INVALID', { requires: ['JUSTIFICATION'] }),
      'IN_TRIAGE',
    );
    await type('Motivo da invalidação');
    await submit();
    calls[0].error(httpError(400, 'JUSTIFICATION_REQUIRED'));
    await render();
    expect(ref.close).not.toHaveBeenCalled();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'Escreva a justificativa para esta mudança.',
    );
    expect(el.querySelector('textarea')!.value).toBe('Motivo da invalidação');
    expect(el.textContent).not.toContain('cru');
  });

  it('409 fecha com changed; 404 e 410 fecham com gone; 503 continua aberto', async () => {
    const first = await setup(transition('AWAITING_REPORTER'));
    await first.submit();
    first.calls[0].error(first.httpError(409, 'REPORT_CHANGED'));
    await first.render();
    expect(first.ref.close).toHaveBeenCalledWith({
      kind: 'changed',
      message: 'Essa denúncia mudou enquanto você trabalhava. A tela foi atualizada.',
    });

    await first.submit();
    first.calls[1].error(first.httpError(410, 'REPORT_SHREDDED'));
    await first.render();
    expect(first.ref.close).toHaveBeenLastCalledWith({ kind: 'gone', view: 'shredded' });

    await first.submit();
    first.calls[2].error(first.httpError(404));
    await first.render();
    expect(first.ref.close).toHaveBeenLastCalledWith({ kind: 'gone', view: 'not-found' });

    first.ref.close.mockClear();
    await first.submit();
    first.calls[3].error(first.httpError(503));
    await first.render();
    expect(first.ref.close).not.toHaveBeenCalled();
    expect(first.el.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(
      false,
    );
  });
});

describe('TransitionDialog: 400 REPORTER_MESSAGE_REQUIRED (feature 012 da API)', () => {
  it('continua aberto com a mensagem própria', async () => {
    const { el, ref, calls, submit, render, httpError } = await setup(
      transition('AWAITING_REPORTER'),
    );
    await submit();
    calls[0].error(httpError(400, 'REPORTER_MESSAGE_REQUIRED'));
    await render();
    expect(ref.close).not.toHaveBeenCalled();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'Envie uma mensagem ao denunciante antes de aguardar a resposta dele.',
    );
  });
});
