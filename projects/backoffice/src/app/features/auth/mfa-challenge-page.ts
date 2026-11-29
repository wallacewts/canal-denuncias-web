import { HttpErrorResponse } from '@angular/common/http';
import {
  type AfterViewInit,
  Component,
  DestroyRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import {
  FieldErrorLink,
  FormActions,
  FormFieldError,
  PageHeader,
  SensitiveInput,
} from '@canal/shared';
import { finalize } from 'rxjs';
import { AuthApi } from './auth.api';
import { SignInFlow } from './sign-in-flow';
import { AttemptsWait } from './too-many-attempts';
import { PageContainer } from '@canal/shared/layout';

const TOTP = /^\d{6}$/;

const INVALID_CODE = 'Código inválido. Confira e tente de novo.';

/**
 * Desafio do segundo fator (BAUTH-02): código de seis dígitos do aplicativo autenticador ou um código de recuperação.
 * Código errado (422 `MFA_CODE_INVALID`) é erro no campo, com a sessão pendente mantida; o bloqueio temporário (423) tem
 * mensagem própria, sem dizer o motivo e sem espera (a API não manda `Retry-After` nele); o excesso de tentativas (429)
 * mostra a espera do `Retry-After` e deixa "Verificar" indisponível até lá (BAUTH-08, feature 010). O 401 significa só sessão ausente ou expirada e volta ao login pela política
 * do backoffice, com a mensagem de sessão encerrada.
 */
@Component({
  selector: 'app-mfa-challenge-page',
  imports: [
    FormActions,
    PageContainer,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    PageHeader,
    SensitiveInput,
    FormFieldError,
    FieldErrorLink,
  ],
  template: `
    <main class="page">
      <lib-page width="narrow">
        <lib-page-header
          title="Código de verificação"
          [subtitle]="
            recovery()
              ? 'Informe um dos códigos de recuperação que você guardou. Cada código vale uma única vez.'
              : 'Abra o aplicativo autenticador e informe o código de seis dígitos.'
          "
        />
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <mat-form-field appearance="outline">
            <mat-label>{{
              recovery() ? 'Código de recuperação' : 'Código de seis dígitos'
            }}</mat-label>
            <input
              matInput
              type="text"
              formControlName="code"
              autocomplete="one-time-code"
              [attr.inputmode]="recovery() ? 'text' : 'numeric'"
              [attr.maxlength]="recovery() ? 64 : 6"
              appSensitiveInput
              [libFieldError]="codeError"
            />
          </mat-form-field>
          <lib-form-field-error
            #codeError
            [control]="form.controls.code"
            [messages]="
              recovery()
                ? { required: 'Informe o código de recuperação.', invalid: invalidCode }
                : {
                    required: 'Informe o código.',
                    pattern: 'O código tem seis dígitos.',
                    invalid: invalidCode,
                  }
            "
          />
          @if (wait.message() ?? failure(); as message) {
            <p role="alert" class="error">{{ message }}</p>
          }
          <p role="status" class="status">{{ submitting() ? 'Verificando…' : '' }}</p>
          <lib-form-actions>
            <button mat-flat-button type="submit" [disabled]="submitting() || wait.blocked()">
              Verificar
            </button>
            <button mat-button type="button" data-testid="use-recovery" (click)="toggleRecovery()">
              {{ recovery() ? 'Usar o código do aplicativo' : 'Usar um código de recuperação' }}
            </button>
            <a mat-button routerLink="/login" replaceUrl>Voltar</a>
          </lib-form-actions>
        </form>
      </lib-page>
    </main>
  `,
  styles: `
    .page {
      display: block;
      padding: var(--canal-space-200) max(var(--canal-gutter-inline), env(safe-area-inset-left));
    }
    form {
      display: grid;
      gap: var(--canal-space-025);
    }
    .error {
      color: var(--mat-sys-error);
      font-weight: 700;
    }
    .status:empty {
      margin: 0;
    }
  `,
})
export class MfaChallengePage implements AfterViewInit {
  private readonly api = inject(AuthApi);
  private readonly header = viewChild.required(PageHeader);
  private readonly flow = inject(SignInFlow);

  protected readonly invalidCode = INVALID_CODE;
  protected readonly recovery = signal(false);
  protected readonly submitting = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly wait = new AttemptsWait();
  protected readonly form = new FormGroup({
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(TOTP)],
    }),
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.wait.clear());
  }

  /** Foco no título ao chegar na etapa, para o leitor de tela anunciar onde a pessoa está (FR-028). */
  ngAfterViewInit(): void {
    this.header().focus();
  }

  protected toggleRecovery(): void {
    this.recovery.update((r) => !r);
    const code = this.form.controls.code;
    code.setValidators(
      this.recovery() ? [Validators.required] : [Validators.required, Validators.pattern(TOTP)],
    );
    code.reset();
    this.failure.set(null);
  }

  protected submit(): void {
    if (this.submitting() || this.wait.blocked()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const value = this.form.controls.code.value.trim();
    this.form.controls.code.reset();
    this.failure.set(null);
    this.wait.clear();
    this.submitting.set(true);
    this.api
      .challenge(this.recovery() ? { recoveryCode: value } : { code: value })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (step) => void this.flow.advance(step),
        error: (error: unknown) => {
          if (!(error instanceof HttpErrorResponse)) return;
          if (error.status === 429) {
            this.wait.start(error.headers.get('Retry-After'));
          } else if (error.status === 423) {
            // Bloqueio por falhas do segundo fator: sem espera informada pela API (feature 010, achado A5).
            this.failure.set(
              'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.',
            );
          } else if (error.status === 422) {
            // MFA_CODE_INVALID: erro no campo, sessão pendente mantida. O 401 é da política (sessão encerrada).
            const code = this.form.controls.code;
            code.setErrors({ invalid: true });
            code.markAsTouched();
          }
        },
      });
  }
}
