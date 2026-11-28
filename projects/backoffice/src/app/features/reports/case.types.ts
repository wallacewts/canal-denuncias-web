import type { ApiBody } from '@canal/shared/api/admin';
import type {
  CaseAdminControllerTransition$Params,
  caseAdminControllerAssignable,
  caseAdminControllerBlockable,
  caseAdminControllerListBlocks,
  caseAdminControllerTransition,
  caseNotesControllerHistory,
  caseNotesControllerList,
  staffMessagesControllerList,
} from '@canal/shared/api/admin/case';

/**
 * Tipos da tratativa, derivados do cliente gerado de `openapi/admin.json` (CASE-01 a CASE-07; feature 008, R1): nenhum
 * formato de resposta escrito à mão. O estado do caso é a projeção que toda escrita devolve (D86).
 */
export type ReportCaseState = ApiBody<typeof caseAdminControllerTransition>;
export type CaseTransition = ReportCaseState['allowedTransitions'][number];
export type TransitionRequirement = CaseTransition['requires'][number];
/** Condição pendente conhecida pelo contrato atual; a API pode mandar códigos novos (D82), tratados como texto. */
export type UnmetCondition = CaseTransition['unmet'][number];
export type TransitionBody = CaseAdminControllerTransition$Params['body'];
export type AssignableUser = ApiBody<typeof caseAdminControllerAssignable>['items'][number];
export type AccessBlock = ApiBody<typeof caseAdminControllerListBlocks>['items'][number];
export type NotesPage = ApiBody<typeof caseNotesControllerList>;
export type InternalNote = NotesPage['items'][number];
export type HistoryEvent = ApiBody<typeof caseNotesControllerHistory>['items'][number];
export type HistoryActor = HistoryEvent['actor'];

/** Mensagens da equipe (MSG-03 e MSG-04; feature 012, R2). */
export type MessagesPage = ApiBody<typeof staffMessagesControllerList>;
export type StaffMessage = MessagesPage['items'][number];
export type MessageAuthor = StaffMessage['author'];
/** Pessoa que a Gestora pode bloquear por conflito (CASE-09, D93). */
export type BlockableUser = ApiBody<typeof caseAdminControllerBlockable>['items'][number];
