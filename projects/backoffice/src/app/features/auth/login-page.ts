import { Component, DestroyRef, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import {
  FieldErrorLink,
  FormActions,
  FormFieldError,
  PageHeader,
  SensitiveInput,
} from '@canal/shared';
import { finalize } from 'rxjs';
import { AuthApi } from './auth.api';
import { END_MESSAGES } from './end-messages';
import { SignInFlow } from './sign-in-flow';
import { StaffSession } from './staff-session';
import { AttemptsWait } from './too-many-attempts';
import { PageContainer } from '@canal/shared/layout';

/**
 * Login da equipe (BAUTH-01). Qualquer falha de credencial (e-mail inexistente, senha errada, conta bloqueada ou
 * desativada: 401) recebe a mesma mensagem, para não revelar se o e-mail existe. O excesso de tentativas (429) mostra a
 * espera do `Retry-After` e deixa "Entrar" indisponível até lá (BAUTH-08, feature 010): o limite da API conta igual para
 * qualquer e-mail, então não revela nada. A senha é limpa a cada envio. Nenhum token: a sessão é o cookie HttpOnly.
 */
@Component({
  selector: 'app-login-page',
  imports: [
    FormActions,
    PageContainer,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    PageHeader,
    SensitiveInput,
    FormFieldError,
    FieldErrorLink,
  ],
  template: `
    <main class="page">
      <lib-page width="narrow">
        <lib-page-header
          title="Entrar"
          subtitle="Backoffice do Canal de Denúncias, só para a equipe."
        />
        <p role="status" data-testid="end-reason" class="end-reason">{{ endMessage }}</p>
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <mat-form-field appearance="outline">
            <mat-label>E-mail</mat-label>
            <input
              matInput
              type="email"
              formControlName="email"
              autocomplete="username"
              appSensitiveInput
              [libFieldError]="emailError"
            />
          </mat-form-field>
          <lib-form-field-error
            #emailError
            [control]="form.controls.email"
            [messages]="{ required: 'Informe o e-mail.' }"
          />
          <mat-form-field appearance="outline">
            <mat-label>Senha</mat-label>
            <input
              matInput
              type="password"
              formControlName="password"
              autocomplete="current-password"
              appSensitiveInput
              [libFieldError]="passwordError"
            />
          </mat-form-field>
          <lib-form-field-error
            #passwordError
            [control]="form.controls.password"
            [messages]="{ required: 'Informe a senha.' }"
          />
          @if (wait.message(); as message) {
            <p role="alert" class="error" data-testid="too-many-attempts">{{ message }}</p>
          } @else if (failed()) {
            <p role="alert" class="error">E-mail ou senha inválidos.</p>
          }
          <p role="status" class="status">{{ submitting() ? 'Entrando…' : '' }}</p>
          <lib-form-actions>
            <button mat-flat-button type="submit" [disabled]="submitting() || wait.blocked()">
              Entrar
            </button>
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
    .end-reason:empty,
    .status:empty {
      margin: 0;
    }
  `,
})
export class LoginPage {
  private readonly api = inject(AuthApi);
  private readonly flow = inject(SignInFlow);
  private readonly session = inject(StaffSession);

  protected readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  protected readonly submitting = signal(false);
  protected readonly failed = signal(false);
  protected readonly wait = new AttemptsWait();
  protected readonly endMessage = (() => {
    const reason = this.session.consumeEndReason();
    return reason ? END_MESSAGES[reason] : '';
  })();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.wait.clear());
  }

  protected submit(): void {
    if (this.submitting() || this.wait.blocked()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { email, password } = this.form.getRawValue();
    this.form.controls.password.reset();
    this.form.controls.password.markAsUntouched();
    this.failed.set(false);
    this.wait.clear();
    this.submitting.set(true);
    this.api
      .signIn(email.trim(), password)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (step) => void this.flow.advance(step),
        // 429: a espera do Retry-After. 401 e resposta fora do formato: a mensagem genérica. Outros erros já foram
        // avisados pela base de erros.
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 429)
            return this.wait.start(error.headers.get('Retry-After'));
          const status = (error as { status?: number }).status;
          if (status === undefined || status === 401) this.failed.set(true);
        },
      });
  }
}
