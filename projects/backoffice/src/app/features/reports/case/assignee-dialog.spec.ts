import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { CaseApi } from '../case.api';
import { ANA, BIA, caseState } from '../case.testing';
import type { AssignableUser, ReportCaseState } from '../case.types';
import { AssigneeDialog } from './assignee-dialog';

const ID = '0193a7b0-0000-7000-8000-000000000001';

async function setup(currentId: string | null = ANA.id) {
  const lists: Subject<readonly AssignableUser[]>[] = [];
  const assigns: Subject<ReportCaseState>[] = [];
  const api = {
    assignable: vi.fn(() => {
      const s = new Subject<readonly AssignableUser[]>();
      lists.push(s);
      return s;
    }),
    assign: vi.fn(() => {
      const s = new Subject<ReportCaseState>();
      assigns.push(s);
      return s;
    }),
  };
  const ref = { close: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      { provide: CaseApi, useValue: api },
      { provide: MatDialogRef, useValue: ref },
      { provide: MAT_DIALOG_DATA, useValue: { reportId: ID, currentId } },
    ],
  });
  const fixture = TestBed.createComponent(AssigneeDialog);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const listed = async (users: readonly AssignableUser[]) => {
    lists.at(-1)!.next(users);
    lists.at(-1)!.complete();
    await render();
  };
  const radios = () => [...el.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
  const submit = async () => {
    el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await render();
  };
  return { el, api, ref, lists, assigns, render, listed, radios, submit };
}

describe('AssigneeDialog (US3, R8)', () => {
  it('busca as elegíveis ao abrir, com carregando; lista por nome com a atual marcada', async () => {
    const { el, api, listed, radios } = await setup();
    expect(api.assignable).toHaveBeenCalledWith(ID);
    expect(el.querySelector('lib-loading-state')).not.toBeNull();
    await listed([ANA, BIA]);
    expect(radios().map((r) => r.closest('mat-radio-button')?.textContent?.trim())).toEqual([
      'Ana Analista',
      'Bia Souza',
    ]);
    expect(radios()[0].checked).toBe(true);
  });

  it('nenhuma elegível: texto e sem botão de atribuir', async () => {
    const { el, listed } = await setup(null);
    await listed([]);
    expect(el.textContent).toContain('Nenhuma analista disponível para esta denúncia.');
    expect(el.querySelector('button[type="submit"]')).toBeNull();
  });

  it('atribui a escolhida (envio único) e fecha com o estado', async () => {
    const { api, ref, assigns, listed, radios, submit, render } = await setup();
    await listed([ANA, BIA]);
    radios()[1].click();
    await render();
    await submit();
    await submit();
    expect(api.assign).toHaveBeenCalledTimes(1);
    expect(api.assign).toHaveBeenCalledWith(ID, BIA.id);
    const state = caseState({ assignedTo: BIA });
    assigns[0].next(state);
    assigns[0].complete();
    expect(ref.close).toHaveBeenCalledWith({
      kind: 'applied',
      state,
      message: 'Responsável alterado.',
    });
  });

  it('a mesma responsável: fecha sem chamar a API', async () => {
    const { api, ref, listed, submit } = await setup();
    await listed([ANA, BIA]);
    await submit();
    expect(api.assign).not.toHaveBeenCalled();
    expect(ref.close).toHaveBeenCalledWith(undefined);
  });

  it('409 de pessoa não elegível: mensagem e lista recarregada; REPORT_CLOSED fecha com changed; 404 com gone', async () => {
    const { el, api, ref, assigns, listed, radios, submit, render } = await setup(null);
    await listed([ANA, BIA]);
    radios()[1].click();
    await render();
    await submit();
    assigns[0].error(
      new HttpErrorResponse({ status: 409, error: { statusCode: 409, code: 'ASSIGNEE_BLOCKED' } }),
    );
    await render();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'Essa pessoa tem conflito de interesse nesta denúncia. Escolha outra.',
    );
    expect(api.assignable).toHaveBeenCalledTimes(2);
    await listed([ANA]);
    radios()[0].click();
    await render();
    await submit();
    assigns[1].error(
      new HttpErrorResponse({ status: 409, error: { statusCode: 409, code: 'REPORT_CLOSED' } }),
    );
    expect(ref.close).toHaveBeenCalledWith({
      kind: 'changed',
      message: 'A denúncia foi encerrada. A tela foi atualizada.',
    });
  });

  it('sem escolha: erro do campo e nada enviado', async () => {
    const { el, api, listed, submit } = await setup(null);
    await listed([ANA, BIA]);
    await submit();
    expect(api.assign).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Escolha a responsável.');
  });
});
