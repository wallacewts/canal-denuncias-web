import { metadataEntries } from './audit-metadata';

/** `metadata` como lista de chave e valor (research R5; formato do contrato: primitivo, lista ou objeto de um nível). */
describe('metadataEntries', () => {
  it('rótulo para chave conhecida e a própria chave para a desconhecida', () => {
    expect(metadataEntries({ count: 3, novaChave: 'X' })).toEqual([
      { key: 'count', label: 'Quantidade', text: '3', children: [] },
      { key: 'novaChave', label: 'novaChave', text: 'X', children: [] },
    ]);
  });

  it('booleano em Sim/Não, lista unida por vírgula, null como Vazio, data no formato exato', () => {
    const at = '2026-11-27T12:00:05.000Z';
    const [locked, roles, empty, list, when] = metadataEntries({
      locked: true,
      after: ['ANALYST', 'AUDITOR'],
      from: null,
      before: [],
      purgedThrough: at,
    });
    expect(locked.text).toBe('Sim');
    expect(metadataEntries({ locked: false })[0].text).toBe('Não');
    expect(roles).toEqual({
      key: 'after',
      label: 'Depois',
      text: 'ANALYST, AUDITOR',
      children: [],
    });
    expect(empty.text).toBe('Vazio');
    expect(list.text).toBe('Vazio');
    const d = new Date(at);
    const pad = (n: number) => String(n).padStart(2, '0');
    expect(when.text).toBe(
      `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:05`,
    );
  });

  it('objeto aninhado vira sublista', () => {
    expect(metadataEntries({ filters: { status: 'RECEIVED', overdue: true }, count: 12 })).toEqual([
      {
        key: 'filters',
        label: 'Filtros',
        text: null,
        children: [
          { key: 'status', label: 'Status', text: 'RECEIVED', children: [] },
          { key: 'overdue', label: 'Vencidas', text: 'Sim', children: [] },
        ],
      },
      { key: 'count', label: 'Quantidade', text: '12', children: [] },
    ]);
  });

  it('sem metadata ou formato inesperado: lista vazia ou texto simples, nunca HTML', () => {
    expect(metadataEntries(null)).toEqual([]);
    expect(metadataEntries(undefined)).toEqual([]);
    expect(metadataEntries('texto')).toEqual([]);
    expect(metadataEntries(['a'])).toEqual([]);
    expect(metadataEntries({ x: '<b>negrito</b>' })[0].text).toBe('<b>negrito</b>');
  });
});
