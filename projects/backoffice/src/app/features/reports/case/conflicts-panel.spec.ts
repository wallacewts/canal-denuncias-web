import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialog } from '@canal/shared';
import { Subject, of, throwError } from 'rxjs';
import { CaseApi } from '../case.api';
import { ANA, BIA, GESTORA, block, caseState } from '../case.testing';
import type { AccessBlock } from '../case.types';
import { BlockDialog } from './block-dialog';
import type { CaseResult } from './case-result';
import { ConflictsPanel } from './conflicts-panel';

const ID = '0193a7b0-0000-7000-8000-000000000001';

async function setup(api: Record<string, ReturnType<typeof vi.fn>>, confirmed = true) {
  const closed = new Subject<CaseResult | undefined>();
  const open = vi.fn(() => ({ afterClosed: () => closed, close: vi.fn() }));
  const confirm = vi.fn(() => of(confirmed));
  TestBed.configureTestingModule({
    providers: [
      { provide: CaseApi, useValue: api },
      { provide: MatDialog, useValue: { open } },
      { provide: ConfirmDialog, useValue: { open: confirm } },
    ],
  });
  const fixture = TestBed.createComponent(ConflictsPanel);
  fixture.componentRef.setInput('reportId', ID);
  fixture.componentRef.setInput('assignee', ANA);
  fixture.componentRef.setInput('active', false);
  const results: CaseResult[] = [];
  fixture.componentInstance.result.subscribe((r) => results.push(r));
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const activate = async () => {
    fixture.componentRef.setInput('active', true);
    await render();
  };
  const button = (label: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(label));
  return { el, open, closed, confirm, results, render, activate, button };
}

const items: AccessBlock[] = [
  block(),
  block({ user: GESTORA, createdBy: GESTORA, self: true, reason: null }),
];

describe('ConflictsPanel (US4, R10)', () => {
  it('só busca ao abrir a aba; lista com pessoa, autor ou autodeclarado, data e motivo', async () => {
    const blocks = vi.fn(() => of(items));
    const p = await setup({ blocks });
    expect(blocks).not.toHaveBeenCalled();
    await p.activate();
    expect(blocks).toHaveBeenCalledWith(ID);
    const rows = [...p.el.querySelectorAll('[data-testid="block-item"]')].map((r) =>
      r.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(rows[0]).toContain('Bia Souza');
    expect(rows[0]).toContain('Bloqueado por Gestora Lima');
    expect(rows[0]).toContain('22/11/2026');
    expect(rows[0]).toContain('Citada no relato');
    expect(rows[1]).toContain('Autodeclarado');
    expect(rows[1]).toContain('Sem motivo informado');
  });

  it('vazia: texto próprio', async () => {
    const p = await setup({ blocks: vi.fn(() => of([])) });
    await p.activate();
    expect(p.el.textContent).toContain('Nenhum bloqueio ativo nesta denúncia.');
  });

  it('"Bloquear pessoa" abre o diálogo com a responsável; aplicado: repassa e recarrega a lista', async () => {
    const blocks = vi.fn(() => of(items));
    const p = await setup({ blocks });
    await p.activate();
    p.button('Bloquear pessoa')!.click();
    expect(p.open).toHaveBeenCalledWith(
      BlockDialog,
      expect.objectContaining({ data: { reportId: ID, assignee: ANA } }),
    );
    const applied: CaseResult = {
      kind: 'applied',
      state: caseState({ assignedTo: null }),
      message: 'Bloqueio registrado.',
    };
    p.closed.next(applied);
    await p.render();
    expect(p.results).toEqual([applied]);
    expect(blocks).toHaveBeenCalledTimes(2);
  });

  it('"Remover bloqueio" com confirmação: aplica o estado e recarrega; NOT_BLOCKED mostra a mensagem e recarrega', async () => {
    const blocks = vi.fn(() => of(items));
    const unblock = vi.fn(() => of(caseState()));
    const p = await setup({ blocks, unblock });
    await p.activate();
    p.button('Remover bloqueio')!.click();
    await p.render();
    expect(p.confirm).toHaveBeenCalledWith({
      title: 'Remover o bloqueio?',
      message: 'Bia Souza volta a ter o acesso que o perfil dá a esta denúncia.',
      confirmLabel: 'Remover bloqueio',
      cancelLabel: 'Manter',
    });
    expect(unblock).toHaveBeenCalledWith(ID, BIA.id);
    expect(p.results).toEqual([
      { kind: 'applied', state: caseState(), message: 'Bloqueio removido.' },
    ]);
    expect(blocks).toHaveBeenCalledTimes(2);

    unblock.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({ status: 409, error: { statusCode: 409, code: 'NOT_BLOCKED' } }),
      ),
    );
    p.button('Remover bloqueio')!.click();
    await p.render();
    expect(p.el.querySelector('[role="alert"]')?.textContent).toContain(
      'Esse bloqueio já tinha sido removido. A lista foi atualizada.',
    );
    expect(blocks).toHaveBeenCalledTimes(3);
  });

  it('cancelar a remoção não chama a API', async () => {
    const unblock = vi.fn();
    const p = await setup({ blocks: vi.fn(() => of(items)), unblock }, false);
    await p.activate();
    p.button('Remover bloqueio')!.click();
    await p.render();
    expect(unblock).not.toHaveBeenCalled();
  });
});
