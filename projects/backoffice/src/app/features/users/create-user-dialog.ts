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
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FieldErrorLink, FormFieldError } from '@canal/shared';
import { errorCodes } from '@canal/shared/http';
import { finalize } from 'rxjs';
import { ROLES } from './roles';
import { USER_MESSAGES } from './user-messages';
import { UsersApi } from './users.api';
import type { CreatedUser, Role } from './users.types';

/** Só espaços conta como vazio. */
const notBlank = (control: AbstractControl): ValidationErrors | null =>
  typeof control.value === 'string' && control.value.trim() === '' ? { required: true } : null;

/** Tamanho antes do formato: um e-mail longo demais mostra a regra do tamanho (contrato: até 254). */
const emailRule = (control: AbstractControl): ValidationErrors | null => {
  const value = String(control.value ?? '').trim();
  if (!value) return null;
  if (value.length > 254) return { maxlength: true };
  return Validators.email({ value } as AbstractControl);
};

const atLeastOneRole = (control: AbstractControl): ValidationErrors | null =>
  (control.value as Role[]).length > 0 ? null : { required: true };

/**
 * Cadastro de uma pessoa da equipe (BADM-02). Fecha com o resultado da API (`{ user, temporaryPassword }`), que a
 * página passa direto para o aviso da senha provisória, sem guardar a senha (research R2).
 */
@Component({
  selector: 'app-create-user-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    FormFieldError,
    FieldErrorLink,
  ],
  template: `
    <h2 mat-dialog-title>Cadastrar pessoa</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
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
        <mat-form-field appearance="outline">
          <mat-label>E-mail</mat-label>
          <input
            matInput
            type="email"
            formControlName="email"
            autocomplete="off"
            [libFieldError]="emailError"
          />
        </mat-form-field>
        <lib-form-field-error
          #emailError
          [control]="form.controls.email"
          [messages]="{
            required: 'Informe o e-mail.',
            email: 'Informe um e-mail válido.',
            maxlength: 'O e-mail pode ter até 254 caracteres.',
            taken: messages.emailTaken,
          }"
        />
        <fieldset [attr.aria-describedby]="'roles-error'">
          <legend>Perfis</legend>
          @for (info of roles; track info.role) {
            <mat-checkbox
              [checked]="form.controls.roles.value.includes(info.role)"
              (change)="toggle(info.role, $event.checked)"
            >
              <span class="role-label">{{ info.label }}</span>
              <span class="role-description">{{ info.description }}</span>
            </mat-checkbox>
          }
        </fieldset>
        <lib-form-field-error
          id="roles-error"
          [control]="form.controls.roles"
          [messages]="{ required: 'Marque ao menos um perfil.' }"
        />
        <p role="status" class="status">{{ submitting() ? 'Cadastrando…' : '' }}</p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="submitting()">Cadastrar</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field {
      width: 100%;
    }
    fieldset {
      border: 0;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--canal-space-025);
    }
    legend {
      font: var(--mat-sys-title-small);
      margin-bottom: var(--canal-space-025);
    }
    .role-label {
      display: block;
      font-weight: 500;
    }
    .role-description {
      display: block;
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
    }
    .status:empty {
      margin: 0;
    }
  `,
})
export class CreateUserDialog {
  private readonly api = inject(UsersApi);
  private readonly ref = inject<MatDialogRef<CreateUserDialog, CreatedUser>>(MatDialogRef);

  protected readonly roles = ROLES;
  protected readonly messages = USER_MESSAGES;
  protected readonly submitting = signal(false);
  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, notBlank, Validators.maxLength(120)],
    }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, emailRule] }),
    roles: new FormControl<Role[]>([], { nonNullable: true, validators: [atLeastOneRole] }),
  });

  protected toggle(role: Role, checked: boolean): void {
    const current = this.form.controls.roles.value.filter((r) => r !== role);
    const next = checked ? [...current, role] : current;
    this.form.controls.roles.setValue(ROLES.map((r) => r.role).filter((r) => next.includes(r)));
    this.form.controls.roles.markAsTouched();
  }

  protected submit(): void {
    if (this.submitting()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { name, email, roles } = this.form.getRawValue();
    this.submitting.set(true);
    this.api
      .create({ name: name.trim(), email: email.trim(), roles })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (created) => this.ref.close(created),
        error: (error: unknown) => {
          if (
            error instanceof HttpErrorResponse &&
            errorCodes(error.error).includes('EMAIL_ALREADY_REGISTERED')
          ) {
            const control = this.form.controls.email;
            control.setErrors({ taken: true });
            control.markAsTouched();
          }
        },
      });
  }
}
