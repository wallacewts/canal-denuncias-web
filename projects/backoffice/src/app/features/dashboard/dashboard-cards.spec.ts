import { summary } from '../reports/reports.testing';
import type { ReportPage } from '../reports/reports.types';
import { COUNT_LIMIT, cardsFor, countOf, countText, overdueOf } from './dashboard-cards';

const can =
  (...abilities: string[]) =>
  (a: string) =>
    abilities.includes(a);
const page = (n: number, overdue: number, more = false): ReportPage => ({
  items: Array.from({ length: n }, (_, i) => summary(i + 1, { overdue: i < overdue })),
  nextCursor: more ? 'SIMULADA.c' : null,
});

describe('cardsFor (R1: cartões só pelas permissões do /me)', () => {
  it('quem trata vê só as atribuídas, com as vencidas dessas', () => {
    const cards = cardsFor(can('reports.list', 'reports.treat'));
    expect(cards.map((c) => c.kind)).toEqual(['assigned']);
    expect(cards[0].filters).toMatchObject({ mine: true, overdue: false, status: null });
    expect(cards[0].overdueFilters).toMatchObject({ mine: true, overdue: true });
  });

  it('quem tria vê aguardando triagem (Recebida) e vencidas da caixa', () => {
    const cards = cardsFor(can('reports.triage'));
    expect(cards.map((c) => c.kind)).toEqual(['awaitingTriage', 'overdue']);
    expect(cards[0].filters).toMatchObject({ status: 'RECEIVED', mine: false, overdue: false });
    expect(cards[1].filters).toMatchObject({ status: null, mine: false, overdue: true });
    expect(cards.every((c) => c.overdueFilters === null)).toBe(true);
  });

  it('quem tria e trata (Gestora) vê os três, na ordem do contrato', () => {
    expect(cardsFor(can('reports.treat', 'reports.triage')).map((c) => c.kind)).toEqual([
      'assigned',
      'awaitingTriage',
      'overdue',
    ]);
  });

  it('sem nenhuma das duas (DPO, Auditora, Administradora) não há cartão, mesmo com dashboard.read', () => {
    expect(cardsFor(can('reports.list', 'reports.read', 'dashboard.read'))).toEqual([]);
    expect(cardsFor(can())).toEqual([]);
  });
});

describe('contagem de uma página da caixa (R2)', () => {
  it('conta os itens; com próxima página, "100 ou mais"', () => {
    expect(COUNT_LIMIT).toBe(100);
    expect(countOf(page(3, 1))).toEqual({ count: 3, more: false });
    expect(countOf(page(100, 0, true))).toEqual({ count: 100, more: true });
    expect(countText(countOf(page(100, 0, true)))).toBe('100 ou mais');
    expect(countText({ count: 0, more: false })).toBe('0');
    expect(countText({ count: 1234, more: false })).toBe('1.234');
  });

  it('vencidas pelo campo overdue da API; "ou mais" só se a página inteira for vencida e houver mais', () => {
    expect(overdueOf(page(3, 1))).toEqual({ count: 1, more: false });
    expect(overdueOf(page(100, 40, true))).toEqual({ count: 40, more: false });
    expect(overdueOf(page(100, 100, true))).toEqual({ count: 100, more: true });
    expect(overdueOf(page(0, 0))).toEqual({ count: 0, more: false });
  });

  it('as contagens não carregam nenhum dado dos itens', () => {
    const counted = JSON.stringify([countOf(page(2, 1)), overdueOf(page(2, 1))]);
    expect(counted).not.toContain('DV-');
    expect(counted).not.toContain('Vazamento');
  });
});
