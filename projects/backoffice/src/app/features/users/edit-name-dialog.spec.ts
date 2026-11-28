import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';
import { EditNameDialog } from './edit-name-dialog';
import { UsersApi } from './users.api';
import { staffUser } from './users.testing';

describe('EditNameDialog (BADM-03)', () => {
  const updateName = vi.fn();
  const close = vi.fn();
  const user = staffUser({ name: 'Ana Souza', email: 'ana@x.test' });

  async function render() {
    TestBed.configureTestingModule({
      providers: [
        { provide: UsersApi, useValue: { updateName } },
        { provide: MatDialogRef, useValue: { close } },
        { provide: MAT_DIALOG_DATA, useValue: { user } },
      ],
    });
    const fixture = TestBed.createComponent(EditNameDialog);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector('input[formcontrolname="name"]') as HTMLInputElement;
    const type = (value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const submit = async () => {
      el.querySelector('form')?.dispatchEvent(new Event('submit'));
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { el, input, type, submit };
  }

  beforeEach(() => {
    updateName.mockReset();
    close.mockReset();
  });

  it('começa com o nome atual, mostra o e-mail só como texto e valida 1 a 120 caracteres', async () => {
    const { el, input, type, submit } = await render();
    expect(input.value).toBe('Ana Souza');
    expect(el.textContent).toContain('ana@x.test');
    expect(el.querySelector('input[type="email"]')).toBeNull();
    type('  ');
    await submit();
    expect(el.textContent).toContain('Informe o nome.');
    type('A'.repeat(121));
    await submit();
    expect(el.textContent).toContain('O nome pode ter até 120 caracteres.');
    expect(updateName).not.toHaveBeenCalled();
  });

  it('nome igual (ignorando espaços nas pontas) fecha sem chamar a API', async () => {
    const { type, submit } = await render();
    type(' Ana Souza ');
    await submit();
    expect(updateName).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledWith();
  });

  it('salva o nome sem espaços nas pontas e fecha com a pessoa devolvida pela API', async () => {
    const updated = { ...user, name: 'Ana Maria Souza' };
    updateName.mockReturnValue(of(updated));
    const { type, submit } = await render();
    type(' Ana Maria Souza ');
    await submit();
    expect(updateName).toHaveBeenCalledWith(user.id, 'Ana Maria Souza');
    expect(close).toHaveBeenCalledWith(updated);
  });

  it('404 fecha avisando que a pessoa não foi encontrada', async () => {
    updateName.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    const { type, submit } = await render();
    type('Outro Nome');
    await submit();
    expect(close).toHaveBeenCalledWith('not-found');
  });
});
