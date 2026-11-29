import { Injectable } from '@angular/core';
import { ScreenState } from '@canal/shared';
import type { PublicAttachment } from '../attachments/attachment.model';
import type { TrackingMessage, TrackingReport } from './tracking.model';

export interface TrackingView {
  readonly report: TrackingReport;
  /** `null`: as mensagens não puderam ser carregadas (o andamento aparece do mesmo jeito). */
  readonly messages: readonly TrackingMessage[] | null;
  /** `null`: os anexos não puderam ser carregados (PTRK-03; o andamento e as mensagens aparecem do mesmo jeito). */
  readonly attachments: readonly PublicAttachment[] | null;
}

/** Andamento, mensagens e anexos com escopo de tela (D35): somem quando a tela é destruída (sair, expirar, 401, trocar de rota). */
@Injectable()
export class TrackingViewState extends ScreenState<TrackingView> {}
