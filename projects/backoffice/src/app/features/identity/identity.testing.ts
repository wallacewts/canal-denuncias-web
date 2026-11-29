import type {
  RevealedIdentity,
  RevealRequestForDecision,
  RevealRequestSummary,
} from './identity.types';

/** Dados de teste da revelação (só para os specs). */
export const NOW = Date.parse('2026-11-28T12:00:00.000Z');
export const at = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();

export function revealSummary(overrides: Partial<RevealRequestSummary> = {}): RevealRequestSummary {
  return {
    id: '0193a7b0-0000-7000-8004-000000000003',
    status: 'PENDING',
    requestedByMe: true,
    createdAt: at(-60),
    decidedAt: null,
    expiresAt: null,
    ...overrides,
  };
}

export function queueItem(
  n: number,
  overrides: Partial<RevealRequestForDecision> = {},
): RevealRequestForDecision {
  return {
    id: `0193a7b0-0000-7000-8004-${String(n).padStart(12, '0')}`,
    status: 'PENDING',
    report: {
      id: `0193a7b0-0000-7000-8000-${String(n).padStart(12, '0')}`,
      protocol: `DV-AB12C-${String(n).padStart(5, '0')}`,
      category: { code: 'DATA_LEAK', name: 'Vazamento de dados' },
    },
    requestedBy: { id: '0193a7b0-0000-7000-8000-000000000950', name: 'Ana Analista' },
    createdAt: at(-120),
    justification: `Justificativa de teste ${n} com o tamanho mínimo exigido pela API.`,
    decidedBy: null,
    decidedAt: null,
    expiresAt: null,
    canDecide: true,
    ...overrides,
  };
}

export function revealed(overrides: Partial<RevealedIdentity> = {}): RevealedIdentity {
  return {
    name: 'Pessoa Revelada XQZ',
    jobTitle: 'Cargo XQZ',
    contact: 'contato.xqz@exemplo.test',
    expiresAt: at(30),
    ...overrides,
  };
}
