import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FieldErrorLink, FormFieldError } from '@canal/shared';
import { finalize } from 'rxjs';
import { classifyCaseError } from '../case-messages';
import { CaseApi } from '../case.api';
import { stayingMessage, type CaseResult } from './case-result';
import { REASON_MAX, optionalText, tooLongMessage } from './case-text';
import { CharCounter } from '@canal/shared/layout';

export interface SelfConflictDialogData {
  readonly reportId: string;
}

/**
 * Autodeclaração de conflito de interesse (BCASE-06, BREP-06; feature 008, R10). Avisa a perda imediata do acesso;
 * o motivo é opcional. Aceita (204) ou já sem acesso (404, 410), fecha com `left`: a página volta para a caixa.
 */
@Component({
  selector: 'app-self-conflict-dialog',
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
    <h2 mat-dialog-title>Declarar conflito de interesse?</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <p class="notice">
          Você perde o acesso a esta denúncia na hora. Só o Gestor de compliance pode desfazer.
        </p>
        <mat-form-field appearance="outline">
          <mat-label>Motivo (opcional)</mat-label>
          <textarea
            matInput
            rows="4"
            formControlName="reason"
            [libFieldError]="reasonError"
            autocomplete="off"
          ></textarea>
          <mat-hint align="end"
            ><lib-char-counter [length]="text().length" [max]="maxLength"
          /></mat-hint>
        </mat-form-field>
        <lib-form-field-error
          #reasonError
          [control]="form.controls.reason"
          [messages]="{ required: 'Escreva o motivo ou deixe o campo vazio.', maxlength: tooLong }"
        />
        @if (refusal()) {
          <p class="refusal" role="alert">{{ refusal() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Voltar</button>
        <button mat-flat-button type="submit" [disabled]="sending()">Declarar conflito</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field {
      width: 100%;
    }
    .notice {
      margin-top: 0;
      padding: var(--canal-space-050) var(--canal-space-075);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
      background: var(--canal-warning-container);
      color: var(--canal-on-warning-container);
    }
    .refusal {
      color: var(--mat-sys-error);
    }
  `,
})
export class SelfConflictDialog {
  private readonly api = inject(CaseApi);
  private readonly ref = inject<MatDialogRef<SelfConflictDialog, CaseResult>>(MatDialogRef);
  private readonly data = inject<SelfConflictDialogData>(MAT_DIALOG_DATA);

  protected readonly tooLong = tooLongMessage(REASON_MAX);
  protected readonly sending = signal(false);
  protected readonly refusal = signal('');
  protected readonly form = new FormGroup({
    reason: new FormControl('', { nonNullable: true, validators: optionalText(REASON_MAX) }),
  });
  private readonly text = toSignal(this.form.controls.reason.valueChanges, { initialValue: '' });
  protected readonly maxLength = REASON_MAX;

  protected submit(): void {
    if (this.sending()) return;
    const control = this.form.controls.reason;
    control.markAsTouched();
    if (control.invalid) return;
    const reason = control.value.trim() || null;
    this.refusal.set('');
    this.sending.set(true);
    this.api
      .blockSelf(this.data.reportId, reason)
      .pipe(finalize(() => this.sending.set(false)))
      .subscribe({
        next: () => this.ref.close({ kind: 'left' }),
        error: (error: unknown) => {
          const failure = classifyCaseError(error);
          if (failure.kind === 'not-found' || failure.kind === 'shredded')
            return this.ref.close({ kind: 'left' });
          this.refusal.set(stayingMessage(failure));
        },
      });
  }
}
