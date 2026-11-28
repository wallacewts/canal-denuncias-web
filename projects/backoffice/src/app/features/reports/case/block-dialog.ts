import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { FieldErrorLink, FormFieldError, LoadingState } from '@canal/shared';
import { finalize } from 'rxjs';
import { classifyCaseError } from '../case-messages';
import { CaseApi } from '../case.api';
import { StaffSession } from '../../auth/staff-session';
import { roleLabels } from '../../users/roles';
import type { BlockableUser } from '../case.types';
import { closingResult, stayingMessage, type CaseResult } from './case-result';
import { REASON_MAX, counterText, requiredText, tooLongMessage } from './case-text';

export interface BlockDialogData {
  readonly reportId: string;
  readonly assignee: { readonly id: string; readonly name: string } | null;
}

/**
 * Bloqueio por conflito de interesse pela Gestora (BCASE-06; feature 008, R10). A escolha é a lista de pessoas
 * bloqueáveis da API (Analistas, Gestoras e DPO; CASE-09, D93; feature 012, R8), com os perfis. Bloquear a responsável
 * avisa que a atribuição será desfeita; escolher a si mesma avisa a perda imediata do acesso, e o 204 fecha com `left`.
 */
@Component({
  selector: 'app-block-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatRadioModule,
    FormFieldError,
    FieldErrorLink,
    LoadingState,
  ],
  template: `
    <h2 mat-dialog-title>Bloquear pessoa</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        @switch (state()) {
          @case ('loading') {
            <lib-loading-state label="Carregando as pessoas…" />
          }
          @case ('error') {
            <div class="problem" role="alert">
              <p>Não foi possível carregar as pessoas.</p>
              <button mat-stroked-button type="button" (click)="load()">Tentar de novo</button>
            </div>
          }
          @default {
            @if (users().length === 0) {
              <p>Nenhuma pessoa para bloquear nesta denúncia.</p>
            } @else {
              <fieldset>
                <legend>Pessoa</legend>
                <mat-radio-group formControlName="userId" class="options">
                  @for (user of users(); track user.id) {
                    <mat-radio-button [value]="user.id"
                      >{{ user.name }} · {{ roles(user) }}</mat-radio-button
                    >
                  }
                </mat-radio-group>
                <lib-form-field-error
                  [control]="form.controls.userId"
                  [messages]="{ required: 'Escolha a pessoa.' }"
                />
              </fieldset>
              @if (blocksAssignee()) {
                <p class="notice">
                  {{ data.assignee?.name }} é a responsável. A atribuição será desfeita.
                </p>
              }
              @if (blocksSelf()) {
                <p class="notice">Você perde o acesso a esta denúncia na hora.</p>
              }
              <mat-form-field appearance="outline">
                <mat-label>Motivo</mat-label>
                <textarea
                  matInput
                  rows="4"
                  formControlName="reason"
                  [libFieldError]="reasonError"
                  autocomplete="off"
                ></textarea>
                <mat-hint>{{ counter() }}</mat-hint>
              </mat-form-field>
              <lib-form-field-error
                #reasonError
                [control]="form.controls.reason"
                [messages]="{ required: 'Escreva o motivo.', maxlength: tooLong }"
              />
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
          <button mat-flat-button type="submit" [disabled]="sending()">Bloquear</button>
        }
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field {
      width: 100%;
    }
    fieldset {
      border: none;
      margin: 0 0 var(--canal-space-075);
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
    .notice {
      margin-top: 0;
      padding: var(--canal-space-050) var(--canal-space-075);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
      background: var(--canal-warning-container);
      color: var(--canal-on-warning-container);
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
export class BlockDialog {
  private readonly api = inject(CaseApi);
  private readonly ref = inject<MatDialogRef<BlockDialog, CaseResult>>(MatDialogRef);
  protected readonly data = inject<BlockDialogData>(MAT_DIALOG_DATA);
  private readonly session = inject(StaffSession);

  protected readonly tooLong = tooLongMessage(REASON_MAX);
  protected readonly users = signal<readonly BlockableUser[]>([]);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly sending = signal(false);
  protected readonly refusal = signal('');
  protected readonly form = new FormGroup({
    userId: new FormControl<string | null>(null, { validators: [Validators.required] }),
    reason: new FormControl('', { nonNullable: true, validators: requiredText(REASON_MAX) }),
  });
  private readonly chosen = toSignal(this.form.controls.userId.valueChanges, {
    initialValue: null,
  });
  private readonly text = toSignal(this.form.controls.reason.valueChanges, { initialValue: '' });
  protected readonly counter = computed(() => counterText(this.text().length, REASON_MAX));
  protected readonly blocksAssignee = computed(
    () => this.chosen() !== null && this.chosen() === this.data.assignee?.id,
  );

  protected readonly blocksSelf = computed(
    () => this.chosen() !== null && this.chosen() === this.session.user()?.id,
  );

  constructor() {
    this.load();
  }

  protected roles(user: BlockableUser): string {
    return roleLabels(user.roles);
  }

  protected load(): void {
    this.state.set('loading');
    this.api.blockable(this.data.reportId).subscribe({
      next: (users) => {
        this.users.set(users);
        if (!users.some((u) => u.id === this.form.controls.userId.value))
          this.form.controls.userId.setValue(null);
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
    this.form.markAllAsTouched();
    const { userId, reason } = this.form.getRawValue();
    if (this.form.invalid || !userId) return;
    this.refusal.set('');
    this.sending.set(true);
    this.api
      .block(this.data.reportId, userId, reason.trim())
      .pipe(finalize(() => this.sending.set(false)))
      .subscribe({
        next: (state) =>
          this.ref.close(
            state ? { kind: 'applied', state, message: 'Bloqueio registrado.' } : { kind: 'left' },
          ),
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
