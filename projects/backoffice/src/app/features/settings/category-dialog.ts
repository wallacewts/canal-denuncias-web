import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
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
import { errorCodes } from '@canal/shared/http';
import { finalize, startWith } from 'rxjs';
import { CategoriesApi } from './categories.api';
import type { AdminCategory, CategoryChanges } from './categories.types';
import { tooLongMessage } from './settings-labels';
import { CharCounter } from '@canal/shared/layout';

export interface CategoryDialogData {
  /** Sem categoria: criar. Com categoria: editar nome, descrição e ordem (o código não muda). */
  readonly category?: AdminCategory;
}
/** Categoria gravada, `'not-found'` (404) ou nada (cancelado). */
export type CategoryDialogResult = AdminCategory | 'not-found' | undefined;

/** Limites do contrato (CAT-02, `openapi/admin.json`). */
const NAME_MAX = 80;
const DESCRIPTION_MAX = 500;
const SORT_MAX = 1_000_000;
const CODE = /^[A-Z][A-Z0-9_]{1,39}$/;

const notBlank = (control: AbstractControl): ValidationErrors | null =>
  typeof control.value === 'string' && control.value.length > 0 && control.value.trim() === ''
    ? { required: true }
    : null;
const integer = (control: AbstractControl<number | null>): ValidationErrors | null =>
  control.value === null || Number.isInteger(control.value) ? null : { range: true };
const SORT_MESSAGE = 'Use um número inteiro de 0 a 1.000.000.';

/** Criar ou editar uma categoria (BADM-07). Validação antes do envio; sem `maxlength` (design system). */
@Component({
  selector: 'app-category-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    FormFieldError,
    FieldErrorLink,
    CharCounter,
  ],
  template: `
    <h2 mat-dialog-title>{{ editing ? 'Editar categoria' : 'Nova categoria' }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        @if (data.category; as current) {
          <p class="code">
            Código: <strong>{{ current.code }}</strong> (não muda depois de criado)
          </p>
        } @else {
          <mat-form-field appearance="outline">
            <mat-label>Código</mat-label>
            <input matInput formControlName="code" autocomplete="off" [libFieldError]="codeError" />
            <mat-hint>Letras maiúsculas, números e _. Não muda depois.</mat-hint>
          </mat-form-field>
          <lib-form-field-error
            #codeError
            [control]="form.controls.code"
            [messages]="{
              required: 'Informe o código.',
              pattern: 'Use de 2 a 40 letras maiúsculas, números ou _, começando por letra.',
              taken: 'Este código já está em uso.',
            }"
          />
        }
        <mat-form-field appearance="outline">
          <mat-label>Nome</mat-label>
          <input matInput formControlName="name" autocomplete="off" [libFieldError]="nameError" />
          <mat-hint align="end"
            ><lib-char-counter [length]="(values().name ?? '').length" [max]="nameMax"
          /></mat-hint>
        </mat-form-field>
        <lib-form-field-error
          #nameError
          [control]="form.controls.name"
          [messages]="{ required: 'Informe o nome.', maxlength: nameTooLong }"
        />
        <mat-form-field appearance="outline">
          <mat-label>Descrição (opcional)</mat-label>
          <textarea
            matInput
            formControlName="description"
            rows="3"
            [libFieldError]="descriptionError"
          ></textarea>
          <mat-hint align="end"
            ><lib-char-counter
              [length]="(values().description ?? '').length"
              [max]="descriptionMax"
          /></mat-hint>
        </mat-form-field>
        <lib-form-field-error
          #descriptionError
          [control]="form.controls.description"
          [messages]="{ maxlength: descriptionTooLong }"
        />
        <mat-form-field appearance="outline">
          <mat-label>Ordem</mat-label>
          <input
            matInput
            type="number"
            inputmode="numeric"
            step="1"
            formControlName="sortOrder"
            [libFieldError]="sortError"
          />
          <mat-hint>Menor aparece primeiro.</mat-hint>
        </mat-form-field>
        <lib-form-field-error
          #sortError
          [control]="form.controls.sortOrder"
          [messages]="{
            required: 'Informe a ordem.',
            range: sortMessage,
            min: sortMessage,
            max: sortMessage,
          }"
        />
        <p role="alert" class="refusal">{{ refusal() }}</p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="submitting() || (editing && !changed())">
          {{ editing ? 'Salvar alterações' : 'Criar categoria' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field {
      width: 100%;
    }
    .code {
      margin-top: 0;
      overflow-wrap: anywhere;
    }
    .refusal {
      color: var(--mat-sys-error);
      font-weight: 700;
    }
    .refusal:empty {
      margin: 0;
    }
  `,
})
export class CategoryDialog {
  private readonly api = inject(CategoriesApi);
  private readonly ref = inject<MatDialogRef<CategoryDialog, CategoryDialogResult>>(MatDialogRef);
  protected readonly data = inject<CategoryDialogData>(MAT_DIALOG_DATA);
  protected readonly editing = this.data.category !== undefined;

  protected readonly nameTooLong = tooLongMessage(NAME_MAX);
  protected readonly descriptionTooLong = tooLongMessage(DESCRIPTION_MAX);
  protected readonly sortMessage = SORT_MESSAGE;
  protected readonly submitting = signal(false);
  protected readonly refusal = signal('');

  protected readonly form = new FormGroup({
    code: new FormControl('', {
      nonNullable: true,
      validators: this.editing ? [] : [Validators.required, Validators.pattern(CODE)],
    }),
    name: new FormControl(this.data.category?.name ?? '', {
      nonNullable: true,
      validators: [Validators.required, notBlank, Validators.maxLength(NAME_MAX)],
    }),
    description: new FormControl(this.data.category?.description ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(DESCRIPTION_MAX)],
    }),
    sortOrder: new FormControl<number | null>(this.data.category?.sortOrder ?? null, {
      validators: [Validators.required, integer, Validators.min(0), Validators.max(SORT_MAX)],
    }),
  });

  private readonly values = toSignal(
    this.form.valueChanges.pipe(startWith(this.form.getRawValue())),
    { requireSync: true },
  );
  protected readonly nameMax = NAME_MAX;
  protected readonly descriptionMax = DESCRIPTION_MAX;
  protected readonly changed = computed(() => {
    this.values();
    return Object.keys(this.changes()).length > 0;
  });

  /** Só os campos alterados (PATCH); descrição apagada vai como `null`. */
  private changes(): CategoryChanges {
    const current = this.data.category;
    if (!current) return {};
    const { name, description, sortOrder } = this.form.getRawValue();
    const changes: CategoryChanges = {};
    if (name.trim() !== current.name) changes.name = name.trim();
    const nextDescription = description.trim() === '' ? null : description.trim();
    if (nextDescription !== current.description) changes.description = nextDescription;
    if (sortOrder !== null && sortOrder !== current.sortOrder) changes.sortOrder = sortOrder;
    return changes;
  }

  protected submit(): void {
    if (this.submitting()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.refusal.set('');
    const current = this.data.category;
    const { code, name, description, sortOrder } = this.form.getRawValue();
    let request;
    if (current) {
      const changes = this.changes();
      if (Object.keys(changes).length === 0) return;
      request = this.api.update(current.id, changes);
    } else {
      request = this.api.create({
        code,
        name: name.trim(),
        sortOrder: sortOrder as number,
        ...(description.trim() ? { description: description.trim() } : {}),
      });
    }
    this.submitting.set(true);
    request.pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: (saved) => this.ref.close(saved),
      error: (error: unknown) => {
        if (!(error instanceof HttpErrorResponse)) return;
        if (error.status === 404) return this.ref.close('not-found');
        if (error.status === 409 && errorCodes(error.error).includes('CATEGORY_CODE_TAKEN')) {
          const control = this.form.controls.code;
          control.setErrors({ taken: true });
          control.markAsTouched();
          return;
        }
        if (error.status === 400 || error.status === 409)
          this.refusal.set(
            'Alguns dados não foram aceitos. Revise os campos destacados e tente de novo.',
          );
      },
    });
  }
}
