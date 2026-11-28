import type {
  AccessBlock,
  AssignableUser,
  CaseTransition,
  HistoryEvent,
  InternalNote,
  ReportCaseState,
  StaffMessage,
} from './case.types';

/** Dados de teste da tratativa (só para os specs). */
export const ANA: AssignableUser = {
  id: '0193a7b0-0000-7000-8000-000000000950',
  name: 'Ana Analista',
};
export const BIA: AssignableUser = {
  id: '0193a7b0-0000-7000-8000-000000000951',
  name: 'Bia Souza',
};
export const GESTORA: AssignableUser = {
  id: '0193a7b0-0000-7000-8000-000000000960',
  name: 'Gestora Lima',
};

export const transition = (
  to: CaseTransition['to'],
  overrides: Partial<CaseTransition> = {},
): CaseTransition => ({ to, requires: [], unmet: [], ...overrides });

export function caseState(overrides: Partial<ReportCaseState> = {}): ReportCaseState {
  return {
    id: '0193a7b0-0000-7000-8000-000000000001',
    status: 'RECEIVED',
    outcome: null,
    priority: 'HIGH',
    assignedTo: ANA,
    dueAt: '2026-12-20T12:00:00.000Z',
    replyDueAt: null,
    overdue: false,
    closedAt: null,
    retentionUntil: null,
    allowedTransitions: [transition('IN_TRIAGE')],
    ...overrides,
  };
}

export const note = (n: number, overrides: Partial<InternalNote> = {}): InternalNote => ({
  id: `0193a7b0-0000-7000-8001-${String(n).padStart(12, '0')}`,
  author: GESTORA,
  createdAt: '2026-11-21T10:00:00.000Z',
  body: `Nota ${n}`,
  ...overrides,
});

export const block = (overrides: Partial<AccessBlock> = {}): AccessBlock => ({
  user: BIA,
  createdBy: GESTORA,
  createdAt: '2026-11-22T09:30:00.000Z',
  self: false,
  reason: 'Citada no relato',
  ...overrides,
});

const staff = { type: 'STAFF' as const, user: GESTORA };
export const historyEvents: HistoryEvent[] = [
  {
    type: 'STATUS_CHANGED',
    at: '2026-11-20T12:00:00.000Z',
    actor: { type: 'REPORTER' },
    from: null,
    to: 'RECEIVED',
    outcome: null,
    justification: null,
  },
  { type: 'ASSIGNED', at: '2026-11-20T13:00:00.000Z', actor: staff, user: ANA },
  { type: 'UNASSIGNED', at: '2026-11-20T14:00:00.000Z', actor: staff, user: ANA },
  { type: 'ACCESS_BLOCKED', at: '2026-11-20T15:00:00.000Z', actor: staff, user: BIA, self: false },
  {
    type: 'ACCESS_BLOCKED',
    at: '2026-11-20T15:30:00.000Z',
    actor: staff,
    user: GESTORA,
    self: true,
  },
  { type: 'ACCESS_UNBLOCKED', at: '2026-11-20T16:00:00.000Z', actor: staff, user: BIA },
  {
    type: 'STATUS_CHANGED',
    at: '2026-11-21T12:00:00.000Z',
    actor: staff,
    from: 'UNDER_INVESTIGATION',
    to: 'CONCLUDED',
    outcome: 'SUBSTANTIATED',
    justification: 'Fatos confirmados.',
  },
  {
    type: 'STATUS_CHANGED',
    at: '2026-11-22T12:00:00.000Z',
    actor: { type: 'SYSTEM' },
    from: 'CONCLUDED',
    to: 'ARCHIVED',
    outcome: null,
    justification: null,
  },
];

/** Mensagem de teste (feature 012): ímpar do denunciante, par da Gestora. */
export const message = (n: number, overrides: Partial<StaffMessage> = {}): StaffMessage => ({
  id: `0193a7b0-0000-7000-8002-${String(n).padStart(12, '0')}`,
  author: n % 2 ? { type: 'REPORTER' } : { type: 'STAFF', user: GESTORA },
  body: `Mensagem ${n}`,
  createdAt: '2026-11-21T10:00:00.000Z',
  read: false,
  ...overrides,
});
