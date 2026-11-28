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
import { LoadingState, StaffDateTimePipe } from '@canal/shared';
import type { Subscription } from 'rxjs';
import { actorLabel, historyText } from '../case-labels';
import { classifyCaseError } from '../case-messages';
import { CaseApi } from '../case.api';
import type { HistoryEvent } from '../case.types';
import { OUTCOME_LABELS } from '../report-labels';
import { closingResult, type CaseResult } from './case-result';

/**
 * Aba "Linha do tempo" (BREP-03; feature 008, R12): eventos do caso em ordem cronológica, com autor (nome da equipe,
 * "Denunciante" ou "Sistema"), data e hora exatas, desfecho e justificativa. Nunca o motivo do bloqueio (o contrato não
 * traz). Busca quando a aba está visível e há uma versão nova do caso (escritas aceitas na tela); cada leitura é
 * auditada pela API, por isso uma aba oculta só recarrega quando volta a aparecer (L3).
 */
@Component({
  selector: 'app-history-panel',
  imports: [LoadingState, MatButtonModule, StaffDateTimePipe],
  template: `
    <div data-testid="history">
      @switch (state()) {
        @case ('loading') {
          <lib-loading-state label="Carregando a linha do tempo…" />
        }
        @case ('error') {
          <div class="problem" role="alert">
            <p>Não foi possível carregar a linha do tempo.</p>
            <button mat-stroked-button type="button" (click)="load()">Tentar de novo</button>
          </div>
        }
        @case ('ready') {
          @if (events().length === 0) {
            <p>Nenhum evento registrado.</p>
          } @else {
            <ol class="events">
              @for (e of events(); track $index) {
                <li data-testid="history-item">
                  <p class="what">{{ text(e) }}</p>
                  <p class="meta">{{ actor(e) }} · {{ e.at | staffDateTime }}</p>
                  @if (outcome(e); as o) {
                    <p>Desfecho: {{ o }}</p>
                  }
                  @if (justification(e); as j) {
                    <p class="pre">Justificativa: {{ j }}</p>
                  }
                </li>
              }
            </ol>
          }
        }
      }
    </div>
  `,
  styles: `
    .events {
      list-style: none;
      margin: 0;
      padding: 0 0 0 var(--canal-space-100);
      border-inline-start: 2px solid var(--canal-border);
      display: flex;
      flex-direction: column;
      gap: var(--canal-space-100);
    }
    li p {
      margin: 0;
    }
    .what {
      font-weight: 700;
    }
    .meta {
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
      margin-bottom: var(--canal-space-025);
    }
    .pre {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .problem {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-075) var(--canal-space-100);
    }
  `,
})
export class HistoryPanel {
  readonly reportId = input.required<string>();
  /** Aba visível. */
  readonly active = input(false);
  /** Versão do caso (incrementada pela página a cada escrita aceita). */
  readonly version = input(0);
  readonly result = output<CaseResult>();

  private readonly api = inject(CaseApi);
  private subscription: Subscription | null = null;
  /** Versão da última carga pedida (`null`: nunca carregou). */
  private loadedVersion: number | null = null;

  protected readonly events = signal<readonly HistoryEvent[]>([]);
  protected readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');

  constructor() {
    effect(() => {
      const active = this.active();
      const version = this.version();
      if (active && version !== this.loadedVersion) untracked(() => this.load());
    });
    inject(DestroyRef).onDestroy(() => this.subscription?.unsubscribe());
  }

  protected load(): void {
    this.subscription?.unsubscribe();
    this.loadedVersion = this.version();
    this.state.set('loading');
    this.subscription = this.api.history(this.reportId()).subscribe({
      next: (events) => {
        this.events.set(events);
        this.state.set('ready');
      },
      error: (error: unknown) => {
        const closing = closingResult(classifyCaseError(error));
        if (closing) this.result.emit(closing);
        else this.state.set('error');
      },
    });
  }

  protected text(e: HistoryEvent): string {
    return historyText(e);
  }

  protected actor(e: HistoryEvent): string {
    return actorLabel(e.actor);
  }

  protected outcome(e: HistoryEvent): string | null {
    return e.type === 'STATUS_CHANGED' && e.outcome ? OUTCOME_LABELS[e.outcome] : null;
  }

  protected justification(e: HistoryEvent): string | null {
    return e.type === 'STATUS_CHANGED' ? e.justification : null;
  }
}
