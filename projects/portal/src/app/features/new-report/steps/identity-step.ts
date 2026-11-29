import { Component, ElementRef, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PageHeader, SensitiveInput } from '@canal/shared';
import { IDENTITY_TEXT_MAX, ReportDraftState } from '../report-draft.state';
import { STEP_STYLES } from './step-styles';
import { CharCounter, FormActions } from '@canal/shared/layout';

/**
 * Etapa 6 (PNEW-08): identificação opcional. "Não quero me identificar" vem marcada; com "Quero me identificar", o nome
 * é obrigatório e cargo e contato são opcionais (IDV-01 da API; o backlog dizia "todos opcionais", vale o contrato).
 */
@Component({
  selector: 'app-identity-step',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatRadioModule,
    RouterLink,
    PageHeader,
    SensitiveInput,
    FormActions,
    CharCounter,
  ],
  template: `
    <lib-page-header
      title="Identificação"
      subtitle="Opcional. Você pode enviar a denúncia sem se identificar."
    />
    <p class="guidance">
      Se você se identificar, seus dados ficam lacrados, guardados separados do relato. Só são
      revelados quando alguém da equipe pede com uma justificativa e outra pessoa aprova. Toda
      revelação fica registrada na trilha de auditoria.
    </p>
    <form [formGroup]="group" (ngSubmit)="next()" novalidate>
      <fieldset>
        <legend id="identity-legend">Você quer se identificar?</legend>
        <mat-radio-group class="options" formControlName="choice" aria-labelledby="identity-legend">
          <mat-radio-button value="anonymous">Não quero me identificar</mat-radio-button>
          <mat-radio-button value="identified">Quero me identificar</mat-radio-button>
        </mat-radio-group>
      </fieldset>
      @if (choice() === 'identified') {
        <div class="fields">
          @for (field of fields; track field.key) {
            @let control = group.controls[field.key];
            <mat-form-field appearance="outline">
              <mat-label>{{ field.label }}</mat-label>
              <input
                matInput
                type="text"
                [id]="'identity-' + field.key"
                [formControl]="control"
                appSensitiveInput
              />
              @if (field.hint) {
                <mat-hint>{{ field.hint }}</mat-hint>
              }
              <mat-hint align="end">
                <lib-char-counter [length]="control.value.length" [max]="max" />
              </mat-hint>
              @if (control.hasError('required')) {
                <mat-error>Informe o seu nome.</mat-error>
              } @else if (control.hasError('maxlength')) {
                <mat-error>Use no máximo {{ max }} caracteres.</mat-error>
              } @else if (control.hasError('blank')) {
                <mat-error>Não use só espaços.</mat-error>
              }
            </mat-form-field>
          }
        </div>
      }
      <lib-form-actions>
        <a mat-button routerLink="../anexos">Voltar</a>
        <button mat-flat-button type="submit">Continuar</button>
      </lib-form-actions>
    </form>
  `,
  styles: [
    STEP_STYLES,
    `
      .guidance {
        max-width: var(--canal-width-reading);
      }
      .fields {
        display: grid;
        gap: var(--canal-space-050);
        max-width: var(--canal-width-form-medium);
      }
    `,
  ],
})
export class IdentityStep {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly draft = inject(ReportDraftState);
  protected readonly group = this.draft.form.controls.identity;
  protected readonly max = IDENTITY_TEXT_MAX;
  protected readonly choice = toSignal(this.group.controls.choice.valueChanges, {
    initialValue: this.group.controls.choice.value,
  });
  protected readonly fields = [
    { key: 'name', label: 'Nome', hint: null },
    { key: 'jobTitle', label: 'Cargo', hint: null },
    { key: 'contact', label: 'Contato', hint: 'E-mail ou telefone, se quiser retorno.' },
  ] as const;

  protected next(): void {
    if (this.group.invalid) {
      this.group.markAllAsTouched();
      // Foco no primeiro campo com erro: o erro é anunciado pela descrição do campo (FTRV-07).
      this.host.nativeElement.querySelector<HTMLInputElement>('input.ng-invalid')?.focus();
      return;
    }
    void this.router.navigate(['../revisao'], { relativeTo: this.route });
  }
}
