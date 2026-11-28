import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Subject, of, throwError } from 'rxjs';
import { CategoriesApi } from './categories.api';
import { category } from './categories.testing';
import type { AdminCategory } from './categories.types';
import { CategoryDialog, type CategoryDialogData } from './category-dialog';

describe('CategoryDialog (BADM-07, R6)', () => {
  const create = vi.fn();
  const update = vi.fn();
  const close = vi.fn();

  async function render(data: CategoryDialogData = {}) {
    TestBed.configureTestingModule({
      providers: [
        { provide: CategoriesApi, useValue: { create, update } },
        { provide: MatDialogRef, useValue: { close } },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
    });
    const fixture = TestBed.createComponent(CategoryDialog);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const field = (name: string) =>
      el.querySelector(`[formcontrolname="${name}"]`) as
        HTMLInputElement | HTMLTextAreaElement | null;
    const type = (name: string, value: string) => {
      const f = field(name)!;
      f.value = value;
      f.dispatchEvent(new Event('input'));
      f.dispatchEvent(new Event('blur'));
      fixture.detectChanges();
    };
    const submit = async () => {
      el.querySelector('form')!.dispatchEvent(new Event('submit'));
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const errors = () =>
      [...el.querySelectorAll('lib-form-field-error')]
        .map((e) => e.textContent?.trim())
        .filter(Boolean);
    const submitButton = () => el.querySelector('button[type="submit"]') as HTMLButtonElement;
    return { fixture, el, field, type, submit, errors, submitButton };
  }

  beforeEach(() => {
    create.mockReset();
    update.mockReset();
    close.mockReset();
  });

  it('nova: título, campos, contadores e nenhum maxlength', async () => {
    const { el, field } = await render();
    expect(el.querySelector('h2')?.textContent?.trim()).toBe('Nova categoria');
    expect(el.textContent).toContain('0 de 80 caracteres');
    expect(el.textContent).toContain('0 de 500 caracteres');
    for (const name of ['code', 'name', 'description', 'sortOrder'])
      expect(field(name)?.hasAttribute('maxlength')).toBe(false);
  });

  it('nova: valida código, nome, descrição e ordem antes de enviar', async () => {
    const { type, submit, errors } = await render();
    await submit();
    expect(errors()).toEqual(['Informe o código.', 'Informe o nome.', 'Informe a ordem.']);
    type('code', 'abc');
    type('name', 'N'.repeat(81));
    type('description', 'd'.repeat(501));
    type('sortOrder', '1000001');
    await submit();
    expect(errors()).toEqual([
      'Use de 2 a 40 letras maiúsculas, números ou _, começando por letra.',
      'Use no máximo 80 caracteres.',
      'Use no máximo 500 caracteres.',
      'Use um número inteiro de 0 a 1.000.000.',
    ]);
    expect(create).not.toHaveBeenCalled();
  });

  it('nova: envia sem descrição vazia, uma vez, e fecha com a categoria', async () => {
    const response = new Subject<AdminCategory>();
    create.mockReturnValue(response);
    const { type, submit } = await render();
    type('code', 'NOVA_CAT');
    type('name', '  Nova  ');
    type('sortOrder', '5');
    await submit();
    await submit();
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({ code: 'NOVA_CAT', name: 'Nova', sortOrder: 5 });
    response.next(category({ code: 'NOVA_CAT' }));
    response.complete();
    expect(close).toHaveBeenCalledWith(category({ code: 'NOVA_CAT' }));
  });

  it('nova: 409 CATEGORY_CODE_TAKEN fica no campo, com o diálogo aberto', async () => {
    create.mockReturnValue(
      throwError(
        () => new HttpErrorResponse({ status: 409, error: { code: 'CATEGORY_CODE_TAKEN' } }),
      ),
    );
    const { type, submit, errors, field } = await render();
    type('code', 'DATA_LEAK');
    type('name', 'Outra');
    type('sortOrder', '1');
    await submit();
    expect(errors()).toEqual(['Este código já está em uso.']);
    expect(close).not.toHaveBeenCalled();
    expect(field('name')?.value).toBe('Outra');
  });

  it('400 mostra a mensagem de dados recusados em alerta', async () => {
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400 })));
    const { el, type, submit } = await render();
    type('code', 'NOVA');
    type('name', 'Nova');
    type('sortOrder', '1');
    await submit();
    expect(el.querySelector('[role="alert"]')?.textContent?.trim()).toBe(
      'Alguns dados não foram aceitos. Revise os campos destacados e tente de novo.',
    );
  });

  it('edição: código só leitura, botão indisponível sem mudança e só os campos alterados', async () => {
    update.mockReturnValue(of(category({ description: null, sortOrder: 20 })));
    const { el, field, type, submit, submitButton } = await render({ category: category() });
    expect(el.querySelector('h2')?.textContent?.trim()).toBe('Editar categoria');
    expect(field('code')).toBeNull();
    expect(el.textContent).toContain('DATA_LEAK');
    expect(submitButton().disabled).toBe(true);
    type('description', '');
    type('sortOrder', '20');
    expect(submitButton().disabled).toBe(false);
    await submit();
    expect(update).toHaveBeenCalledWith(category().id, { description: null, sortOrder: 20 });
    expect(close).toHaveBeenCalledWith(category({ description: null, sortOrder: 20 }));
  });

  it('edição: 404 fecha com not-found', async () => {
    update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    const { type, submit } = await render({ category: category() });
    type('name', 'Outro nome');
    await submit();
    expect(close).toHaveBeenCalledWith('not-found');
  });
});
