import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Subject, of, throwError } from 'rxjs';
import { EditRolesDialog, type EditRolesData } from './edit-roles-dialog';
import { UsersApi } from './users.api';
import { staffUser } from './users.testing';
import type { StaffUser } from './users.types';

const OWN_ROLES = 'Seus perfis só podem ser alterados por outro administrador.';
const conflict = (code: string, details?: object) =>
  new HttpErrorResponse({
    status: 409,
    error: {
      statusCode: 409,
      error: 'Conflict',
      message: 'm',
      code,
      ...(details ? { details } : {}),
    },
  });

describe('EditRolesDialog (BADM-04)', () => {
  const changeRoles = vi.fn();
  const close = vi.fn();

  async function render(data: EditRolesData) {
    TestBed.configureTestingModule({
      providers: [
        { provide: UsersApi, useValue: { changeRoles } },
        { provide: MatDialogRef, useValue: { close } },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
    });
    const fixture = TestBed.createComponent(EditRolesDialog);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const box = (label: string) =>
      [...el.querySelectorAll('mat-checkbox')]
        .find((c) => c.textContent?.includes(label))
        ?.querySelector('input') as HTMLInputElement;
    const toggle = async (label: string) => {
      box(label).click();
      await settle();
    };
    const button = (name: string) =>
      [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === name);
    const save = async () => {
      el.querySelector('form')?.dispatchEvent(new Event('submit'));
      await settle();
    };
    const alertText = () => el.querySelector('[role="alert"]')?.textContent?.trim() ?? '';
    return { el, box, toggle, button, save, settle, alertText };
  }

  const ana = staffUser({ name: 'Ana Souza', roles: ['ANALYST'] });

  beforeEach(() => {
    changeRoles.mockReset();
    close.mockReset();
  });

  it('mostra cada perfil com a descrição e os atuais marcados; "Salvar" só com mudança e ao menos um marcado', async () => {
    const view = await render({ user: ana, self: false });
    expect(view.el.textContent).toContain('Perfis de Ana Souza');
    expect(view.el.querySelectorAll('mat-checkbox')).toHaveLength(5);
    expect(view.el.textContent).toContain('Trata as denúncias atribuídas a ele.');
    expect(view.el.textContent).toContain('Vê a trilha de auditoria e os indicadores.');
    expect(view.box('Analista').checked).toBe(true);
    expect(view.box('Auditor').checked).toBe(false);
    expect(view.button('Salvar')?.disabled).toBe(true);

    await view.toggle('Auditor');
    expect(view.button('Salvar')?.disabled).toBe(false);
    await view.toggle('Auditor');
    expect(view.button('Salvar')?.disabled).toBe(true);

    await view.toggle('Analista');
    expect(view.button('Salvar')?.disabled).toBe(true);
    expect(view.el.textContent).toContain('Marque ao menos um perfil.');
    await view.save();
    expect(changeRoles).not.toHaveBeenCalled();
  });

  it('salva os perfis na ordem de exibição, fecha com a pessoa da API e nunca envia duas vezes', async () => {
    const reply = new Subject<StaffUser>();
    changeRoles.mockReturnValue(reply.asObservable());
    const view = await render({ user: ana, self: false });
    await view.toggle('Auditor');
    await view.toggle('Gestor de compliance');
    await view.save();
    await view.save();
    expect(changeRoles).toHaveBeenCalledTimes(1);
    expect(changeRoles).toHaveBeenCalledWith(ana.id, ['COMPLIANCE_MANAGER', 'ANALYST', 'AUDITOR']);
    expect(view.button('Salvar')?.disabled).toBe(true);
    const updated = { ...ana, roles: ['COMPLIANCE_MANAGER', 'ANALYST', 'AUDITOR'] as const };
    reply.next({ ...updated, roles: [...updated.roles] });
    reply.complete();
    await view.settle();
    expect(close).toHaveBeenCalledWith({ ...updated, roles: [...updated.roles] });
  });

  it('um administrador pode acumular perfis que leem denúncias', async () => {
    const admin = staffUser({ name: 'Bia Admin', roles: ['ADMIN'] });
    changeRoles.mockReturnValue(of({ ...admin, roles: ['ADMIN', 'DPO'] }));
    const view = await render({ user: admin, self: false });
    await view.toggle('Encarregado de dados');
    await view.save();
    expect(changeRoles).toHaveBeenCalledWith(admin.id, ['ADMIN', 'DPO']);
    expect(close).toHaveBeenCalled();
  });

  it('própria linha: controles desabilitados com a frase da D21 ligada a cada um; só "Fechar"; nada é enviado', async () => {
    const view = await render({ user: staffUser({ roles: ['ADMIN'] }), self: true });
    const hint = [...view.el.querySelectorAll('p')].find(
      (p) => p.textContent?.trim() === OWN_ROLES,
    );
    expect(hint).toBeDefined();
    expect(hint?.id).toBeTruthy();
    const inputs = [...view.el.querySelectorAll('mat-checkbox input')] as HTMLInputElement[];
    expect(inputs).toHaveLength(5);
    for (const input of inputs) {
      expect(input.getAttribute('aria-disabled') === 'true' || input.disabled).toBe(true);
      expect(input.getAttribute('aria-describedby')?.split(' ')).toContain(hint?.id);
    }
    expect(view.button('Salvar')).toBeUndefined();
    expect(view.button('Fechar')).toBeDefined();
    await view.toggle('Auditor');
    expect(view.box('Auditor').checked).toBe(false);
    await view.save();
    expect(changeRoles).not.toHaveBeenCalled();
  });

  it('recusas no próprio diálogo: último administrador e denúncias atribuídas ao tirar Analista (com a quantidade)', async () => {
    const view = await render({ user: ana, self: false });
    changeRoles.mockReturnValue(throwError(() => conflict('LAST_ACTIVE_ADMIN')));
    await view.toggle('Auditor');
    await view.save();
    expect(view.alertText()).toBe(
      'O sistema precisa ter ao menos um administrador ativo. Cadastre ou reative outro administrador antes.',
    );
    expect(close).not.toHaveBeenCalled();

    changeRoles.mockReturnValue(
      throwError(() => conflict('USER_HAS_ASSIGNED_REPORTS', { assignedReports: 3 })),
    );
    await view.toggle('Analista');
    await view.save();
    expect(view.alertText()).toBe(
      'Essa pessoa tem 3 denúncias atribuídas. Peça ao gestor de compliance para reatribuí-las antes de tirar o perfil de Analista.',
    );
    changeRoles.mockReturnValue(
      throwError(() => conflict('USER_HAS_ASSIGNED_REPORTS', { assignedReports: 1 })),
    );
    await view.save();
    expect(view.alertText()).toContain('1 denúncia atribuída.');
    expect(close).not.toHaveBeenCalled();
    expect(view.button('Salvar')?.disabled).toBe(false);
  });

  it('404 fecha avisando que a pessoa não foi encontrada; 403 fecha para a página reler o acesso', async () => {
    const view = await render({ user: ana, self: false });
    changeRoles.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    await view.toggle('Auditor');
    await view.save();
    expect(close).toHaveBeenCalledWith('not-found');
    changeRoles.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 403 })));
    await view.save();
    expect(close).toHaveBeenLastCalledWith('forbidden');
  });
});
