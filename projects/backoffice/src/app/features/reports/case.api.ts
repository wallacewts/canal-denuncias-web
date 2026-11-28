import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AdminApiConfiguration } from '@canal/shared/api/admin';
import {
  caseAdminControllerAssign,
  caseAdminControllerAssignable,
  caseAdminControllerBlock,
  caseAdminControllerBlockSelf,
  caseAdminControllerListBlocks,
  caseAdminControllerPriority,
  caseAdminControllerTransition,
  caseAdminControllerUnassign,
  caseAdminControllerUnblock,
  caseNotesControllerCreate,
  caseNotesControllerHistory,
  caseNotesControllerList,
} from '@canal/shared/api/admin/case';
import { API_CALLER_HANDLES } from '@canal/shared/http';
import { map, type Observable } from 'rxjs';
import type {
  AccessBlock,
  AssignableUser,
  HistoryEvent,
  InternalNote,
  NotesPage,
  ReportCaseState,
  TransitionBody,
} from './case.types';
import type { Priority } from './reports.types';

/** Página das notas internas (o contrato aceita de 1 a 100). */
export const CASE_PAGE_SIZE = 50;

/** Status que as telas da tratativa tratam (R5); 401, 403, 503, 5xx e rede seguem o errorInterceptor. */
const WRITE = () => new HttpContext().set(API_CALLER_HANDLES, [400, 404, 409, 410]);
const READ = () => new HttpContext().set(API_CALLER_HANDLES, [400, 404, 410]);
const body = <T>(source: Observable<{ body: T }>): Observable<T> => source.pipe(map((r) => r.body));

/**
 * Gestão do caso (CASE-01 a CASE-07) pelo cliente gerado (feature 008, R1). Toda escrita sobre o caso devolve o
 * `ReportCaseState`, aplicado sobre o detalhe sem buscar o relato de novo (R2).
 */
@Injectable({ providedIn: 'root' })
export class CaseApi {
  private readonly http = inject(HttpClient);
  private readonly root = inject(AdminApiConfiguration).rootUrl;

  transition(id: string, request: TransitionBody): Observable<ReportCaseState> {
    return body(
      caseAdminControllerTransition(this.http, this.root, { id, body: request }, WRITE()),
    );
  }

  assign(id: string, userId: string): Observable<ReportCaseState> {
    return body(caseAdminControllerAssign(this.http, this.root, { id, body: { userId } }, WRITE()));
  }

  unassign(id: string): Observable<ReportCaseState> {
    return body(caseAdminControllerUnassign(this.http, this.root, { id }, WRITE()));
  }

  priority(id: string, priority: Priority): Observable<ReportCaseState> {
    return body(
      caseAdminControllerPriority(this.http, this.root, { id, body: { priority } }, WRITE()),
    );
  }

  assignable(id: string): Observable<readonly AssignableUser[]> {
    return body(caseAdminControllerAssignable(this.http, this.root, { id }, READ())).pipe(
      map((page) => page.items),
    );
  }

  blocks(id: string): Observable<readonly AccessBlock[]> {
    return body(caseAdminControllerListBlocks(this.http, this.root, { id }, READ())).pipe(
      map((page) => page.items),
    );
  }

  /**
   * Bloqueia uma pessoa. 201 devolve o estado do caso; 204 (a pessoa bloqueada é quem pede) devolve `null`. O tipo
   * gerado só descreve o 201: o 204 é lido do status da resposta (R10).
   */
  block(id: string, userId: string, reason: string): Observable<ReportCaseState | null> {
    return caseAdminControllerBlock(
      this.http,
      this.root,
      { id, body: { userId, reason } },
      WRITE(),
    ).pipe(map((r) => (r.status === 204 ? null : r.body)));
  }

  unblock(id: string, userId: string): Observable<ReportCaseState> {
    return body(caseAdminControllerUnblock(this.http, this.root, { id, userId }, WRITE()));
  }

  /** Autodeclaração de conflito (204): a pessoa perde o acesso à denúncia na hora. */
  blockSelf(id: string, reason: string | null): Observable<void> {
    return caseAdminControllerBlockSelf(
      this.http,
      this.root,
      { id, body: reason ? { reason } : {} },
      WRITE(),
    ).pipe(map(() => undefined));
  }

  notes(id: string, after: string | null): Observable<NotesPage> {
    return body(
      caseNotesControllerList(
        this.http,
        this.root,
        { id, limit: CASE_PAGE_SIZE, ...(after ? { after } : {}) },
        READ(),
      ),
    );
  }

  addNote(id: string, text: string): Observable<InternalNote> {
    return body(
      caseNotesControllerCreate(this.http, this.root, { id, body: { body: text } }, WRITE()),
    );
  }

  history(id: string): Observable<readonly HistoryEvent[]> {
    return body(caseNotesControllerHistory(this.http, this.root, { id }, READ())).pipe(
      map((page) => page.items),
    );
  }
}
