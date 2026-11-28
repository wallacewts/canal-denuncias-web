// Regras da gestão do caso no simulador (feature 008 do front, specs/008-backoffice-case-handling/contracts/
// mock-case-api.md), cópia da tabela da API (feature 011, D80). Fica SÓ em tools/: os apps nunca importam este arquivo
// e usam o allowedTransitions que a API envia (princípio III). Usada por reports.mjs (detalhe) e case.mjs (escritas).

const DAY = 86_400_000;
export const CLOSED = new Set(['CONCLUDED', 'INVALID', 'ARCHIVED']);
export const OPEN_DUE = new Set(['RECEIVED', 'IN_TRIAGE', 'UNDER_INVESTIGATION']);

/**
 * Tabela de transições: habilidade, campos exigidos, se precisa de responsável e se precisa de mensagem da equipe depois
 * da última entrada em apuração (feature 012 da API, D82; feature 012 do front).
 */
export const TRANSITIONS = [
  { from: 'RECEIVED', to: 'IN_TRIAGE', ability: 'reports.triage', requires: [] },
  {
    from: 'IN_TRIAGE',
    to: 'UNDER_INVESTIGATION',
    ability: 'reports.triage',
    requires: [],
    assignee: true,
  },
  { from: 'IN_TRIAGE', to: 'INVALID', ability: 'reports.triage', requires: ['JUSTIFICATION'] },
  { from: 'CONCLUDED', to: 'ARCHIVED', ability: 'reports.triage', requires: [] },
  { from: 'INVALID', to: 'ARCHIVED', ability: 'reports.triage', requires: [] },
  {
    from: 'UNDER_INVESTIGATION',
    to: 'AWAITING_REPORTER',
    ability: 'reports.treat',
    requires: [],
    message: true,
  },
  { from: 'AWAITING_REPORTER', to: 'UNDER_INVESTIGATION', ability: 'reports.treat', requires: [] },
  {
    from: 'UNDER_INVESTIGATION',
    to: 'CONCLUDED',
    ability: 'reports.treat',
    requires: ['OUTCOME', 'JUSTIFICATION'],
  },
  {
    from: 'AWAITING_REPORTER',
    to: 'CONCLUDED',
    ability: 'reports.treat',
    requires: ['OUTCOME', 'JUSTIFICATION'],
  },
];

export const findTransition = (from, to) =>
  TRANSITIONS.find((t) => t.from === from && t.to === to) ?? null;

/** Bloqueio ativo da pessoa na denúncia. */
export const activeBlock = (report, userId) =>
  (report.blocks ?? []).find((b) => b.userId === userId && b.releasedAt === null) ?? null;

/** Próximo número da sequência da denúncia (ordem entre mensagens e entradas em apuração, mesmo com relógio parado). */
export const nextSeq = (report) => (report.seq = (report.seq ?? 10) + 1);

/** Há mensagem da equipe depois da última entrada em apuração (condição `REPORTER_MESSAGE`). */
export const hasTeamMessage = (report) =>
  (report.messages ?? []).some(
    (m) => m.author.type === 'STAFF' && m.seq > (report.investigationSeq ?? 0),
  );

const isManager = (acc) => acc.roles.includes('COMPLIANCE_MANAGER');

/** Quem pede pode usar a habilidade da transição nesta denúncia (escopo de `reports.treat`: Analista só atribuída). */
export function canUse(acc, report, ability) {
  if (!acc.abilities.includes(ability)) return false;
  if (ability === 'reports.treat') return isManager(acc) || report.assignedTo?.id === acc.id;
  return true;
}

/** `allowedTransitions` para quem pede (DPO: lista vazia). `extraUnmet` vem do cenário `unmet: unknown`. */
export function allowedFor(acc, report, extraUnmet = null) {
  return TRANSITIONS.filter((t) => t.from === report.status && canUse(acc, report, t.ability)).map(
    (t) => {
      const unmet = t.assignee && !report.assignedTo ? ['ASSIGNEE'] : [];
      if (t.message && !hasTeamMessage(report)) unmet.push('REPORTER_MESSAGE');
      if (extraUnmet && unmet.length) unmet.push(extraUnmet);
      return { to: t.to, requires: [...t.requires], unmet };
    },
  );
}

/** Estado do caso (ReportCaseState) para quem pede. */
export const caseState = (acc, report, extraUnmet = null) => ({
  id: report.id,
  status: report.status,
  outcome: report.outcome,
  priority: report.priority,
  assignedTo: report.assignedTo,
  dueAt: report.dueAt,
  replyDueAt: report.replyDueAt,
  overdue: report.overdue,
  closedAt: report.closedAt,
  retentionUntil: report.retentionUntil,
  allowedTransitions: allowedFor(acc, report, extraUnmet),
});

/** Prazos e encerramento gravados na transição (valores simulados de 10 dias; expurgo em 365 dias). */
export function applyTransition(report, to, outcome, t) {
  report.status = to;
  if (to === 'UNDER_INVESTIGATION') report.investigationSeq = nextSeq(report);
  report.dueAt = OPEN_DUE.has(to) ? new Date(t + 10 * DAY).toISOString() : null;
  report.replyDueAt = to === 'AWAITING_REPORTER' ? new Date(t + 10 * DAY).toISOString() : null;
  report.overdue = false;
  if (to === 'CONCLUDED' || to === 'INVALID') {
    report.closedAt = new Date(t).toISOString();
    report.retentionUntil = new Date(t + 365 * DAY).toISOString();
    report.outcome = to === 'CONCLUDED' ? outcome : null;
  }
}

export const retentionFor = (closedAt) =>
  closedAt ? new Date(Date.parse(closedAt) + 365 * DAY).toISOString() : null;
