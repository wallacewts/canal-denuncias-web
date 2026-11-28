import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, type MatDialogRef } from '@angular/material/dialog';
import { StaffDateTimePipe, StatusChip } from '@canal/shared';
import type { Observable } from 'rxjs';
import { StaffSession } from '../../auth/staff-session';
import { transitionLabel, unmetLabel } from '../case-labels';
import type { CaseTransition } from '../case.types';
import { ReportDue } from '../report-due';
import { OUTCOME_LABELS, PRIORITY_LABELS, STATUS_LABELS, statusTone } from '../report-labels';
import type { ReportDetail } from '../reports.types';
import type { CaseResult } from './case-result';
import { TransitionDialog, type TransitionDialogData } from './transition-dialog';

/** Largura dos diálogos da tratativa (configuração do MatDialog, fora do check:styles; como o cadastro da equipe). */
export const CASE_DIALOG_WIDTH = 'min(36rem, calc(100vw - 2rem))';

/**
 * Bloco "Tratativa" do detalhe (feature 008, R6 e contracts/case-screens.md): o estado do caso em `dl` e, nas
 * histórias seguintes, as ações que a pessoa pode usar. Toda ação termina num `CaseResult` para a página.
 */
@Component({
  selector: 'app-case-actions',
  imports: [MatButtonModule, ReportDue, StaffDateTimePipe, StatusChip],
  template: `
    <section aria-labelledby="case-title" data-testid="case-actions">
      <h2 #heading id="case-title" tabindex="-1">Tratativa</h2>
      <dl>
        <dt>Status</dt>
        <dd><lib-status-chip [label]="statuses[report().status]" [tone]="tone()" /></dd>
        @if (report().outcome; as outcome) {
          <dt>Desfecho</dt>
          <dd>{{ outcomes[outcome] }}</dd>
        }
        <dt>Responsável</dt>
        <dd>{{ report().assignedTo?.name ?? 'Sem responsável' }}</dd>
        <dt>Prioridade</dt>
        <dd>{{ priority() }}</dd>
        <dt>Prazo</dt>
        <dd>
          <app-report-due
            [status]="report().status"
            [dueAt]="report().dueAt"
            [overdue]="report().overdue"
          />
        </dd>
        @if (report().replyDueAt; as replyDueAt) {
          <dt>Prazo de resposta do denunciante</dt>
          <dd>{{ replyDueAt | staffDateTime }}</dd>
        }
        @if (report().closedAt; as closedAt) {
          <dt>Encerrada em</dt>
          <dd>{{ closedAt | staffDateTime }}</dd>
        }
        @if (report().retentionUntil; as retentionUntil) {
          <dt>Expurgo previsto em</dt>
          <dd>{{ retentionUntil | staffDateTime }}</dd>
        }
      </dl>

      @if (report().allowedTransitions.length) {
        <div
          class="group"
          role="group"
          aria-labelledby="status-actions-title"
          data-testid="status-actions"
        >
          <h3 id="status-actions-title">Mudar status</h3>
          <div class="buttons">
            @for (t of report().allowedTransitions; track t.to; let first = $first) {
              <div class="action">
                @if (first && !t.unmet.length) {
                  <button mat-flat-button type="button" (click)="openTransition(t, $event)">
                    {{ label(t) }}
                  </button>
                } @else {
                  <button
                    mat-stroked-button
                    type="button"
                    [disabled]="t.unmet.length > 0"
                    [attr.aria-describedby]="t.unmet.length ? 'unmet-' + t.to : null"
                    (click)="openTransition(t, $event)"
                  >
                    {{ label(t) }}
                  </button>
                }
                @if (t.unmet.length) {
                  <p class="unmet" [id]="'unmet-' + t.to" data-testid="transition-unmet">
                    {{ unmet(t) }}
                  </p>
                }
              </div>
            }
          </div>
        </div>
      }
    </section>
  `,
  styles: `
    section {
      margin-block-end: var(--canal-space-150);
      max-width: 72ch;
    }
    h2 {
      font: var(--mat-sys-title-medium);
      margin: 0 0 var(--canal-space-050);
    }
    dl {
      margin: 0;
    }
    dt {
      font-weight: 700;
    }
    dd {
      margin: 0 0 var(--canal-space-075);
    }
    h3 {
      font: var(--mat-sys-title-small);
      margin: var(--canal-space-100) 0 var(--canal-space-050);
    }
    .buttons {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: var(--canal-space-075) var(--canal-space-100);
    }
    .unmet {
      margin: var(--canal-space-025) 0 0;
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
      max-width: 28rem;
    }
  `,
})
export class CaseActions {
  readonly report = input.required<ReportDetail>();
  /** Resultado de cada ação, tratado pela página (aplicar, recarregar, descartar ou voltar para a caixa). */
  readonly result = output<CaseResult>();

  private readonly dialog = inject(MatDialog);
  protected readonly session = inject(StaffSession);
  private readonly injector = inject(Injector);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  /** Diálogos abertos por este bloco: fechados quando a tela é destruída (o texto digitado some junto). */
  private readonly dialogs = new Set<MatDialogRef<unknown, unknown>>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.dialogs.forEach((ref) => ref.close()));
  }

  protected label(t: CaseTransition): string {
    return transitionLabel(t.to, this.report().status);
  }

  protected unmet(t: CaseTransition): string {
    return [...new Set(t.unmet.map((code: string) => unmetLabel(code)))].join(' ');
  }

  protected openTransition(transition: CaseTransition, event: Event): void {
    const data: TransitionDialogData = {
      reportId: this.report().id,
      from: this.report().status,
      transition,
    };
    this.track(TransitionDialog, data, event);
  }

  /**
   * Abre um diálogo da tratativa e repassa o resultado à página. O foco volta ao botão que abriu, ou ao título do bloco
   * quando o botão sumiu (por exemplo, depois de uma transição).
   */
  protected track<D>(component: unknown, data: D, event: Event | null): void {
    const origin = event?.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    const ref = this.dialog.open(component as never, {
      data,
      width: CASE_DIALOG_WIDTH,
      autoFocus: 'first-tabbable',
      restoreFocus: false,
    }) as MatDialogRef<unknown, CaseResult | undefined>;
    this.dialogs.add(ref);
    (ref.afterClosed() as Observable<CaseResult | undefined>).subscribe((result) => {
      this.dialogs.delete(ref);
      if (result) this.result.emit(result);
      this.restoreFocus(origin);
    });
  }

  protected restoreFocus(origin: HTMLElement | null): void {
    afterNextRender(
      () => {
        if (origin?.isConnected && !(origin as HTMLButtonElement).disabled) origin.focus();
        else this.heading().nativeElement.focus();
      },
      { injector: this.injector },
    );
  }

  protected readonly statuses = STATUS_LABELS;
  protected readonly outcomes = OUTCOME_LABELS;
  protected readonly tone = computed(() => statusTone(this.report().status));
  protected readonly priority = computed(() => {
    const p = this.report().priority;
    return p ? PRIORITY_LABELS[p] : 'Sem prioridade';
  });
}
