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
import { NO_AUDIT_FILTERS, hasAuditFilters, isDay, isResourceId, isUuid } from './audit-filters';
import {
  ACTION_LABELS,
  ACTION_OPTIONS,
  RESOURCE_TYPE_LABELS,
  RESOURCE_TYPE_OPTIONS,
} from './audit-labels';
import type { AuditAction, AuditFilters, AuditResourceType } from './audit.types';

const rule =
  (key: string, test: (value: string) => boolean) =>
  (control: AbstractControl<string>): ValidationErrors | null =>
    control.value === '' || test(control.value.trim()) ? null : { [key]: true };

const text = (validator?: ReturnType<typeof rule>) =>
  new FormControl('', { nonNullable: true, validators: validator ? [validator] : [] });

/** Campos na ordem da tela, para o foco no primeiro com erro. */
const FIELDS = ['actorUserId', 'resourceId', 'from', 'to'] as const;

/**
 * Filtros da trilha (research R3). Valida antes de enviar; com erro, nada é emitido e o foco vai ao primeiro campo
 * inválido. A tela é quem leva os filtros para a query string.
 */
@Component({
  selector: 'app-audit-filters-form',
  imports: [
    FieldErrorLink,
    FormFieldError,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
  ],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate aria-label="Filtros">
      <div class="fields">
        <div class="field">
          <mat-form-field appearance="outline">
            <mat-label>Pessoa da equipe (id)</mat-label>
            <input
              matInput
              id="audit-filter-actorUserId"
              formControlName="actorUserId"
              autocomplete="off"
              spellcheck="false"
              [libFieldError]="actorError"
            />
          </mat-form-field>
          <lib-form-field-error
            #actorError
            [control]="form.controls.actorUserId"
            [messages]="{ uuid: 'Use o identificador completo da pessoa (UUID).' }"
          />
        </div>
        <div class="field">
          <mat-form-field appearance="outline">
            <mat-label>Ação</mat-label>
            <select matNativeControl id="audit-filter-action" formControlName="action">
              <option value="">Todas</option>
              @for (action of actionOptions; track action) {
                <option [value]="action">{{ actions[action] }}</option>
              }
            </select>
          </mat-form-field>
        </div>
        <div class="field">
          <mat-form-field appearance="outline">
            <mat-label>Tipo de recurso</mat-label>
            <select matNativeControl id="audit-filter-resourceType" formControlName="resourceType">
              <option value="">Todos</option>
              @for (type of resourceTypeOptions; track type) {
                <option [value]="type">{{ resourceTypes[type] }}</option>
              }
            </select>
          </mat-form-field>
        </div>
        <div class="field">
          <mat-form-field appearance="outline">
            <mat-label>Identificador do recurso</mat-label>
            <input
              matInput
              id="audit-filter-resourceId"
              formControlName="resourceId"
              autocomplete="off"
              spellcheck="false"
              [libFieldError]="resourceError"
            />
          </mat-form-field>
          <lib-form-field-error
            #resourceError
            [control]="form.controls.resourceId"
            [messages]="{ resourceId: 'Use até 64 letras, números ou os sinais _ . : -' }"
          />
        </div>
        <div class="field">
          <mat-form-field appearance="outline">
            <mat-label>De</mat-label>
            <input
              matInput
              type="date"
              id="audit-filter-from"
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
            <mat-label>Até</mat-label>
            <input
              matInput
              type="date"
              id="audit-filter-to"
              formControlName="to"
              [libFieldError]="toError"
            />
          </mat-form-field>
          <lib-form-field-error
            #toError
            [control]="form.controls.to"
            [messages]="{
              day: 'Informe uma data válida.',
              period: 'A data final não pode ser anterior à inicial.',
            }"
          />
        </div>
      </div>
      <div class="actions">
        <button mat-flat-button type="submit">Aplicar filtros</button>
        @if (filtered()) {
          <button mat-button type="button" (click)="clear.emit()">Limpar filtros</button>
        }
      </div>
    </form>
  `,
  styles: `
    .fields {
      display: flex;
      flex-wrap: wrap;
      gap: 0 var(--canal-space-100);
    }
    .field {
      flex: 1 1 14rem;
      min-width: 0;
    }
    mat-form-field {
      width: 100%;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--canal-space-075);
      margin-bottom: var(--canal-space-100);
    }
  `,
})
export class AuditFiltersForm {
  readonly filters = input<AuditFilters>(NO_AUDIT_FILTERS);
  readonly apply = output<AuditFilters>();
  readonly clear = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly actions = ACTION_LABELS;
  protected readonly resourceTypes = RESOURCE_TYPE_LABELS;
  protected readonly actionOptions = ACTION_OPTIONS;
  protected readonly resourceTypeOptions = RESOURCE_TYPE_OPTIONS;

  protected readonly form = new FormGroup({
    actorUserId: text(rule('uuid', isUuid)),
    action: text(),
    resourceType: text(),
    resourceId: text(rule('resourceId', isResourceId)),
    from: text(rule('day', isDay)),
    to: text(rule('day', isDay)),
  });

  constructor() {
    const { from, to } = this.form.controls;
    to.addValidators((control: AbstractControl<string>) =>
      from.value && control.value && isDay(from.value) && control.value < from.value
        ? { period: true }
        : null,
    );
    from.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => to.updateValueAndValidity());
    effect(() => {
      const f = this.filters();
      this.form.reset({
        actorUserId: f.actorUserId ?? '',
        action: f.action ?? '',
        resourceType: f.resourceType ?? '',
        resourceId: f.resourceId ?? '',
        from: f.from ?? '',
        to: f.to ?? '',
      });
    });
  }

  protected filtered(): boolean {
    return hasAuditFilters(this.filters());
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      const first = FIELDS.find((name) => this.form.controls[name].invalid);
      this.host.nativeElement.querySelector<HTMLElement>(`#audit-filter-${first}`)?.focus();
      return;
    }
    const v = this.form.getRawValue();
    const value = (s: string) => s.trim() || null;
    this.apply.emit({
      actorUserId: value(v.actorUserId),
      action: (v.action || null) as AuditAction | null,
      resourceType: (v.resourceType || null) as AuditResourceType | null,
      resourceId: value(v.resourceId),
      from: value(v.from),
      to: value(v.to),
    });
  }
}
