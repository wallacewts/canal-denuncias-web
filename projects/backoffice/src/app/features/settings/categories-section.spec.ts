import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialog } from '@canal/shared';
import { Subject, of, throwError } from 'rxjs';
import { CategoriesApi } from './categories.api';
import { CategoriesSection } from './categories-section';
import { category } from './categories.testing';
import type { AdminCategory } from './categories.types';

const LIST: AdminCategory[] = [
  category(),
  category({
    id: '0193a7b0-0000-7000-8000-0000000000c2',
    code: 'OLD',
    name: 'Antiga',
    description: null,
    active: false,
    sortOrder: 90,
  }),
];

describe('CategoriesSection (BADM-07)', () => {
  const list = vi.fn();
  const update = vi.fn();
  const confirm = vi.fn();
  const open = vi.fn();
  const announced: string[] = [];

  function render() {
    TestBed.configureTestingModule({
      providers: [
        { provide: CategoriesApi, useValue: { list, update } },
        { provide: ConfirmDialog, useValue: { open: confirm } },
        { provide: MatDialog, useValue: { open } },
      ],
    });
    const fixture = TestBed.createComponent(CategoriesSection);
    fixture.componentInstance.announce.subscribe((t) => announced.push(t));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const button = (name: string) =>
      [...el.querySelectorAll('button')].find(
        (b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === name,
      );
    const rows = () => [...el.querySelectorAll('[data-testid="category-row"]')] as HTMLElement[];
    return { fixture, el, button, rows };
  }

  beforeEach(() => {
    list.mockReset().mockReturnValue(of(LIST));
    update.mockReset();
    confirm.mockReset();
    open.mockReset();
    announced.length = 0;
  });

  it('tabela na ordem da API com código, nome, descrição, ordem e situação em texto', () => {
    const { rows, el } = render();
    expect(el.querySelector('h2')?.textContent?.trim()).toBe('Categorias');
    expect(
      rows().map((r) => r.querySelector('[data-testid="category-code"]')?.textContent?.trim()),
    ).toEqual(['DATA_LEAK', 'OLD']);
    expect(rows()[0].textContent).toContain('Ativa');
    expect(rows()[1].textContent).toContain('Inativa');
    expect(rows()[1].textContent).toContain('Sem descrição');
    expect(el.textContent).toContain('Só as categorias ativas aparecem no formulário de denúncia');
  });

  it('ações com nome acessível pela categoria', () => {
    const { button } = render();
    expect(button('Editar Vazamento de dados')).toBeTruthy();
    expect(button('Desativar Vazamento de dados')).toBeTruthy();
    expect(button('Reativar Antiga')).toBeTruthy();
  });

  it('desativar pede confirmação; "Manter ativa" não chama a API', () => {
    confirm.mockReturnValue(of(false));
    const { button } = render();
    button('Desativar Vazamento de dados')?.click();
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Desativar Vazamento de dados?',
        confirmLabel: 'Desativar',
        cancelLabel: 'Manter ativa',
      }),
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('desativar confirmado envia { active: false }, recarrega e anuncia', () => {
    confirm.mockReturnValue(of(true));
    update.mockReturnValue(of(category({ active: false })));
    const { button } = render();
    button('Desativar Vazamento de dados')?.click();
    expect(update).toHaveBeenCalledWith(LIST[0].id, { active: false });
    expect(list).toHaveBeenCalledTimes(2);
    expect(announced).toEqual(['Categoria desativada.']);
  });

  it('reativar envia direto, sem confirmação', () => {
    update.mockReturnValue(of(category({ active: true })));
    const { button } = render();
    button('Reativar Antiga')?.click();
    expect(confirm).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith(LIST[1].id, { active: true });
    expect(announced).toEqual(['Categoria reativada.']);
  });

  it('404 avisa e recarrega', () => {
    update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    const { button, el, fixture } = render();
    button('Reativar Antiga')?.click();
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')?.textContent?.trim()).toBe(
      'Esta categoria não foi encontrada.',
    );
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('criar e editar abrem o diálogo; resultado gravado recarrega e anuncia', () => {
    const closed = new Subject<unknown>();
    open.mockReturnValue({ afterClosed: () => closed });
    const { button } = render();
    button('Nova categoria')?.click();
    expect(open.mock.calls[0][1].data).toEqual({});
    closed.next(category({ code: 'NOVA' }));
    expect(list).toHaveBeenCalledTimes(2);
    expect(announced).toEqual(['Categoria criada.']);
    const edited = new Subject<unknown>();
    open.mockReturnValue({ afterClosed: () => edited });
    button('Editar Vazamento de dados')?.click();
    expect(open.mock.calls[1][1].data).toEqual({ category: LIST[0] });
    edited.next(undefined);
    expect(list).toHaveBeenCalledTimes(2);
    edited.next(category());
    expect(announced).toEqual(['Categoria criada.', 'Categoria salva.']);
  });

  it('lista vazia mostra o estado vazio; erro mostra "Tentar de novo"', () => {
    list.mockReturnValue(of([]));
    const first = render();
    expect(first.el.textContent).toContain('Nenhuma categoria cadastrada.');
    TestBed.resetTestingModule();
    list.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    const second = render();
    expect(second.el.textContent).toContain('Não foi possível carregar as categorias.');
    list.mockReturnValue(of(LIST));
    second.button('Tentar de novo')?.click();
    second.fixture.detectChanges();
    expect(second.rows()).toHaveLength(2);
  });
});
