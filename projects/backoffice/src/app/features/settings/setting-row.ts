import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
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
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FieldErrorLink, FormFieldError, StaffDateTimePipe } from '@canal/shared';
import { finalize, startWith } from 'rxjs';
import { formatNumber, rangeLabel, settingHelp, settingName, unitLabel } from './settings-labels';
import { SettingsApi } from './settings.api';
import type { Setting } from './settings.types';

const integer = (control: AbstractControl<number | null>): ValidationErrors | null =>
  control.value === null || Number.isInteger(control.value) ? null : { integer: true };

/**
 * Um parâmetro (BADM-06). Editável só quando a API diz (`editable`); unidade e limites vêm da resposta. O valor é
 * conferido antes do envio, e cada parâmetro é salvo sozinho (`PUT /settings/:key`). 400 vira erro no campo; 403 e 404
 * pedem à página que avise e recarregue (`stale`).
 */
@Component({
  selector: 'app-setting-row',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    FormFieldError,
    FieldErrorLink,
    StaffDateTimePipe,
  ],
  template: `
    @let s = setting();
    @if (s.editable) {
      <form class="row" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <div class="field">
          <mat-form-field appearance="outline">
            <mat-label>{{ name() }}</mat-label>
            <input
              matInput
              type="number"
              inputmode="numeric"
              step="1"
              [formControl]="control"
              [libFieldError]="valueError"
            />
            <span matTextSuffix>{{ unit() }}</span>
            <mat-hint>{{ hint() }}</mat-hint>
          </mat-form-field>
          <lib-form-field-error #valueError [control]="control" [messages]="messages()" />
        </div>
        <button
          mat-stroked-button
          type="submit"
          [disabled]="!canSave()"
          [attr.aria-label]="'Salvar ' + name()"
        >
          Salvar
        </button>
        <div class="meta">
          @if (help(); as text) {
            <p class="help">{{ text }}</p>
          }
          <p class="updated">Alterado em {{ s.updatedAt | staffDateTime }}</p>
        </div>
      </form>
    } @else {
      <div class="row readonly">
        <p class="name">{{ name() }}</p>
        <p class="value">{{ formatted() }} {{ unitLabel(s.unit, s.value) }}</p>
        <div class="meta">
          @if (help(); as text) {
            <p class="help">{{ text }}</p>
          }
          <p class="updated">Alterado em {{ s.updatedAt | staffDateTime }}</p>
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      padding-block: var(--canal-space-075);
      border-block-end: 1px solid var(--canal-border);
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: var(--canal-space-050) var(--canal-space-100);
    }
    .field {
      flex: 1 1 16rem;
      min-width: 0;
    }
    mat-form-field {
      width: 100%;
    }
    button {
      margin-block-start: var(--canal-space-050);
    }
    .readonly {
      display: grid;
      gap: var(--canal-space-025);
    }
    .name {
      margin: 0;
      font-weight: 500;
    }
    .value {
      margin: 0;
      font-weight: 700;
    }
    /* Descrição e data da alteração juntas, num bloco só: o mesmo ritmo em todo parâmetro (P11). */
    .meta {
      flex-basis: 100%;
      display: grid;
      gap: var(--canal-space-025);
    }
    .help,
    .updated {
      margin: 0;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
  `,
})
export class SettingRow {
  private readonly api = inject(SettingsApi);

  readonly setting = input.required<Setting>();
  /** Parâmetro gravado (resposta da API). */
  readonly saved = output<Setting>();
  /** 403 ou 404: o parâmetro mudou ou a pessoa não pode mais alterá-lo; a página avisa e recarrega. */
  readonly stale = output<void>();

  protected readonly control = new FormControl<number | null>(null);
  protected readonly form = new FormGroup({ value: this.control });
  protected readonly saving = signal(false);
  private readonly value = toSignal(this.control.valueChanges.pipe(startWith(null)));
  private readonly status = toSignal(this.control.statusChanges.pipe(startWith('VALID')));

  protected readonly name = computed(() => settingName(this.setting().key));
  protected readonly help = computed(() => settingHelp(this.setting().key));
  protected readonly unit = computed(() => unitLabel(this.setting().unit, this.setting().max));
  protected readonly range = computed(() => rangeLabel(this.setting()));
  protected readonly hint = computed(() => {
    const range = this.range();
    return `${range.charAt(0).toUpperCase()}${range.slice(1)}.`;
  });
  protected readonly formatted = computed(() => formatNumber(this.setting().value));
  protected readonly unitLabel = unitLabel;
  protected readonly messages = computed(() => {
    const limits = `Use um valor ${this.range()}.`;
    return {
      required: 'Informe um valor.',
      integer: 'Use um número inteiro.',
      min: limits,
      max: limits,
      rejected: `Valor não aceito. ${limits}`,
    };
  });
  protected readonly canSave = computed(() => {
    this.status();
    const value = this.value();
    return (
      !this.saving() &&
      this.control.valid &&
      value !== null &&
      value !== undefined &&
      value !== this.setting().value
    );
  });

  constructor() {
    effect(() => {
      const s = this.setting();
      this.control.setValidators([
        Validators.required,
        integer,
        Validators.min(s.min),
        Validators.max(s.max),
      ]);
      this.control.reset(s.value);
    });
  }

  protected save(): void {
    this.control.markAsTouched();
    this.control.updateValueAndValidity();
    if (!this.canSave()) return;
    const key = this.setting().key;
    const value = this.control.value as number;
    this.saving.set(true);
    this.api
      .update(key, value)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (saved) => this.saved.emit(saved),
        error: (error: unknown) => {
          if (!(error instanceof HttpErrorResponse)) return;
          if (error.status === 400) {
            this.control.setErrors({ rejected: true });
            this.control.markAsTouched();
          } else if (error.status === 403 || error.status === 404) {
            this.stale.emit();
          }
        },
      });
  }
}
