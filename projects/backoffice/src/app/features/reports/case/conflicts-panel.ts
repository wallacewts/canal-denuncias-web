import {
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, type MatDialogRef } from '@angular/material/dialog';
import { ConfirmDialog, LoadingState, StaffDateTimePipe } from '@canal/shared';
import type { Subscription } from 'rxjs';
import { classifyCaseError } from '../case-messages';
import { CaseApi } from '../case.api';
import type { AccessBlock } from '../case.types';
import { BlockDialog, type BlockDialogData } from './block-dialog';
import { CASE_DIALOG_WIDTH } from './case-dialog';
import { closingResult, stayingMessage, type CaseResult } from './case-result';

/**
 * Aba "Conflitos de interesse", só para quem tria (BCASE-06; feature 008, R10): bloqueios ativos com o motivo
 * decifrado (só na memória desta aba), bloqueio de uma analista e remoção com confirmação. A lista só é buscada quando a
 * aba abre (cada leitura é auditada pela API).
 */
@Component({
  selector: 'app-conflicts-panel',
  imports: [LoadingState, MatButtonModule, StaffDateTimePipe],
  template: `
    <div data-testid="conflicts">
      <button mat-stroked-button type="button" class="block" (click)="openBlock($event)">
        Bloquear pessoa
      </button>
      @switch (state()) {
        @case ('loading') {
          <lib-loading-state label="Carregando os bloqueios…" />
        }
        @case ('error') {
          <div class="problem" role="alert">
            <p>Não foi possível carregar os bloqueios.</p>
            <button mat-stroked-button type="button" (click)="load()">Tentar de novo</button>
          </div>
        }
        @case ('ready') {
          @if (blocks().length === 0) {
            <p>Nenhum bloqueio ativo nesta denúncia.</p>
          } @else {
            <ul class="blocks">
              @for (b of blocks(); track b.user.id) {
                <li data-testid="block-item">
                  <p class="who">{{ b.user.name }}</p>
                  <p class="meta">
                    {{ b.self ? 'Autodeclarado' : 'Bloqueado por ' + b.createdBy.name }} ·
                    {{ b.createdAt | staffDateTime }}
                  </p>
                  <p class="reason">{{ b.reason ?? 'Sem motivo informado' }}</p>
                  <button
                    mat-button
                    type="button"
                    [disabled]="busy()"
                    [attr.aria-label]="'Remover bloqueio de ' + b.user.name"
                    (click)="unblock(b, $event)"
                  >
                    Remover bloqueio
                  </button>
                </li>
              }
            </ul>
          }
        }
      }
      @if (refusal()) {
        <p class="refusal" role="alert">{{ refusal() }}</p>
      }
    </div>
  `,
  styles: `
    .block {
      margin-bottom: var(--canal-space-100);
    }
    .blocks {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--canal-space-075);
    }
    li {
      padding: var(--canal-space-075) var(--canal-space-100);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
    }
    li p {
      margin: 0 0 var(--canal-space-025);
    }
    .who {
      font-weight: 700;
    }
    .meta {
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
    }
    .reason {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .problem {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-075) var(--canal-space-100);
    }
    .refusal {
      color: var(--mat-sys-error);
    }
  `,
})
export class ConflictsPanel {
  readonly reportId = input.required<string>();
  readonly assignee = input<{ readonly id: string; readonly name: string } | null>(null);
  /** Aba visível: a lista só é buscada na primeira vez que a aba aparece. */
  readonly active = input(false);
  readonly result = output<CaseResult>();

  private readonly api = inject(CaseApi);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmDialog);
  private readonly dialogs = new Set<MatDialogRef<unknown, unknown>>();
  private subscription: Subscription | null = null;

  protected readonly blocks = signal<readonly AccessBlock[]>([]);
  protected readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  protected readonly busy = signal(false);
  protected readonly refusal = signal('');

  constructor() {
    effect(() => {
      if (this.active() && untracked(this.state) === 'idle') untracked(() => this.load());
    });
    inject(DestroyRef).onDestroy(() => {
      this.subscription?.unsubscribe();
      this.dialogs.forEach((ref) => ref.close());
    });
  }

  protected load(): void {
    this.subscription?.unsubscribe();
    this.state.set('loading');
    this.subscription = this.api.blocks(this.reportId()).subscribe({
      next: (blocks) => {
        this.blocks.set(blocks);
        this.state.set('ready');
      },
      error: (error: unknown) => {
        const closing = closingResult(classifyCaseError(error));
        if (closing) this.result.emit(closing);
        else this.state.set('error');
      },
    });
  }

  protected openBlock(event: Event): void {
    const origin = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    const data: BlockDialogData = { reportId: this.reportId(), assignee: this.assignee() };
    const ref = this.dialog.open<BlockDialog, BlockDialogData, CaseResult>(BlockDialog, {
      data,
      width: CASE_DIALOG_WIDTH,
      autoFocus: 'first-tabbable',
      restoreFocus: true,
    });
    this.dialogs.add(ref);
    ref.afterClosed().subscribe((result) => {
      this.dialogs.delete(ref);
      if (!result) return;
      this.result.emit(result);
      if (result.kind === 'applied') this.load();
      origin?.focus();
    });
  }

  protected unblock(target: AccessBlock, event: Event): void {
    const origin = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    this.confirm
      .open({
        title: 'Remover o bloqueio?',
        message: `${target.user.name} volta a ter o acesso que o perfil dá a esta denúncia.`,
        confirmLabel: 'Remover bloqueio',
        cancelLabel: 'Manter',
      })
      .subscribe((confirmed) => {
        if (!confirmed || this.busy()) return origin?.focus();
        this.busy.set(true);
        this.refusal.set('');
        this.api.unblock(this.reportId(), target.user.id).subscribe({
          next: (state) => {
            this.busy.set(false);
            this.result.emit({ kind: 'applied', state, message: 'Bloqueio removido.' });
            this.load();
          },
          error: (error: unknown) => {
            this.busy.set(false);
            const failure = classifyCaseError(error);
            const closing = closingResult(failure);
            if (closing) return this.result.emit(closing);
            this.refusal.set(stayingMessage(failure));
            if (failure.kind === 'refused') this.load();
          },
        });
      });
  }
}
