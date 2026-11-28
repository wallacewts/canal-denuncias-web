import { HttpErrorResponse } from '@angular/common/http';
import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { CaseApi } from '../case.api';
import { ANA, BIA, caseState } from '../case.testing';
import type { AssignableUser, ReportCaseState } from '../case.types';
import { BlockDialog } from './block-dialog';
import { SelfConflictDialog } from './self-conflict-dialog';

const ID = '0193a7b0-0000-7000-8000-000000000001';

async function mount<T>(component: Type<T>, data: unknown, api: object) {
  const ref = { close: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      { provide: CaseApi, useValue: api },
      { provide: MatDialogRef, useValue: ref },
      { provide: MAT_DIALOG_DATA, useValue: data },
    ],
  });
  const fixture = TestBed.createComponent(component);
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
  return { el, ref, render, submit, type };
}

const httpError = (status: number, code?: string) =>
  new HttpErrorResponse({ status, error: { statusCode: status, code } });

describe('SelfConflictDialog (US4, R10)', () => {
  function api() {
    const calls: Subject<void>[] = [];
    return {
      calls,
      blockSelf: vi.fn(() => {
        const s = new Subject<void>();
        calls.push(s);
        return s;
      }),
    };
  }

  it('avisa a perda imediata; motivo opcional com contador; envio único; 204 fecha com left', async () => {
    const a = api();
    const d = await mount(SelfConflictDialog, { reportId: ID }, a);
    expect(d.el.querySelector('h2')?.textContent).toContain('Declarar conflito de interesse?');
    expect(d.el.textContent).toContain('Você perde o acesso a esta denúncia na hora.');
    expect(d.el.textContent).toContain('0 de 2.000 caracteres');
    await d.submit();
    await d.submit();
    expect(a.blockSelf).toHaveBeenCalledTimes(1);
    expect(a.blockSelf).toHaveBeenCalledWith(ID, null);
    a.calls[0].next();
    a.calls[0].complete();
    expect(d.ref.close).toHaveBeenCalledWith({ kind: 'left' });
  });

  it('com motivo: envia o texto aparado; só espaços é recusado no campo', async () => {
    const a = api();
    const d = await mount(SelfConflictDialog, { reportId: ID }, a);
    await d.type('   ');
    await d.submit();
    expect(a.blockSelf).not.toHaveBeenCalled();
    await d.type(' Sou citada no relato ');
    await d.submit();
    expect(a.blockSelf).toHaveBeenCalledWith(ID, 'Sou citada no relato');
  });

  it('404 ou 410: a pessoa já não alcança a denúncia, mesma saída', async () => {
    const a = api();
    const d = await mount(SelfConflictDialog, { reportId: ID }, a);
    await d.submit();
    a.calls[0].error(httpError(404));
    expect(d.ref.close).toHaveBeenCalledWith({ kind: 'left' });
  });
});

describe('BlockDialog (US4, R10)', () => {
  function api() {
    const lists: Subject<readonly AssignableUser[]>[] = [];
    const blocks: Subject<ReportCaseState | null>[] = [];
    return {
      lists,
      blocks,
      assignable: vi.fn(() => {
        const s = new Subject<readonly AssignableUser[]>();
        lists.push(s);
        return s;
      }),
      block: vi.fn(() => {
        const s = new Subject<ReportCaseState | null>();
        blocks.push(s);
        return s;
      }),
    };
  }
  const data = { reportId: ID, assignee: ANA };
  const radios = (el: HTMLElement) => [
    ...el.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
  ];

  it('escolha só entre as analistas elegíveis; motivo obrigatório; aviso quando é a responsável', async () => {
    const a = api();
    const d = await mount(BlockDialog, data, a);
    expect(a.assignable).toHaveBeenCalledWith(ID);
    a.lists[0].next([ANA, BIA]);
    a.lists[0].complete();
    await d.render();
    expect(radios(d.el).map((r) => r.closest('mat-radio-button')?.textContent?.trim())).toEqual([
      'Ana Analista',
      'Bia Souza',
    ]);
    await d.submit();
    expect(a.block).not.toHaveBeenCalled();
    expect(d.el.textContent).toContain('Escolha a pessoa.');
    expect(d.el.textContent).toContain('Escreva o motivo.');
    radios(d.el)[0].click();
    await d.render();
    expect(d.el.textContent).toContain('Ana Analista é a responsável. A atribuição será desfeita.');
    radios(d.el)[1].click();
    await d.render();
    expect(d.el.textContent).not.toContain('A atribuição será desfeita.');
    await d.type('Citada no relato');
    await d.submit();
    await d.submit();
    expect(a.block).toHaveBeenCalledTimes(1);
    expect(a.block).toHaveBeenCalledWith(ID, BIA.id, 'Citada no relato');
    const state = caseState();
    a.blocks[0].next(state);
    a.blocks[0].complete();
    expect(d.ref.close).toHaveBeenCalledWith({
      kind: 'applied',
      state,
      message: 'Bloqueio registrado.',
    });
  });

  it('204 (bloqueou a si mesma): fecha com left; 409 ALREADY_BLOCKED mantém aberto com a mensagem', async () => {
    const a = api();
    const d = await mount(BlockDialog, data, a);
    a.lists[0].next([BIA]);
    await d.render();
    radios(d.el)[0].click();
    await d.type('Motivo');
    await d.submit();
    a.blocks[0].error(httpError(409, 'ALREADY_BLOCKED'));
    await d.render();
    expect(d.el.querySelector('[role="alert"]')?.textContent).toContain(
      'Essa pessoa já está bloqueada nesta denúncia.',
    );
    expect(d.ref.close).not.toHaveBeenCalled();
    expect(a.assignable).toHaveBeenCalledTimes(2);
    a.lists[1].next([BIA]);
    await d.render();
    radios(d.el)[0].click();
    await d.render();
    await d.submit();
    a.blocks[1].next(null);
    a.blocks[1].complete();
    expect(d.ref.close).toHaveBeenCalledWith({ kind: 'left' });
  });
});
