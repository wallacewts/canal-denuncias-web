import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { Subject, of, throwError } from 'rxjs';
import { CreateUserDialog } from './create-user-dialog';
import { UsersApi } from './users.api';
import type { CreatedUser } from './users.types';
import { staffUser } from './users.testing';

describe('CreateUserDialog (BADM-02)', () => {
  const create = vi.fn();
  const close = vi.fn();

  async function render() {
    TestBed.configureTestingModule({
      providers: [
        { provide: UsersApi, useValue: { create } },
        { provide: MatDialogRef, useValue: { close } },
      ],
    });
    const fixture = TestBed.createComponent(CreateUserDialog);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const type = (name: string, value: string) => {
      const input = el.querySelector(`input[formcontrolname="${name}"]`) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const check = (label: string) =>
      (
        [...el.querySelectorAll('mat-checkbox')]
          .find((c) => c.textContent?.includes(label))
          ?.querySelector('input') as HTMLInputElement
      ).click();
    const submit = async () => {
      el.querySelector('form')?.dispatchEvent(new Event('submit'));
      await settle();
    };
    return { el, type, check, submit, settle };
  }

  beforeEach(() => {
    create.mockReset();
    close.mockReset();
  });

  it('valida antes de enviar: obrigatórios, tamanhos, formato do e-mail e ao menos um perfil', async () => {
    const { el, type, submit } = await render();
    await submit();
    expect(el.textContent).toContain('Informe o nome.');
    expect(el.textContent).toContain('Informe o e-mail.');
    expect(el.textContent).toContain('Marque ao menos um perfil.');
    type('name', 'A'.repeat(121));
    type('email', 'sem-arroba');
    await submit();
    expect(el.textContent).toContain('O nome pode ter até 120 caracteres.');
    expect(el.textContent).toContain('Informe um e-mail válido.');
    type('name', '   ');
    type('email', `${'a'.repeat(250)}@x.test`);
    await submit();
    expect(el.textContent).toContain('Informe o nome.');
    expect(el.textContent).toContain('O e-mail pode ter até 254 caracteres.');
    expect(create).not.toHaveBeenCalled();
  });

  it('mostra cada perfil com a descrição', async () => {
    const { el } = await render();
    expect(el.textContent).toContain('Analista');
    expect(el.textContent).toContain('Trata as denúncias atribuídas a ele.');
    expect(el.querySelectorAll('mat-checkbox')).toHaveLength(5);
  });

  it('envia nome sem espaços nas pontas, e-mail e perfis; fecha com o resultado; nunca envia duas vezes', async () => {
    const reply = new Subject<CreatedUser>();
    create.mockReturnValue(reply.asObservable());
    const { type, check, submit, el, settle } = await render();
    type('name', '  Ana Souza ');
    type('email', 'ana@x.test');
    check('Analista');
    check('Auditor');
    await submit();
    await submit();
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({
      name: 'Ana Souza',
      email: 'ana@x.test',
      roles: ['ANALYST', 'AUDITOR'],
    });
    expect(el.querySelector('button[type="submit"]')?.hasAttribute('disabled')).toBe(true);
    const created = { user: staffUser(), temporaryPassword: 'x'.repeat(20) };
    reply.next(created);
    reply.complete();
    await settle();
    expect(close).toHaveBeenCalledWith(created);
  });

  it('e-mail já cadastrado (409) vira erro no campo, mantendo os outros campos', async () => {
    create.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              statusCode: 409,
              error: 'Conflict',
              message: 'm',
              code: 'EMAIL_ALREADY_REGISTERED',
            },
          }),
      ),
    );
    const { type, check, submit, el } = await render();
    type('name', 'Ana');
    type('email', 'ana@x.test');
    check('Analista');
    await submit();
    expect(el.textContent).toContain('Já existe uma pessoa da equipe com este e-mail.');
    expect((el.querySelector('input[formcontrolname="name"]') as HTMLInputElement).value).toBe(
      'Ana',
    );
    expect(close).not.toHaveBeenCalled();
    create.mockReturnValue(of({ user: staffUser(), temporaryPassword: 'y'.repeat(20) }));
    type('email', 'outra@x.test');
    await submit();
    expect(close).toHaveBeenCalled();
  });
});
