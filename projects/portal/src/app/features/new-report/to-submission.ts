import type { ReportDraftValue } from './report-draft.state';
import type { Involved, ReportSubmission } from './report-submission.model';

const filled = (v: string) => v.trim().length > 0;

/**
 * Monta o corpo de `POST /api/public/v1/reports` a partir do rascunho (data-model.md). Só os campos previstos em
 * REP-02; opcionais vazios não são enviados; textos vão como digitados. A identificação (PNEW-08) só vai quando a pessoa
 * escolheu se identificar, só com os campos preenchidos e nunca como objeto vazio (contrato da feature 014 da API).
 */
export function toSubmission(draft: ReportDraftValue): ReportSubmission {
  const { type } = draft.reporterType;
  const { code } = draft.category;
  if (!type || !code)
    throw new Error('Rascunho incompleto: tipo de denunciante e categoria são obrigatórios.');
  const c = draft.content;

  const occurredOn =
    c.occurredKind === 'date'
      ? c.occurredDate
      : c.occurredKind === 'month'
        ? `${c.occurredYear}-${c.occurredMonth}`
        : '';

  const involved: Involved[] = draft.involved
    .filter((p) => filled(p.name) || filled(p.role))
    .map((p) => ({
      ...(filled(p.name) ? { name: p.name } : {}),
      ...(filled(p.role) ? { role: p.role } : {}),
    }));

  const id = draft.identity;
  const identity =
    id.choice === 'identified'
      ? {
          name: id.name,
          ...(filled(id.jobTitle) ? { jobTitle: id.jobTitle } : {}),
          ...(filled(id.contact) ? { contact: id.contact } : {}),
        }
      : null;

  return {
    reporterType: type,
    categoryCode: code,
    description: c.description,
    ...(occurredOn ? { occurredOn } : {}),
    ...(filled(c.location) ? { location: c.location } : {}),
    ...(filled(c.affectedSystems) ? { affectedSystems: c.affectedSystems } : {}),
    ...(c.dataTypes.length ? { dataTypes: [...c.dataTypes] } : {}),
    ...(involved.length ? { involved } : {}),
    ...(filled(c.howKnown) ? { howKnown: c.howKnown } : {}),
    ...(filled(c.evidenceNotes) ? { evidenceNotes: c.evidenceNotes } : {}),
    ...(identity ? { identity } : {}),
  };
}
