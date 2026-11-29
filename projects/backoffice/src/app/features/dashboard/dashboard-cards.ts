import { NO_FILTERS } from '../reports/report-filters';
import type { ReportFilters, ReportPage } from '../reports/reports.types';

/**
 * Cartões do painel (feature 017, BRPT-01; research R1 e R2). Escolhidos só pelas permissões do `/me` (nunca pelo nome
 * do perfil); os números são contados numa página da caixa (REP-03), que não devolve total. O front não calcula prazo:
 * as vencidas vêm do campo `overdue` da própria API.
 */
export type DashboardCardKind = 'assigned' | 'awaitingTriage' | 'overdue';

export interface DashboardCardDef {
  readonly kind: DashboardCardKind;
  readonly title: string;
  /** Frase abaixo do número. */
  readonly hint: string;
  /** Filtros da consulta e do atalho para a caixa (query string que a caixa já entende). */
  readonly filters: ReportFilters;
  readonly linkLabel: string;
  /** Só nas atribuídas: o atalho das vencidas dessa mesma página. */
  readonly overdueFilters: ReportFilters | null;
  readonly overdueLinkLabel: string | null;
}

/** Quantidade contada numa página; `more` quando a caixa tem próxima página (o total passa do teto). */
export interface PageCount {
  readonly count: number;
  readonly more: boolean;
}

export type DashboardCardState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly total: PageCount; readonly overdue: PageCount | null }
  | { readonly status: 'error' };

/** Teto de uma página da caixa (o contrato aceita `limit` de 1 a 100). */
export const COUNT_LIMIT = 100;

const ASSIGNED: DashboardCardDef = {
  kind: 'assigned',
  title: 'Atribuídas a você',
  hint: 'denúncias atribuídas a você',
  filters: { ...NO_FILTERS, mine: true },
  linkLabel: 'Ver atribuídas a você',
  overdueFilters: { ...NO_FILTERS, mine: true, overdue: true },
  overdueLinkLabel: 'Ver vencidas atribuídas a você',
};

const AWAITING_TRIAGE: DashboardCardDef = {
  kind: 'awaitingTriage',
  title: 'Aguardando triagem',
  hint: 'denúncias com status Recebida',
  filters: { ...NO_FILTERS, status: 'RECEIVED' },
  linkLabel: 'Ver aguardando triagem',
  overdueFilters: null,
  overdueLinkLabel: null,
};

const OVERDUE: DashboardCardDef = {
  kind: 'overdue',
  title: 'Vencidas',
  hint: 'denúncias com o prazo vencido na sua caixa',
  filters: { ...NO_FILTERS, overdue: true },
  linkLabel: 'Ver vencidas',
  overdueFilters: null,
  overdueLinkLabel: null,
};

/** `reports.treat` → atribuídas; `reports.triage` → aguardando triagem e vencidas (a Gestora vê os três). */
export function cardsFor(can: (ability: string) => boolean): readonly DashboardCardDef[] {
  return [
    ...(can('reports.treat') ? [ASSIGNED] : []),
    ...(can('reports.triage') ? [AWAITING_TRIAGE, OVERDUE] : []),
  ];
}

export function countOf(page: ReportPage): PageCount {
  return { count: page.items.length, more: page.nextCursor !== null };
}

/** A caixa ordena as vencidas primeiro: só há mais vencidas além da página se ela inteira for vencida. */
export function overdueOf(page: ReportPage): PageCount {
  const count = page.items.filter((item) => item.overdue).length;
  return { count, more: page.nextCursor !== null && count === page.items.length && count > 0 };
}

export function countText(value: PageCount): string {
  return value.more ? `${COUNT_LIMIT} ou mais` : value.count.toLocaleString('pt-BR');
}
