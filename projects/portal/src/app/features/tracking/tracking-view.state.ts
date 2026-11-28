import { Injectable } from '@angular/core';
import { ScreenState } from '@canal/shared';
import type { TrackingReport } from './tracking.model';
import type { ProvisionalTrackingMessage } from './tracking-messages.types';

export interface TrackingView {
  readonly report: TrackingReport;
  /** `null`: as mensagens não puderam ser carregadas (o andamento aparece do mesmo jeito). */
  readonly messages: readonly ProvisionalTrackingMessage[] | null;
}

/** Andamento e mensagens com escopo de tela (D35): somem quando a tela é destruída (sair, expirar, 401, trocar de rota). */
@Injectable()
export class TrackingViewState extends ScreenState<TrackingView> {}
