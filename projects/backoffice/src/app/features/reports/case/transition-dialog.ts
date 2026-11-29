import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { FieldErrorLink, FormFieldError } from '@canal/shared';
import { finalize } from 'rxjs';
import { transitionDone, transitionLabel } from '../case-labels';
import { classifyCaseError } from '../case-messages';
import { CaseApi } from '../case.api';
import type { CaseTransition, TransitionBody } from '../case.types';
import { OUTCOME_LABELS, STATUS_LABELS } from '../report-labels';
import type { Outcome, ReportStatus } from '../reports.types';
import { closingResult, stayingMessage, type CaseResult } from './case-result';
import { REASON_MAX, requiredText, tooLongMessage } from './case-text';
import { CharCounter } from '@canal/shared/layout';

export interface TransitionDialogData {
  readonly reportId: string;
  /** Status que a tela mostrava: vai no pedido como `from` (409 `REPORT_CHANGED` se mudou). */
  readonly from: ReportStatus;
  readonly transition: CaseTransition;
}

const OUTCOMES = Object.keys(OUTCOME_LABELS) as Outcome[];

/**
 * Confirmação de uma mudança de status (feature 008, R4). Pede só os campos de `requires` e envia o pedido ele mesmo,
 * para continuar aberto, com o texto digitado, quando a API recusa por requisito (400). Fecha com um `CaseResult`.
 */
@Component({
  selector: 'app-transition-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatRadioModule,
    FormFieldError,
    FieldErrorLink,
    CharCounter,
  ],
  template: `
    <h2 mat-dialog-title>Mudar para {{ statuses[data.transition.to] }}?</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <p>De {{ statuses[data.from] }} para {{ statuses[data.transition.to] }}.</p>
        @if (needsOutcome) {
          <fieldset>
            <legend>Desfecho</legend>
            <mat-radio-group [formControl]="outcome" aria-label="Desfecho" class="outcomes">
              @for (o of outcomes; track o) {
                <mat-radio-button [value]="o">{{ outcomeLabels[o] }}</mat-radio-button>
              }
            </mat-radio-group>
            <lib-form-field-error
              [control]="outcome"
              [messages]="{ required: 'Escolha o desfecho.' }"
            />
            <p class="notice">O denunciante verá o desfecho no acompanhamento.</p>
          </fieldset>
        }
        @if (needsJustification) {
          <mat-form-field appearance="outline">
            <mat-label>Justificativa</mat-label>
            <textarea
              matInput
              rows="5"
              [formControl]="justification"
              [libFieldError]="justificationError"
              autocomplete="off"
            ></textarea>
            <mat-hint align="end"
              ><lib-char-counter [length]="text().length" [max]="maxLength"
            /></mat-hint>
          </mat-form-field>
          <lib-form-field-error
            #justificationError
            [control]="justification"
            [messages]="{ required: 'Escreva a justificativa.', maxlength: tooLong }"
          />
        }
        @if (refusal()) {
          <p class="refusal" role="alert">{{ refusal() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Voltar</button>
        <button mat-flat-button type="submit" [disabled]="sending()">{{ action }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field {
      width: 100%;
    }
    fieldset {
      border: none;
      margin: 0 0 var(--canal-space-100);
      padding: 0;
    }
    legend {
      font: var(--mat-sys-title-small);
      padding: 0;
    }
    .outcomes {
      display: flex;
      flex-direction: column;
    }
    .notice {
      margin: var(--canal-space-050) 0 0;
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
export class TransitionDialog {
  private readonly api = inject(CaseApi);
  private readonly ref = inject<MatDialogRef<TransitionDialog, CaseResult>>(MatDialogRef);
  protected readonly data = inject<TransitionDialogData>(MAT_DIALOG_DATA);

  protected readonly statuses = STATUS_LABELS;
  protected readonly outcomeLabels = OUTCOME_LABELS;
  protected readonly outcomes = OUTCOMES;
  protected readonly tooLong = tooLongMessage(REASON_MAX);
  protected readonly action = transitionLabel(this.data.transition.to, this.data.from);
  protected readonly needsOutcome = this.data.transition.requires.includes('OUTCOME');
  protected readonly needsJustification = this.data.transition.requires.includes('JUSTIFICATION');
  protected readonly sending = signal(false);
  protected readonly refusal = signal('');

  protected readonly outcome = new FormControl<Outcome | null>(null, {
    validators: this.needsOutcome ? [Validators.required] : [],
  });
  protected readonly justification = new FormControl('', {
    nonNullable: true,
    validators: this.needsJustification ? requiredText(REASON_MAX) : [],
  });
  protected readonly form = new FormGroup({
    outcome: this.outcome,
    justification: this.justification,
  });
  private readonly text = toSignal(this.justification.valueChanges, { initialValue: '' });
  protected readonly maxLength = REASON_MAX;

  protected submit(): void {
    if (this.sending()) return;
    this.outcome.markAsTouched();
    this.justification.markAsTouched();
    if (this.outcome.invalid || this.justification.invalid) return;
    const to = this.data.transition.to;
    const body: TransitionBody = {
      to,
      from: this.data.from,
      ...(this.needsOutcome && this.outcome.value ? { outcome: this.outcome.value } : {}),
      ...(this.needsJustification ? { justification: this.justification.value.trim() } : {}),
    };
    this.refusal.set('');
    this.sending.set(true);
    this.api
      .transition(this.data.reportId, body)
      .pipe(finalize(() => this.sending.set(false)))
      .subscribe({
        next: (state) => this.ref.close({ kind: 'applied', state, message: transitionDone(to) }),
        error: (error: unknown) => {
          const failure = classifyCaseError(error);
          const closing = closingResult(failure);
          if (closing) this.ref.close(closing);
          else this.refusal.set(stayingMessage(failure));
        },
      });
  }
}
