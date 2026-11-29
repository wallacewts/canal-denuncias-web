import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of, Subject } from 'rxjs';
import { ApproveRevealDialog } from './approve-reveal-dialog';
import { IdentityApi } from './identity.api';
import { RejectRevealDialog } from './reject-reveal-dialog';

async function render<T>(component: new () => T, windowMinutes?: Subject<number | null>) {
  TestBed.resetTestingModule();
  const close = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      { provide: MAT_DIALOG_DATA, useValue: { protocol: 'DV-AB12C-00001' } },
      { provide: MatDialogRef, useValue: { close } },
      { provide: IdentityApi, useValue: { windowMinutes: () => windowMinutes ?? of(30) } },
    ],
  });
  const fixture = TestBed.createComponent(component);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const button = (label: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!;
  return { fixture, el, close, button };
}

/** Confirmações da decisão do DPO (feature 015, R11). */
describe('diálogos da decisão', () => {
  it('aprovação mostra a duração da janela lida dos parâmetros e confirma', async () => {
    const minutes = new Subject<number | null>();
    const d = await render(ApproveRevealDialog, minutes);
    expect(d.el.textContent).toContain('Aprovar pedido de identidade');
    expect(d.el.textContent).toContain('DV-AB12C-00001');
    minutes.next(45);
    d.fixture.detectChanges();
    expect(d.el.textContent).toContain(
      'A pessoa que pediu poderá ver a identidade por 45 minutos a partir da aprovação.',
    );
    expect(d.el.textContent).toContain('A aprovação fica registrada na trilha de auditoria.');
    d.button('Aprovar').click();
    expect(d.close).toHaveBeenCalledWith(true);
  });

  it('sem os parâmetros, cita o parâmetro sem inventar um número; "Voltar" não decide', async () => {
    const minutes = new Subject<number | null>();
    const d = await render(ApproveRevealDialog, minutes);
    minutes.next(null);
    d.fixture.detectChanges();
    expect(d.el.textContent).toContain(
      'pelo tempo do parâmetro "Janela de revelação de identidade" das configurações',
    );
    expect(d.el.textContent).not.toMatch(/\d+ minutos/);
    d.button('Voltar').click();
    expect(d.close).toHaveBeenCalledWith(false);
  });

  it('rejeição explica a consequência e confirma', async () => {
    const d = await render(RejectRevealDialog);
    expect(d.el.textContent).toContain('Rejeitar pedido de identidade');
    expect(d.el.textContent).toContain('poderá fazer um novo pedido');
    d.button('Rejeitar').click();
    expect(d.close).toHaveBeenCalledWith(true);
  });
});
