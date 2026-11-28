import { Injectable } from '@angular/core';
import { ScreenState } from '@canal/shared';
import type { ReportDetail } from './reports.types';

/**
 * Relato aberto, SÓ em memória e com escopo de tela: fornecido pelo `ReportDetailPage` e descartado quando a rota é
 * destruída, inclusive no encerramento da sessão (FR-013, research R5).
 */
@Injectable()
export class ReportDetailState extends ScreenState<ReportDetail> {}
