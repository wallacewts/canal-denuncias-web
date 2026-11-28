import { HttpErrorResponse } from '@angular/common/http';
import { signal, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { StaffSession } from '../../auth/staff-session';
import { CaseApi } from '../case.api';
import { ANA, BIA, GESTORA, caseState } from '../case.testing';
import type { BlockableUser, ReportCaseState } from '../case.types';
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
      { provide: StaffSession, useValue: { user: signal({ id: GESTORA.id }) } },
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

describe('BlockDialog (US4, R10; lista de bloqueáveis da feature 012, R8)', () => {
  const ANA_B: BlockableUser = { ...ANA, roles: ['ANALYST'] };
  const BIA_B: BlockableUser = { ...BIA, roles: ['ANALYST'] };
  const DPO_B: BlockableUser = {
    id: '0193a7b0-0000-7000-8000-000000000970',
    name: 'Dora DPO',
    roles: ['DPO'],
  };
  const SELF_B: BlockableUser = { ...GESTORA, roles: ['COMPLIANCE_MANAGER', 'ANALYST'] };
  function api() {
    const lists: Subject<readonly BlockableUser[]>[] = [];
    const blocks: Subject<ReportCaseState | null>[] = [];
    return {
      lists,
      blocks,
      blockable: vi.fn(() => {
        const s = new Subject<readonly BlockableUser[]>();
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

  it('escolha entre as pessoas bloqueáveis com os perfis; motivo obrigatório; aviso quando é a responsável', async () => {
    const a = api();
    const d = await mount(BlockDialog, data, a);
    expect(a.blockable).toHaveBeenCalledWith(ID);
    a.lists[0].next([ANA_B, BIA_B, DPO_B]);
    a.lists[0].complete();
    await d.render();
    expect(
      radios(d.el).map((r) =>
        r.closest('mat-radio-button')?.textContent?.replace(/\s+/g, ' ').trim(),
      ),
    ).toEqual([
      'Ana Analista · Analista',
      'Bia Souza · Analista',
      'Dora DPO · Encarregado de dados (DPO)',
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
    a.lists[0].next([BIA_B]);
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
    expect(a.blockable).toHaveBeenCalledTimes(2);
    a.lists[1].next([BIA_B]);
    await d.render();
    radios(d.el)[0].click();
    await d.render();
    await d.submit();
    a.blocks[1].next(null);
    a.blocks[1].complete();
    expect(d.ref.close).toHaveBeenCalledWith({ kind: 'left' });
  });

  it('a própria Gestora na lista: aviso de perda imediata do acesso; lista vazia', async () => {
    const a = api();
    const d = await mount(BlockDialog, { reportId: ID, assignee: null }, a);
    a.lists[0].next([SELF_B, DPO_B]);
    await d.render();
    expect(d.el.textContent).toContain('Gestora Lima · Gestor de compliance, Analista');
    radios(d.el)[0].click();
    await d.render();
    expect(d.el.textContent).toContain('Você perde o acesso a esta denúncia na hora.');
    radios(d.el)[1].click();
    await d.render();
    expect(d.el.textContent).not.toContain('Você perde o acesso');
    TestBed.resetTestingModule();
    const b = api();
    const empty = await mount(BlockDialog, data, b);
    b.lists[0].next([]);
    await empty.render();
    expect(empty.el.textContent).toContain('Nenhuma pessoa para bloquear nesta denúncia.');
  });
});
