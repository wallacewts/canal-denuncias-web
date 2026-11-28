import { applyCaseState } from './case-state';
import { caseState, transition } from './case.testing';
import type { ReportCaseState } from './case.types';
import { detail } from './reports.testing';
import type { ReportDetail } from './reports.types';

/** Teste de tipo: todo campo do estado do caso existe no detalhe com o mesmo tipo (R2). */
type Assert<T extends true> = T;
type CaseFieldsInDetail = {
  [K in keyof ReportCaseState]: ReportCaseState[K] extends ReportDetail[K]
    ? ReportDetail[K] extends ReportCaseState[K]
      ? true
      : false
    : false;
}[keyof ReportCaseState];
export type CaseStateMatchesDetail = Assert<CaseFieldsInDetail>;

describe('applyCaseState (R2)', () => {
  it('copia os 10 campos do estado do caso e mantém relato, protocolo, categoria e identidade', () => {
    const before = detail({ hasIdentity: true });
    const state = caseState({
      status: 'CONCLUDED',
      outcome: 'SUBSTANTIATED',
      priority: 'CRITICAL',
      assignedTo: null,
      dueAt: null,
      replyDueAt: null,
      overdue: false,
      closedAt: '2026-11-25T10:00:00.000Z',
      retentionUntil: '2027-11-25T10:00:00.000Z',
      allowedTransitions: [transition('ARCHIVED')],
    });
    const after = applyCaseState(before, state);
    expect(after).toEqual({
      ...before,
      status: 'CONCLUDED',
      outcome: 'SUBSTANTIATED',
      priority: 'CRITICAL',
      assignedTo: null,
      dueAt: null,
      replyDueAt: null,
      overdue: false,
      closedAt: '2026-11-25T10:00:00.000Z',
      retentionUntil: '2027-11-25T10:00:00.000Z',
      allowedTransitions: [transition('ARCHIVED')],
    });
    expect(after.content).toBe(before.content);
    expect(after.protocol).toBe(before.protocol);
    expect(after.hasIdentity).toBe(true);
  });

  it('recusa o estado de outra denúncia (devolve o detalhe sem mudança)', () => {
    const before = detail();
    const other = caseState({ id: '0193a7b0-0000-7000-8000-000000000999', status: 'ARCHIVED' });
    expect(applyCaseState(before, other)).toBe(before);
  });
});
