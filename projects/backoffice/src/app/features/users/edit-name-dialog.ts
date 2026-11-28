import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import {
  type AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  type ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FieldErrorLink, FormFieldError } from '@canal/shared';
import { finalize } from 'rxjs';
import { UsersApi } from './users.api';
import type { StaffUser } from './users.types';

export interface EditNameData {
  readonly user: StaffUser;
}
/** Pessoa atualizada, `'not-found'` (404) ou nada (cancelado ou sem mudança). */
export type EditNameResult = StaffUser | 'not-found' | undefined;

const notBlank = (control: AbstractControl): ValidationErrors | null =>
  typeof control.value === 'string' && control.value.trim() === '' ? { required: true } : null;

/** Corrigir o nome (BADM-03). O e-mail não é editável e aparece só como texto. */
@Component({
  selector: 'app-edit-name-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    FormFieldError,
    FieldErrorLink,
  ],
  template: `
    <h2 mat-dialog-title>Corrigir nome</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <p class="email">{{ data.user.email }}</p>
        <mat-form-field appearance="outline">
          <mat-label>Nome</mat-label>
          <input matInput formControlName="name" autocomplete="off" [libFieldError]="nameError" />
        </mat-form-field>
        <lib-form-field-error
          #nameError
          [control]="form.controls.name"
          [messages]="{
            required: 'Informe o nome.',
            maxlength: 'O nome pode ter até 120 caracteres.',
          }"
        />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="submitting()">Salvar</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field {
      width: 100%;
    }
    .email {
      margin-top: 0;
      color: var(--mat-sys-on-surface-variant);
      overflow-wrap: anywhere;
    }
  `,
})
export class EditNameDialog {
  private readonly api = inject(UsersApi);
  private readonly ref = inject<MatDialogRef<EditNameDialog, EditNameResult>>(MatDialogRef);
  protected readonly data = inject<EditNameData>(MAT_DIALOG_DATA);
  protected readonly submitting = signal(false);
  protected readonly form = new FormGroup({
    name: new FormControl(this.data.user.name, {
      nonNullable: true,
      validators: [Validators.required, notBlank, Validators.maxLength(120)],
    }),
  });

  protected submit(): void {
    if (this.submitting()) return;
    const control = this.form.controls.name;
    control.markAsTouched();
    if (control.invalid) return;
    const next = control.value.trim();
    if (next === this.data.user.name) return this.ref.close();
    this.submitting.set(true);
    this.api
      .updateName(this.data.user.id, next)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (user) => this.ref.close(user),
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404)
            this.ref.close('not-found');
        },
      });
  }
}
