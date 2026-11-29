import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialog, EmptyState, LoadingState } from '@canal/shared';
import { CategoriesApi } from './categories.api';
import type { AdminCategory } from './categories.types';
import {
  CategoryDialog,
  type CategoryDialogData,
  type CategoryDialogResult,
} from './category-dialog';

const NOT_FOUND = 'Esta categoria não foi encontrada.';

/**
 * Categorias do formulário público (BADM-07): todas, ativas e inativas, na ordem da API (desempate pelo código, feito
 * pela API). Criar e editar num diálogo; desativar pede confirmação; reativar não. Nenhuma exclusão. Depois de cada
 * escrita aceita, a lista é lida de novo (a ordem é da API).
 */
@Component({
  selector: 'app-categories-section',
  imports: [EmptyState, LoadingState, MatButtonModule],
  template: `
    <section>
      <h2>Categorias</h2>
      <p class="intro">
        Só as categorias ativas aparecem no formulário de denúncia, na ordem abaixo. O código não
        muda depois de criado, e nenhuma categoria é excluída: desative a que não usar mais.
      </p>
      <div class="toolbar">
        <button mat-flat-button type="button" (click)="openDialog({})">Nova categoria</button>
      </div>
      <p role="alert" class="refusal" data-testid="categories-refusal">{{ refusal() }}</p>
      @switch (state()) {
        @case ('loading') {
          <lib-loading-state label="Carregando as categorias…" />
        }
        @case ('error') {
          <div class="load-error">
            <p>Não foi possível carregar as categorias.</p>
            <button mat-stroked-button type="button" (click)="load()">Tentar de novo</button>
          </div>
        }
        @default {
          @if (categories().length === 0) {
            <lib-empty-state title="Nenhuma categoria cadastrada." />
          } @else {
            <div class="table-wrap">
              <table>
                <caption class="canal-visually-hidden">
                  Categorias do formulário de denúncia
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Ordem</th>
                    <th scope="col">Código</th>
                    <th scope="col">Nome</th>
                    <th scope="col">Descrição</th>
                    <th scope="col">Situação</th>
                    <th scope="col">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  @for (c of categories(); track c.id) {
                    <tr data-testid="category-row">
                      <td data-label="Ordem">{{ c.sortOrder }}</td>
                      <td data-label="Código" class="code" data-testid="category-code">
                        {{ c.code }}
                      </td>
                      <td data-label="Nome">{{ c.name }}</td>
                      <td data-label="Descrição" [class.muted]="!c.description">
                        {{ c.description ?? 'Sem descrição' }}
                      </td>
                      <td data-label="Situação">{{ c.active ? 'Ativa' : 'Inativa' }}</td>
                      <td data-label="Ações" class="actions">
                        <button
                          mat-button
                          type="button"
                          [attr.aria-label]="'Editar ' + c.name"
                          (click)="openDialog({ category: c })"
                        >
                          Editar
                        </button>
                        <button
                          mat-button
                          type="button"
                          [attr.aria-label]="(c.active ? 'Desativar ' : 'Reativar ') + c.name"
                          [disabled]="busy()"
                          (click)="toggle(c)"
                        >
                          {{ c.active ? 'Desativar' : 'Reativar' }}
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        }
      }
    </section>
  `,
  styles: `
    section {
      max-width: var(--canal-content-max-width);
    }
    h2 {
      font: var(--mat-sys-title-medium);
    }
    .intro {
      color: var(--mat-sys-on-surface-variant);
    }
    .toolbar {
      margin-block-end: var(--canal-space-100);
    }
    .refusal {
      color: var(--mat-sys-error);
      font-weight: 700;
    }
    .refusal:empty {
      margin: 0;
    }
    .load-error {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-075) var(--canal-space-100);
    }
    .table-wrap {
      position: relative;
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th,
    td {
      padding: var(--canal-space-050) var(--canal-space-075);
      border-block-end: 1px solid var(--canal-border);
      text-align: start;
      vertical-align: top;
      overflow-wrap: anywhere;
    }
    th {
      font-weight: 500;
    }
    .code {
      font-family: monospace;
    }
    .muted {
      color: var(--mat-sys-on-surface-variant);
    }
    .actions {
      white-space: nowrap;
    }
    /* Abaixo de 600 px, cada categoria vira um cartão (como a caixa): rótulo de cada campo antes do valor. */
    @media (max-width: 599.98px) {
      thead {
        display: none;
      }
      table,
      tbody,
      tr,
      td {
        display: block;
      }
      tr {
        padding: var(--canal-space-075);
        margin-block-end: var(--canal-space-075);
        border: 1px solid var(--canal-border);
        border-radius: var(--mat-sys-corner-small);
      }
      td {
        border: 0;
        padding: var(--canal-space-025) 0;
      }
      td::before {
        content: attr(data-label) ': ';
        font-weight: 500;
      }
      .actions {
        white-space: normal;
      }
      .actions::before {
        content: none;
      }
    }
  `,
})
export class CategoriesSection {
  private readonly api = inject(CategoriesApi);
  private readonly confirm = inject(ConfirmDialog);
  private readonly dialog = inject(MatDialog);

  /** Texto para a região de anúncios da página. */
  readonly announce = output<string>();

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly categories = signal<readonly AdminCategory[]>([]);
  protected readonly refusal = signal('');
  protected readonly busy = signal(false);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.api.list().subscribe({
      next: (list) => {
        this.categories.set(list);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  protected openDialog(data: CategoryDialogData): void {
    this.refusal.set('');
    this.dialog
      .open<CategoryDialog, CategoryDialogData, CategoryDialogResult>(CategoryDialog, {
        data,
        autoFocus: 'first-tabbable',
        restoreFocus: true,
        width: '36rem',
        maxWidth: '100vw',
      })
      .afterClosed()
      .subscribe((result) => {
        if (result === undefined) return;
        if (result === 'not-found') return this.notFound();
        this.load();
        this.announce.emit(data.category ? 'Categoria salva.' : 'Categoria criada.');
      });
  }

  protected toggle(c: AdminCategory): void {
    this.refusal.set('');
    if (!c.active) return this.setActive(c, true);
    this.confirm
      .open({
        title: `Desativar ${c.name}?`,
        message:
          'A categoria some do formulário de denúncia, mas continua nas denúncias que já a usam. Você pode reativá-la depois.',
        confirmLabel: 'Desativar',
        cancelLabel: 'Manter ativa',
      })
      .subscribe((confirmed) => {
        if (confirmed) this.setActive(c, false);
      });
  }

  private setActive(c: AdminCategory, active: boolean): void {
    this.busy.set(true);
    this.api.update(c.id, { active }).subscribe({
      next: () => {
        this.busy.set(false);
        this.load();
        this.announce.emit(active ? 'Categoria reativada.' : 'Categoria desativada.');
      },
      error: (error: unknown) => {
        this.busy.set(false);
        if (error instanceof HttpErrorResponse && error.status === 404) this.notFound();
      },
    });
  }

  private notFound(): void {
    this.refusal.set(NOT_FOUND);
    this.load();
  }
}
