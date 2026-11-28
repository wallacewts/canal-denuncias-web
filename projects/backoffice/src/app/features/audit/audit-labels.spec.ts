import {
  ACTION_LABELS,
  ACTION_OPTIONS,
  ACTOR_TYPE_LABELS,
  RESOURCE_TYPE_LABELS,
  RESOURCE_TYPE_OPTIONS,
  RESULT_LABELS,
  RESULT_TONES,
  actionLabel,
  resourceTypeLabel,
} from './audit-labels';

/** Rótulos da trilha (research R6, SC-003): todo código do catálogo gerado tem texto em português. */
describe('audit-labels', () => {
  const distinct = (labels: Record<string, string>) => {
    const values = Object.values(labels);
    expect(values.every((v) => v.trim().length > 0)).toBe(true);
    expect(new Set(values).size).toBe(values.length);
  };

  it('ações, recursos, atores e resultados têm rótulos não vazios e distintos', () => {
    distinct(ACTION_LABELS);
    distinct(RESOURCE_TYPE_LABELS);
    distinct(ACTOR_TYPE_LABELS);
    distinct(RESULT_LABELS);
    expect(Object.keys(ACTION_LABELS)).toContain('ATTACHMENTS_VIEWED');
    expect(ACTOR_TYPE_LABELS).toEqual({
      STAFF: 'Equipe',
      REPORTER: 'Denunciante',
      SYSTEM: 'Sistema',
    });
    expect(RESULT_LABELS).toEqual({ SUCCESS: 'Sucesso', DENIED: 'Negado', FAILURE: 'Falha' });
    expect(RESULT_TONES).toEqual({ SUCCESS: 'success', DENIED: 'warning', FAILURE: 'danger' });
  });

  it('código desconhecido vira texto genérico com o código', () => {
    expect(actionLabel('REPORT_VIEWED')).toBe('Denúncia visualizada');
    expect(actionLabel('ALGO_NOVO')).toBe('Ação não reconhecida (ALGO_NOVO)');
    expect(resourceTypeLabel('report')).toBe('Denúncia');
    expect(resourceTypeLabel('planeta')).toBe('Recurso não reconhecido (planeta)');
  });

  it('opções dos filtros cobrem o catálogo, em ordem alfabética do rótulo', () => {
    const sorted = (keys: readonly string[], labels: Record<string, string>) =>
      [...keys].sort((a, b) => labels[a].localeCompare(labels[b], 'pt-BR'));
    expect(ACTION_OPTIONS).toEqual(sorted(Object.keys(ACTION_LABELS), ACTION_LABELS));
    expect(RESOURCE_TYPE_OPTIONS).toEqual(
      sorted(Object.keys(RESOURCE_TYPE_LABELS), RESOURCE_TYPE_LABELS),
    );
  });
});
