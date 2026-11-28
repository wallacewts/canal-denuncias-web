import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatRadioModule } from '@angular/material/radio';
import { FormFieldError, LoadingState } from '@canal/shared';
import { finalize } from 'rxjs';
import { classifyCaseError } from '../case-messages';
import { CaseApi } from '../case.api';
import type { AssignableUser } from '../case.types';
import { closingResult, stayingMessage, type CaseResult } from './case-result';

export interface AssigneeDialogData {
  readonly reportId: string;
  readonly currentId: string | null;
}

/**
 * Escolha do responsável entre as analistas elegíveis que a API devolve para a denúncia (BCASE-02; feature 008, R8).
 * A lista é buscada ao abrir; recusa por pessoa não elegível ou bloqueada mantém o diálogo e recarrega a lista.
 */
@Component({
  selector: 'app-assignee-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatRadioModule,
    FormFieldError,
    LoadingState,
  ],
  template: `
    <h2 mat-dialog-title>Alterar responsável</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        @switch (state()) {
          @case ('loading') {
            <lib-loading-state label="Carregando as analistas…" />
          }
          @case ('error') {
            <div class="problem" role="alert">
              <p>Não foi possível carregar as analistas.</p>
              <button mat-stroked-button type="button" (click)="load()">Tentar de novo</button>
            </div>
          }
          @default {
            @if (users().length === 0) {
              <p>Nenhuma analista disponível para esta denúncia.</p>
            } @else {
              <fieldset>
                <legend>Analista responsável</legend>
                <mat-radio-group formControlName="userId" class="options">
                  @for (user of users(); track user.id) {
                    <mat-radio-button [value]="user.id">{{ user.name }}</mat-radio-button>
                  }
                </mat-radio-group>
                <lib-form-field-error
                  [control]="form.controls.userId"
                  [messages]="{ required: 'Escolha a responsável.' }"
                />
              </fieldset>
            }
          }
        }
        @if (refusal()) {
          <p class="refusal" role="alert">{{ refusal() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Voltar</button>
        @if (state() === 'ready' && users().length > 0) {
          <button mat-flat-button type="submit" [disabled]="sending()">Atribuir</button>
        }
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    fieldset {
      border: none;
      margin: 0;
      padding: 0;
    }
    legend {
      font: var(--mat-sys-title-small);
      padding: 0;
    }
    .options {
      display: flex;
      flex-direction: column;
    }
    .problem {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-075) var(--canal-space-100);
    }
    .refusal {
      color: var(--mat-sys-error);
    }
  `,
})
export class AssigneeDialog {
  private readonly api = inject(CaseApi);
  private readonly ref = inject<MatDialogRef<AssigneeDialog, CaseResult | undefined>>(MatDialogRef);
  protected readonly data = inject<AssigneeDialogData>(MAT_DIALOG_DATA);

  protected readonly users = signal<readonly AssignableUser[]>([]);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly sending = signal(false);
  protected readonly refusal = signal('');
  protected readonly form = new FormGroup({
    userId: new FormControl<string | null>(null, { validators: [Validators.required] }),
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.api.assignable(this.data.reportId).subscribe({
      next: (users) => {
        this.users.set(users);
        const current = users.some((u) => u.id === this.data.currentId)
          ? this.data.currentId
          : null;
        this.form.controls.userId.setValue(current);
        this.state.set('ready');
      },
      error: (error: unknown) => {
        const closing = closingResult(classifyCaseError(error));
        if (closing) this.ref.close(closing);
        else this.state.set('error');
      },
    });
  }

  protected submit(): void {
    if (this.sending()) return;
    const control = this.form.controls.userId;
    control.markAsTouched();
    if (control.invalid || !control.value) return;
    if (control.value === this.data.currentId) return this.ref.close(undefined);
    this.refusal.set('');
    this.sending.set(true);
    this.api
      .assign(this.data.reportId, control.value)
      .pipe(finalize(() => this.sending.set(false)))
      .subscribe({
        next: (state) =>
          this.ref.close({ kind: 'applied', state, message: 'Responsável alterado.' }),
        error: (error: unknown) => {
          const failure = classifyCaseError(error);
          const closing = closingResult(failure);
          if (closing) return this.ref.close(closing);
          this.refusal.set(stayingMessage(failure));
          if (failure.kind === 'refused') this.load();
        },
      });
  }
}
