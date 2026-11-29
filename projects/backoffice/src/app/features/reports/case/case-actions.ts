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
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, type MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ConfirmDialog, StaffDateTimePipe, StatusChip } from '@canal/shared';
import { finalize, type Observable } from 'rxjs';
import { StaffSession } from '../../auth/staff-session';
import { transitionLabel, unmetLabel } from '../case-labels';
import { classifyCaseError } from '../case-messages';
import { CaseApi } from '../case.api';
import type { CaseTransition, ReportCaseState } from '../case.types';
import { ReportDue } from '../report-due';
import {
  OUTCOME_LABELS,
  PRIORITIES,
  PRIORITY_LABELS,
  STATUS_LABELS,
  statusTone,
} from '../report-labels';
import type { Priority, ReportDetail } from '../reports.types';
import { AssigneeDialog, type AssigneeDialogData } from './assignee-dialog';
import { CASE_DIALOG_WIDTH } from './case-dialog';
import { closingResult, stayingMessage, type CaseResult } from './case-result';
import { SelfConflictDialog, type SelfConflictDialogData } from './self-conflict-dialog';
import { TransitionDialog, type TransitionDialogData } from './transition-dialog';
import { DataList } from '@canal/shared/layout';

/**
 * Bloco "Tratativa" do detalhe (feature 008, R6 e contracts/case-screens.md): o estado do caso em `dl` e, nas
 * histórias seguintes, as ações que a pessoa pode usar. Toda ação termina num `CaseResult` para a página.
 */
@Component({
  selector: 'app-case-actions',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReportDue,
    StaffDateTimePipe,
    StatusChip,
    DataList,
  ],
  template: `
    <section aria-labelledby="case-title" data-testid="case-actions">
      <h2 #heading id="case-title" tabindex="-1">Tratativa</h2>
      <lib-data-list layout="grid">
        <div>
          <dt>Status</dt>
          <dd><lib-status-chip [label]="statuses[report().status]" [tone]="tone()" /></dd>
        </div>
        @if (report().outcome; as outcome) {
          <div>
            <dt>Desfecho</dt>
            <dd>{{ outcomes[outcome] }}</dd>
          </div>
        }
        <div>
          <dt>Responsável</dt>
          <dd>{{ report().assignedTo?.name ?? 'Sem responsável' }}</dd>
        </div>
        <div>
          <dt>Prioridade</dt>
          <dd>{{ priority() }}</dd>
        </div>
        <div>
          <dt>Prazo</dt>
          <dd>
            <app-report-due
              [status]="report().status"
              [dueAt]="report().dueAt"
              [overdue]="report().overdue"
            />
          </dd>
        </div>
        @if (report().replyDueAt; as replyDueAt) {
          <div>
            <dt>Prazo de resposta do denunciante</dt>
            <dd>{{ replyDueAt | staffDateTime }}</dd>
          </div>
        }
        @if (report().closedAt; as closedAt) {
          <div>
            <dt>Encerrada em</dt>
            <dd>{{ closedAt | staffDateTime }}</dd>
          </div>
        }
        @if (report().retentionUntil; as retentionUntil) {
          <div>
            <dt>Expurgo previsto em</dt>
            <dd>{{ retentionUntil | staffDateTime }}</dd>
          </div>
        }
      </lib-data-list>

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

      @if (canManage()) {
        <div class="group" role="group" aria-labelledby="manage-title" data-testid="manage-actions">
          <h3 id="manage-title">Responsável e prioridade</h3>
          <div class="buttons">
            <button
              mat-stroked-button
              type="button"
              [disabled]="busy()"
              (click)="openAssignee($event)"
            >
              Alterar responsável
            </button>
            @if (report().assignedTo) {
              <button mat-button type="button" [disabled]="busy()" (click)="unassign($event)">
                Remover responsável
              </button>
            }
          </div>
          <div class="priority">
            <mat-form-field appearance="outline">
              <mat-label>Prioridade</mat-label>
              <select
                matNativeControl
                id="case-priority"
                [value]="chosenPriority() ?? ''"
                (change)="choosePriority($any($event.target).value)"
              >
                @if (!report().priority) {
                  <option value="" disabled>Sem prioridade</option>
                }
                @for (p of priorityOptions; track p) {
                  <option [value]="p" [selected]="chosenPriority() === p">
                    {{ priorities[p] }}
                  </option>
                }
              </select>
            </mat-form-field>
            <button
              mat-stroked-button
              type="button"
              [disabled]="busy() || !priorityChanged()"
              (click)="savePriority($event)"
            >
              Salvar prioridade
            </button>
          </div>
        </div>
      }
      @if (canDeclare()) {
        <button mat-button type="button" class="declare" (click)="openSelfConflict($event)">
          Declarar conflito de interesse
        </button>
      }
      @if (refusal()) {
        <p class="refusal" role="alert">{{ refusal() }}</p>
      }
    </section>
  `,
  styles: `
    /* Painel da tratativa (feature 018, D3): coluna ao lado das abas em telas largas, acima delas nas estreitas. */
    :host {
      display: block;
    }
    section {
      padding: var(--canal-space-100) var(--canal-space-125);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
      background: var(--mat-sys-surface-container-low);
    }
    h2 {
      font: var(--mat-sys-title-medium);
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
    .refusal {
      color: var(--mat-sys-error);
    }
    .priority {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 var(--canal-space-100);
      margin-top: var(--canal-space-100);
    }
    .priority mat-form-field {
      flex: 0 1 14rem;
      min-width: 0;
    }
    .declare {
      margin-top: var(--canal-space-100);
    }
    .unmet {
      margin: var(--canal-space-025) 0 0;
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
      max-width: var(--canal-width-form-narrow);
    }
  `,
})
export class CaseActions {
  readonly report = input.required<ReportDetail>();
  /** Resultado de cada ação, tratado pela página (aplicar, recarregar, descartar ou voltar para a caixa). */
  readonly result = output<CaseResult>();

  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmDialog);
  private readonly api = inject(CaseApi);
  protected readonly session = inject(StaffSession);
  private readonly injector = inject(Injector);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  /** Diálogos abertos por este bloco: fechados quando a tela é destruída (o texto digitado some junto). */
  private readonly dialogs = new Set<MatDialogRef<unknown, unknown>>();

  /** Ação do próprio bloco em andamento (envio único). */
  protected readonly busy = signal(false);
  /** Recusa de uma ação do próprio bloco que não muda a tela (a mensagem padrão já foi mostrada quando vazia). */
  protected readonly refusal = signal('');
  /** Responsável e prioridade: só para quem tria e só em denúncia aberta (`closedAt`, D83; R7). */
  protected readonly canManage = computed(
    () => this.session.can('reports.triage') && this.report().closedAt === null,
  );

  /** Autodeclaração de conflito: quem tria ou trata; o DPO, só com leitura, não vê o botão (D20, decisão do usuário). */
  protected readonly canDeclare = computed(
    () => this.session.can('reports.triage') || this.session.can('reports.treat'),
  );

  protected readonly priorityOptions = PRIORITIES;
  protected readonly priorities = PRIORITY_LABELS;
  /** Prioridade escolhida no `select` (só salva com o botão: mudar com as setas não dispara pedidos, R9). */
  private readonly picked = signal<{ id: string; value: Priority } | null>(null);
  protected readonly chosenPriority = computed(() => {
    const picked = this.picked();
    return picked && picked.id === this.report().id ? picked.value : this.report().priority;
  });
  protected readonly priorityChanged = computed(
    () => this.chosenPriority() !== null && this.chosenPriority() !== this.report().priority,
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.dialogs.forEach((ref) => ref.close()));
  }

  protected openAssignee(event: Event): void {
    const data: AssigneeDialogData = {
      reportId: this.report().id,
      currentId: this.report().assignedTo?.id ?? null,
    };
    this.track(AssigneeDialog, data, event);
  }

  protected choosePriority(value: string): void {
    if (PRIORITIES.includes(value as Priority))
      this.picked.set({ id: this.report().id, value: value as Priority });
  }

  protected savePriority(event: Event): void {
    const value = this.chosenPriority();
    if (!value || !this.priorityChanged()) return;
    const origin = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    this.run(() => this.api.priority(this.report().id, value), 'Prioridade alterada.', origin);
  }

  protected openSelfConflict(event: Event): void {
    const data: SelfConflictDialogData = { reportId: this.report().id };
    this.track(SelfConflictDialog, data, event);
  }

  protected unassign(event: Event): void {
    const origin = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    const name = this.report().assignedTo?.name ?? '';
    this.confirm
      .open({
        title: 'Remover o responsável?',
        message: `${name} deixa de ser responsável. Se for Analista, deixa de ver esta denúncia.`,
        confirmLabel: 'Remover',
        cancelLabel: 'Manter',
      })
      .subscribe((confirmed) => {
        if (!confirmed) return this.restoreFocus(origin);
        this.run(() => this.api.unassign(this.report().id), 'Responsável removido.', origin);
      });
  }

  /** Escrita do próprio bloco (sem diálogo): estado aplicado, recusa encerrando a ação ou mensagem em alerta. */
  protected run(
    request: () => Observable<ReportCaseState>,
    message: string,
    origin: HTMLElement | null,
  ): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.refusal.set('');
    request()
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (state) => {
          this.result.emit({ kind: 'applied', state, message });
          this.restoreFocus(origin);
        },
        error: (error: unknown) => {
          const failure = classifyCaseError(error);
          const closing = closingResult(failure);
          if (closing) this.result.emit(closing);
          else this.refusal.set(stayingMessage(failure));
        },
      });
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
