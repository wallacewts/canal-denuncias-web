import { Component, ElementRef, effect, inject, input, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  type AbstractControl,
  type ValidationErrors,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FieldErrorLink, FormFieldError } from '@canal/shared';
import { validatePeriod, type Period } from './reporting-period';

const dayValidator = (control: AbstractControl<string>): ValidationErrors | null =>
  validatePeriod({ from: control.value, to: control.value }) === null ? null : { day: true };

const day = () => new FormControl('', { nonNullable: true, validators: [dayValidator] });

/**
 * Seleção do período dos indicadores (feature 017, R4; contracts/reporting-screens.md). Valida antes de emitir: datas
 * válidas, início até o fim, no máximo 366 dias. A página leva o período para a query string.
 */
@Component({
  selector: 'app-reporting-period-form',
  imports: [
    FieldErrorLink,
    FormFieldError,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
  ],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate aria-label="Período">
      <div class="fields">
        <div class="field">
          <mat-form-field appearance="outline">
            <mat-label>Data inicial</mat-label>
            <input
              matInput
              type="date"
              id="reporting-from"
              formControlName="from"
              [libFieldError]="fromError"
            />
          </mat-form-field>
          <lib-form-field-error
            #fromError
            [control]="form.controls.from"
            [messages]="{ day: 'Informe uma data válida.' }"
          />
        </div>
        <div class="field">
          <mat-form-field appearance="outline">
            <mat-label>Data final</mat-label>
            <input
              matInput
              type="date"
              id="reporting-to"
              formControlName="to"
              [libFieldError]="toError"
            />
          </mat-form-field>
          <lib-form-field-error
            #toError
            [control]="form.controls.to"
            [messages]="{
              day: 'Informe uma data válida.',
              order: 'A data inicial precisa ser igual ou anterior à final.',
              length: 'Escolha um período de até 366 dias.',
            }"
          />
        </div>
      </div>
      <button mat-flat-button type="submit">Aplicar período</button>
    </form>
  `,
  styles: `
    form {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: 0 var(--canal-space-100);
    }
    .fields {
      display: flex;
      flex-wrap: wrap;
      gap: 0 var(--canal-space-100);
    }
    .field {
      flex: 1 1 12rem;
      min-width: 0;
    }
    mat-form-field {
      width: 100%;
    }
    button {
      margin-block-start: var(--canal-space-050);
    }
  `,
})
export class ReportingPeriodForm {
  readonly period = input.required<Period>();
  readonly apply = output<Period>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly form = new FormGroup({ from: day(), to: day() });

  constructor() {
    const { from, to } = this.form.controls;
    to.addValidators((control: AbstractControl<string>) => {
      const error = validatePeriod({ from: from.value, to: control.value });
      if (error === 'start-after-end') return { order: true };
      if (error === 'too-long') return { length: true };
      return null;
    });
    from.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => to.updateValueAndValidity());
    effect(() => {
      const p = this.period();
      this.form.reset({ from: p.from, to: p.to });
    });
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      const first = this.form.controls.from.invalid ? 'from' : 'to';
      this.host.nativeElement.querySelector<HTMLElement>(`#reporting-${first}`)?.focus();
      return;
    }
    this.apply.emit(this.form.getRawValue());
  }
}
