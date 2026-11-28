import type { AuditPage, AuditRecord } from './audit.types';

/** Fábricas de registros da trilha para os testes unitários (formato do cliente gerado). */
export const STAFF_ID = '0193a7b0-0000-7000-8000-0000000000a2';
export const REPORT_ID = '0193a7b0-0000-7000-8000-000000000001';
export const REPORTER_IP = '203.0.113.77';
export const REPORTER_UA = 'UA-DO-DENUNCIANTE';

export const staffRecord = (overrides: Partial<AuditRecord> = {}): AuditRecord => ({
  id: '120',
  occurredAt: '2026-11-27T12:00:05.000Z',
  actorType: 'STAFF',
  actorUserId: STAFF_ID,
  action: 'REPORT_STATUS_CHANGED',
  resourceType: 'report',
  resourceId: REPORT_ID,
  result: 'SUCCESS',
  ip: '198.51.100.10',
  userAgent: 'Mozilla/5.0 Teste',
  metadata: { from: 'RECEIVED', to: 'IN_TRIAGE' },
  ...overrides,
});

/** Denunciante com IP e navegador preenchidos: a tela nunca pode mostrá-los (FR-004). */
export const reporterRecord = (overrides: Partial<AuditRecord> = {}): AuditRecord => ({
  id: '7',
  occurredAt: '2026-11-25T03:30:00.000Z',
  actorType: 'REPORTER',
  actorUserId: null,
  action: 'MESSAGE_SENT',
  resourceType: 'message',
  resourceId: null,
  result: 'SUCCESS',
  ip: REPORTER_IP,
  userAgent: REPORTER_UA,
  metadata: { reportId: REPORT_ID },
  ...overrides,
});

export const systemRecord = (overrides: Partial<AuditRecord> = {}): AuditRecord => ({
  id: '5',
  occurredAt: '2026-11-25T02:30:00.000Z',
  actorType: 'SYSTEM',
  actorUserId: null,
  action: 'RETENTION_RUN',
  resourceType: 'system',
  resourceId: null,
  result: 'FAILURE',
  ip: '10.0.0.1',
  userAgent: 'rotina',
  metadata: null,
  ...overrides,
});

export const page = (items: AuditRecord[], nextCursor: string | null = null): AuditPage => ({
  items,
  nextCursor,
});

export const numbered = (from: number, count: number): AuditRecord[] =>
  Array.from({ length: count }, (_, i) => staffRecord({ id: String(from - i) }));
