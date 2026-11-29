import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { errorCodes, errorDetail } from '@canal/shared/http';
import { finalize } from 'rxjs';
import { ROLES } from './roles';
import { USER_MESSAGES } from './user-messages';
import { UsersApi } from './users.api';
import type { Role, StaffUser } from './users.types';

export interface EditRolesData {
  readonly user: StaffUser;
  /** Própria linha: só leitura, com a explicação da D21 (a API recusa de qualquer jeito). */
  readonly self: boolean;
}
/**
 * Pessoa atualizada, `'not-found'` (404), `'forbidden'` (403: a página relê o acesso) ou nada (fechado sem mudança).
 * As recusas com código (409) ficam no próprio diálogo, sem mudar os perfis.
 */
export type EditRolesResult = StaffUser | 'not-found' | 'forbidden' | undefined;

const sameSet = (a: readonly Role[], b: readonly Role[]) =>
  a.length === b.length && a.every((r) => b.includes(r));

/**
 * Perfis de uma pessoa (BADM-04): cada perfil com a descrição do que permite (research R6), ao menos um marcado, e
 * "Salvar" só quando o conjunto muda (FR-020). Na própria linha, os controles ficam desabilitados, mas focáveis, com a
 * frase da D21 ligada a cada um por `aria-describedby`.
 */
@Component({
  selector: 'app-edit-roles-dialog',
  imports: [MatButtonModule, MatCheckboxModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>Perfis de {{ data.user.name }}</h2>
    <form (submit)="$event.preventDefault(); save()" novalidate>
      <mat-dialog-content>
        @if (data.self) {
          <p id="own-roles-hint" class="hint">{{ messages.ownRoles }}</p>
        }
        <fieldset>
          <legend>Perfis</legend>
          @for (info of roles; track info.role) {
            <mat-checkbox
              [checked]="selected().includes(info.role)"
              [disabled]="data.self"
              [disabledInteractive]="true"
              [aria-describedby]="describedBy"
              (change)="toggle(info.role, $event.checked)"
            >
              <span class="role-label">{{ info.label }}</span>
              <span class="role-description">{{ info.description }}</span>
            </mat-checkbox>
          }
        </fieldset>
        <p id="roles-error" class="error" aria-live="polite">
          {{ selected().length === 0 ? 'Marque ao menos um perfil.' : '' }}
        </p>
        <p role="alert" class="refusal">{{ refusal() }}</p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        @if (data.self) {
          <button mat-flat-button type="button" mat-dialog-close>Fechar</button>
        } @else {
          <button mat-button type="button" mat-dialog-close>Cancelar</button>
          <button mat-flat-button type="submit" [disabled]="!canSave()">Salvar</button>
        }
      </mat-dialog-actions>
    </form>
  `,
  styles: `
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
    .hint {
      margin-top: 0;
      max-width: var(--canal-width-reading);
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
    .error,
    .refusal {
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-error);
      max-width: var(--canal-width-reading);
    }
    .error:empty,
    .refusal:empty {
      margin: 0;
    }
  `,
})
export class EditRolesDialog {
  private readonly api = inject(UsersApi);
  private readonly ref = inject<MatDialogRef<EditRolesDialog, EditRolesResult>>(MatDialogRef);
  protected readonly data = inject<EditRolesData>(MAT_DIALOG_DATA);

  protected readonly roles = ROLES;
  protected readonly messages = USER_MESSAGES;
  protected readonly describedBy = this.data.self ? 'own-roles-hint' : 'roles-error';
  protected readonly selected = signal<readonly Role[]>(this.data.user.roles);
  protected readonly submitting = signal(false);
  protected readonly refusal = signal('');
  protected readonly canSave = computed(
    () =>
      !this.data.self &&
      !this.submitting() &&
      this.selected().length > 0 &&
      !sameSet(this.selected(), this.data.user.roles),
  );

  protected toggle(role: Role, checked: boolean): void {
    if (this.data.self) return;
    const others = this.selected().filter((r) => r !== role);
    const next = checked ? [...others, role] : others;
    this.selected.set(ROLES.map((r) => r.role).filter((r) => next.includes(r)));
  }

  protected save(): void {
    if (!this.canSave()) return;
    this.refusal.set('');
    this.submitting.set(true);
    this.api
      .changeRoles(this.data.user.id, this.selected())
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (user) => this.ref.close(user),
        error: (error: unknown) => this.refused(error),
      });
  }

  private refused(error: unknown): void {
    if (!(error instanceof HttpErrorResponse)) return;
    if (error.status === 404) return this.ref.close('not-found');
    if (error.status === 403) return this.ref.close('forbidden');
    const codes = errorCodes(error.error);
    if (codes.includes('LAST_ACTIVE_ADMIN')) this.refusal.set(USER_MESSAGES.lastActiveAdmin);
    else if (codes.includes('USER_HAS_ASSIGNED_REPORTS'))
      this.refusal.set(
        USER_MESSAGES.assignedOnRemoveAnalyst(errorDetail(error.error, 'assignedReports') ?? 0),
      );
  }
}
